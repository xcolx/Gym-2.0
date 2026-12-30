from datetime import UTC, datetime

from sqlalchemy.orm import Session

import app.db.queries.exercises as exercise_crud
import app.db.queries.posts as crud
from app.core import content_filter
from app.core.errors import (
    CommentNotFoundError,
    ErrorReason,
    InvalidUserActionError,
    ObjectionableContentError,
    PostNotFoundError,
)
from app.db.models import Exercise, PostComment, User, Workout
from app.db.queries.workouts import lock_user
from app.i18n import DEFAULT_LANGUAGE, catalog_language
from app.schemas import (
    CommentResponse,
    CreateCommentRequest,
    PostExerciseResponse,
    PostListResponse,
    PostResponse,
    PostUserResponse,
)
from app.services import report_service
from app.services.workout_service import number_of_sets
from app.util.time import to_iso


def _map_user(user: User) -> PostUserResponse:
    return PostUserResponse(
        id=user.id,
        username=user.user_name,
        profile_image_url=user.profile_image_url or "",
        profile_icon_url=user.profile_icon_url or "",
        scheme_color=user.scheme_color
    )


def _map_comment(comment: PostComment, author: User) -> CommentResponse:
    return CommentResponse(
        id=comment.id, user=_map_user(author), content=comment.content, created_at=to_iso(comment.created_at)
    )


def _cursor(workout: Workout) -> str:
    return f"{to_iso(workout.date)}_{workout.id}"


def _read_cursor(cursor: str) -> tuple[datetime, int]:
    date, _, workout_id = cursor.rpartition("_")
    try:
        parsed = datetime.fromisoformat(date)
        # The columns of the database are limited, a cursor of the API always fits
        if not 0 <= int(workout_id) < 2 ** 31:
            raise ValueError
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC), int(workout_id)
    except ValueError:
        raise InvalidUserActionError("Invalid cursor.", ErrorReason.INVALID_REQUEST) from None


def _exercise_names(db: Session, exercises: dict[int, Exercise], data_language: str) -> dict[int, str]:
    """In the language of the exercise catalog of the current user, custom exercises as their user wrote them."""
    names = {exercise.id: exercise.name for exercise in exercises.values()}
    language = catalog_language(data_language)
    if language != DEFAULT_LANGUAGE:
        verified_ids = [exercise.id for exercise in exercises.values() if exercise.verified]
        translations = exercise_crud.get_exercise_translations(db, language, verified_ids)
        names.update({exercise_id: translation.name for exercise_id, translation in translations.items()})
    return names


def _muscles(exercises: list[Exercise]) -> tuple[list[int], list[int]]:
    """The primary and the secondary muscles. A muscle is only secondary if no exercise trains it as primary muscle."""
    muscles = [muscle for exercise in exercises for muscle in exercise.exercise_muscles]
    primary = {muscle.muscle_id for muscle in muscles if muscle.is_primary}
    return sorted(primary), sorted({muscle.muscle_id for muscle in muscles} - primary)


def get_posts(db: Session, user: User, own: bool, cursor: str | None, limit: int) -> PostListResponse:
    """The posts of the user's friends or the user's own ones, the newest workout first."""
    # One more than asked for tells whether there is another page
    rows = crud.get_posts(db, user.id, own, _read_cursor(cursor) if cursor is not None else None, limit + 1)
    page = rows[:limit]

    workout_ids = [workout.id for workout, _ in page]
    exercises = crud.get_exercises(db, {ex.exercise_id for workout, _ in page for ex in workout.exercises})
    names = _exercise_names(db, exercises, user.data_language)
    congrats = crud.count_congrats(db, workout_ids)
    congratulated_ids = crud.get_congratulated_ids(db, workout_ids, user.id)
    comments = crud.count_comments(db, workout_ids, user.id)

    posts = []
    for workout, author in page:
        primary, secondary = _muscles([exercises[ex.exercise_id] for ex in workout.exercises])
        posts.append(PostResponse(
            workout_id=workout.id,
            user=_map_user(author),
            name=workout.name,
            date=to_iso(workout.date),
            duration=workout.duration,
            notes=workout.notes,
            exercises=[
                PostExerciseResponse(exercise_id=ex.exercise_id, name=names[ex.exercise_id], sets=number_of_sets(ex))
                for ex in workout.exercises
            ],
            primary_muscle_ids=primary,
            secondary_muscle_ids=secondary,
            congrats=congrats.get(workout.id, 0),
            congratulated=workout.id in congratulated_ids,
            comments=comments.get(workout.id, 0)
        ))

    return PostListResponse(posts=posts, next_cursor=_cursor(page[-1][0]) if len(rows) > limit else None)


def _check_post_visible(db: Session, user_id: int, workout_id: int) -> None:
    """Workouts that aren't posted and posts of others than friends are not found, so existing IDs cannot be probed."""
    if crud.get_visible_post(db, workout_id, user_id) is None:
        raise PostNotFoundError(f"Post with ID {workout_id} not found.", ErrorReason.POST_NOT_FOUND)


def congratulate(db: Session, user: User, workout_id: int) -> None:
    _check_post_visible(db, user.id, workout_id)
    crud.add_congrats(db, workout_id, user.id)


def take_back_congrats(db: Session, user: User, workout_id: int) -> None:
    """Also on a post the user can't see anymore"""
    crud.delete_congrats(db, workout_id, user.id)


def get_comments(db: Session, user: User, workout_id: int) -> list[CommentResponse]:
    _check_post_visible(db, user.id, workout_id)
    return [_map_comment(comment, author) for comment, author in crud.get_comments(db, workout_id, user.id)]


def create_comment(db: Session, user: User, workout_id: int, payload: CreateCommentRequest) -> CommentResponse:
    """
    If the user already wrote a comment with the same client UUID, that comment is returned instead. The word filter
    checks the text like a message to a group, since friends of the poster read it who may not know the user.
    """
    _check_post_visible(db, user.id, workout_id)
    try:
        content_filter.check_message(payload.content)
    except ObjectionableContentError:
        report_service.report_rejected_message(db, user, f"post {workout_id}", payload.content)
        raise

    if payload.client_uuid is not None:
        # Locked, so that a concurrent retry of the same request waits and then finds the created comment
        lock_user(db, user.id)
        existing_comment = crud.get_comment_by_client_uuid(db, user.id, payload.client_uuid)
        if existing_comment:
            return _map_comment(existing_comment, user)

    comment = crud.create_comment(db, workout_id, user.id, payload.content, payload.client_uuid)
    db.flush()
    db.refresh(comment)
    return _map_comment(comment, user)


def delete_comment(db: Session, user: User, workout_id: int, comment_id: int) -> None:
    """
    Users delete their own comments, also on a post they can't see anymore, and all comments on their own posts. For
    everyone else the comment is not found.
    """
    row = crud.get_comment_with_post_owner(db, workout_id, comment_id)
    if row is None or user.id not in (row[0].user_id, row[1]):
        raise CommentNotFoundError(f"Comment with ID {comment_id} not found.", ErrorReason.COMMENT_NOT_FOUND)
    db.delete(row[0])
    db.flush()
