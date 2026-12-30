from datetime import datetime
from uuid import UUID

from sqlalchemy import ColumnElement, case, delete, func, or_, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from app.db.models import BlockedUser, Exercise, Friend, PostComment, PostCongrats, User, Workout


def _friend_ids(user_id: int):
    return select(case((Friend.user_id_1 == user_id, Friend.user_id_2), else_=Friend.user_id_1)).where(
        or_(Friend.user_id_1 == user_id, Friend.user_id_2 == user_id)
    )


def _not_blocked(user_id: int, other_id) -> ColumnElement[bool]:
    """Neither of the two blocked the other"""
    blocked = select(BlockedUser.blocked_id).where(BlockedUser.user_id == user_id)
    blocking = select(BlockedUser.user_id).where(BlockedUser.blocked_id == user_id)
    return other_id.not_in(blocked.union(blocking))


def _is_post() -> ColumnElement[bool]:
    """A workout that is continued disappears from the feed until it ends again"""
    return Workout.post.is_(True) & Workout.deleted_at.is_(None) & Workout.in_progress.is_(False)


def get_posts(
    db: Session, user_id: int, own: bool, before: tuple[datetime, int] | None, limit: int
) -> list[tuple[Workout, User]]:
    """
    The posts of the user's friends, or the user's own ones, with who posted them, newest first. before is the date and
    the ID of the last post of the previous page.
    """
    statement = (
        select(Workout, User)
        .join(User, User.id == Workout.user_id)
        .options(selectinload(Workout.exercises))
        .where(_is_post(), User.deleted_at.is_(None))
        .order_by(Workout.date.desc(), Workout.id.desc())
        .limit(limit)
    )
    if own:
        statement = statement.where(Workout.user_id == user_id)
    else:
        statement = statement.where(Workout.user_id.in_(_friend_ids(user_id)), _not_blocked(user_id, Workout.user_id))
    if before is not None:
        statement = statement.where(tuple_(Workout.date, Workout.id) < before)
    return list(db.execute(statement).tuples().all())


def get_visible_post(db: Session, workout_id: int, user_id: int) -> Workout | None:
    """The post if it is the user's or one of a friend, like in get_posts."""
    return db.scalars(
        select(Workout)
        .join(User, User.id == Workout.user_id)
        .where(
            Workout.id == workout_id,
            _is_post(),
            User.deleted_at.is_(None),
            or_(
                Workout.user_id == user_id,
                Workout.user_id.in_(_friend_ids(user_id)) & _not_blocked(user_id, Workout.user_id)
            )
        )
    ).first()


def get_exercises(db: Session, exercise_ids: set[int]) -> dict[int, Exercise]:
    """The exercises with their muscles by ID, also deleted and custom ones: the workouts still contain them."""
    if not exercise_ids:
        return {}
    exercises = db.scalars(
        select(Exercise).options(selectinload(Exercise.exercise_muscles)).where(Exercise.id.in_(exercise_ids))
    ).all()
    return {exercise.id: exercise for exercise in exercises}


# Congrats


def add_congrats(db: Session, workout_id: int, user_id: int) -> None:
    db.execute(insert(PostCongrats).values(workout_id=workout_id, user_id=user_id).on_conflict_do_nothing())


def delete_congrats(db: Session, workout_id: int, user_id: int) -> None:
    db.execute(delete(PostCongrats).where(PostCongrats.workout_id == workout_id, PostCongrats.user_id == user_id))


def count_congrats(db: Session, workout_ids: list[int]) -> dict[int, int]:
    """By workout, without the ones of deleted users. Workouts without any are left out."""
    rows = db.execute(
        select(PostCongrats.workout_id, func.count())
        .join(User, User.id == PostCongrats.user_id)
        .where(PostCongrats.workout_id.in_(workout_ids), User.deleted_at.is_(None))
        .group_by(PostCongrats.workout_id)
    ).tuples().all()
    return dict(rows)


def get_congratulated_ids(db: Session, workout_ids: list[int], user_id: int) -> set[int]:
    """The workouts the user congratulated on"""
    return set(db.scalars(
        select(PostCongrats.workout_id).where(PostCongrats.workout_id.in_(workout_ids), PostCongrats.user_id == user_id)
    ).all())


# Comments


def _is_visible_comment(user_id: int) -> ColumnElement[bool]:
    """
    Not the ones of deleted users and of users who blocked the user or are blocked: the friends of a user aren't
    necessarily friends of each other. The statement has to join User as the author.
    """
    return User.deleted_at.is_(None) & _not_blocked(user_id, PostComment.user_id)


def get_comments(db: Session, workout_id: int, user_id: int) -> list[tuple[PostComment, User]]:
    """The comments the user sees on a post with their authors, oldest first."""
    return list(db.execute(
        select(PostComment, User)
        .join(User, User.id == PostComment.user_id)
        .where(PostComment.workout_id == workout_id, _is_visible_comment(user_id))
        .order_by(PostComment.created_at, PostComment.id)
    ).tuples().all())


def count_comments(db: Session, workout_ids: list[int], user_id: int) -> dict[int, int]:
    """How many comments get_comments returns by workout. Workouts without any are left out."""
    rows = db.execute(
        select(PostComment.workout_id, func.count())
        .join(User, User.id == PostComment.user_id)
        .where(PostComment.workout_id.in_(workout_ids), _is_visible_comment(user_id))
        .group_by(PostComment.workout_id)
    ).tuples().all()
    return dict(rows)


def create_comment(db: Session, workout_id: int, user_id: int, content: str, client_uuid: UUID | None) -> PostComment:
    comment = PostComment(workout_id=workout_id, user_id=user_id, content=content, client_uuid=client_uuid)
    db.add(comment)
    return comment


def get_comment_by_client_uuid(db: Session, user_id: int, client_uuid: UUID) -> PostComment | None:
    return db.scalars(
        select(PostComment).where(PostComment.user_id == user_id, PostComment.client_uuid == client_uuid)
    ).first()


def get_comment_with_post_owner(db: Session, workout_id: int, comment_id: int) -> tuple[PostComment, int] | None:
    """The comment and the ID of the user who posted the workout"""
    return db.execute(
        select(PostComment, Workout.user_id)
        .join(Workout, Workout.id == PostComment.workout_id)
        .where(PostComment.id == comment_id, PostComment.workout_id == workout_id)
    ).tuples().first()
