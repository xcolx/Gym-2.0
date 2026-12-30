from collections import defaultdict
from datetime import UTC, date, datetime

from sqlalchemy import func
from sqlalchemy.orm import Session

import app.db.queries.exercises as exercise_crud
import app.db.queries.workouts as crud
from app.core.errors import (
    ErrorReason,
    ExerciseNotFoundError,
    InvalidRepetitionCountError,
    InvalidWorkoutStateError,
    WorkoutExerciseNotFoundError,
    WorkoutNotFoundError,
)
from app.db.models import Exercise, User, Workout, WorkoutExercise
from app.db.queries.sync import check_last_sync_time
from app.schemas import (
    CreateWorkoutExerciseChange,
    CreateWorkoutRequest,
    SingleWorkoutDeltaResponse,
    UpdateWorkoutExerciseChange,
    UpdateWorkoutRequest,
    WorkoutDeltaResponse,
    WorkoutExerciseResponse,
    WorkoutListResponse,
    WorkoutResponse,
)
from app.schemas.users import StatsPoint, UserStatsResponse
from app.schemas.workouts import MAX_EXERCISES
from app.services.push_service import local_day
from app.util.time import to_iso

SET_FIELDS = ("reps", "weights", "time", "intensity", "distance")


def _get_owned_workout(db: Session, user_id: int, workout_id: int, for_update: bool = False) -> Workout:
    """
    Workouts of other users are reported as not found, so that existing IDs cannot be probed.
    """
    db_workout = crud.get_workout_by_id(db, workout_id, for_update=for_update)
    if not db_workout or db_workout.deleted_at is not None or db_workout.user_id != user_id:
        raise WorkoutNotFoundError(f"Workout with ID {workout_id} not found.", ErrorReason.WORKOUT_NOT_FOUND)
    return db_workout


def _get_owned_workout_exercise(db: Session, user_id: int, workout_exercise_id: int) -> tuple[Workout, WorkoutExercise]:
    """
    The workout is locked, so that concurrent changes to the exercise order are serialized.
    """
    workout_id = crud.get_workout_id_of_workout_exercise(db, workout_exercise_id)
    not_found = WorkoutExerciseNotFoundError(f"Workout exercise with ID {workout_exercise_id} not found.")
    if workout_id is None:
        raise not_found

    try:
        db_workout = _get_owned_workout(db, user_id, workout_id, for_update=True)
    except WorkoutNotFoundError:
        raise not_found from None

    # Looked up again after locking, since it may have been deleted in the meantime
    db_workout_exercise = next((ex for ex in db_workout.exercises if ex.id == workout_exercise_id), None)
    if not db_workout_exercise:
        raise not_found

    return db_workout, db_workout_exercise


def _last_change(sent: datetime | None) -> datetime | None:
    """The last change an app sent, at most now: a clock ahead would otherwise delay the reminder to end the workout."""
    if sent is None:
        return None
    return min(sent, datetime.now(UTC))


def _set_last_change(db_workout: Workout, last_change: datetime | None) -> None:
    """
    Stores the user's last change of the workout. A new last change lets the push worker remind the user again 20
    minutes after it (push_service.remind_inactive_workouts).
    """
    if last_change != db_workout.last_change:
        db_workout.last_change = last_change
        db_workout.inactivity_reminded = False
        # In the delta, so the other devices ask with the same last change
        db_workout.updated_at = func.now()


def _note_change(db_workout: Workout) -> None:
    """
    A change of an app that doesn't send last_change (e.g. iOS up to 4.3.0): the last change of a workout in progress
    is the time of the request, the apps send their changes right away while they are online.
    """
    if db_workout.in_progress:
        _set_last_change(db_workout, datetime.now(UTC))


def _sets_from_request(values: dict, nullable_sets: bool) -> dict:
    """
    The values of a request with the set arrays as they are stored, where None is a value that wasn't entered. Clients
    without nullable_sets send 0 for it.
    """
    if nullable_sets:
        return values
    return {
        field: [value or None for value in value_or_sets] if field in SET_FIELDS and value_or_sets else value_or_sets
        for field, value_or_sets in values.items()
    }


def _sets_for_response(values: list | None, nullable_sets: bool) -> list | None:
    """The counterpart of _sets_from_request: the released apps can't read a null inside of a set array."""
    if nullable_sets or values is None:
        return values
    return [0 if value is None else value for value in values]


def _map_workout_exercise(ex: WorkoutExercise, nullable_sets: bool) -> WorkoutExerciseResponse:
    return WorkoutExerciseResponse(
        id=ex.id,
        client_uuid=ex.client_uuid,
        exercise_id=ex.exercise_id,
        unilateral=ex.unilateral,
        index=ex.index,
        reps=_sets_for_response(ex.reps, nullable_sets),
        weights=_sets_for_response(ex.weights, nullable_sets),
        time=_sets_for_response(ex.time, nullable_sets),
        intensity=_sets_for_response(ex.intensity, nullable_sets),
        distance=_sets_for_response(ex.distance, nullable_sets)
    )


def _iso_or_none(value: datetime | None) -> str | None:
    return to_iso(value) if value is not None else None


def _map_workout(workout: Workout, nullable_sets: bool) -> WorkoutResponse:
    return WorkoutResponse(
        id=workout.id,
        client_uuid=workout.client_uuid,
        name=workout.name,
        date=to_iso(workout.date),
        duration=workout.duration,
        in_progress=workout.in_progress,
        notes=workout.notes,
        last_change=_iso_or_none(workout.last_change),
        post=workout.post,
        # Sorted, since exercises created or moved in this session keep their position in the loaded collection
        exercises=[_map_workout_exercise(ex, nullable_sets) for ex in sorted(workout.exercises, key=lambda ex: ex.index)]
    )


def _normalize_sets(exercise: Exercise, sets: dict) -> dict:
    """
    Checks that only the set arrays tracked by the exercise are filled and that they all have the same length.
    Returns the set arrays to store: a list for every tracked field and None for every field the exercise does not track.
    """
    normalized = {}
    lengths = set()
    for field in SET_FIELDS:
        values = sets.get(field) or []
        if getattr(exercise, field):
            normalized[field] = values
            lengths.add(len(values))
        elif values:
            raise InvalidRepetitionCountError(f"Exercise with ID {exercise.id} does not track {field}.", ErrorReason.METRIC_NOT_TRACKED, metric=field)
        else:
            normalized[field] = None

    if len(lengths) > 1:
        raise InvalidRepetitionCountError("All set arrays of an exercise must have the same length.", ErrorReason.SET_LENGTHS_DIFFER)

    return normalized


def get_all_workouts(db: Session, user_id: int, nullable_sets: bool) -> WorkoutListResponse:
    # Taken before the query so that changes made while the query runs are included in the next delta
    sync_time = crud.get_sync_time(db)
    db_workouts = crud.get_all_workouts_for_user(db, user_id)

    return WorkoutListResponse(
        workouts=[_map_workout(workout, nullable_sets) for workout in db_workouts if workout.deleted_at is None],
        sync_time=to_iso(sync_time)
    )


def get_workout_delta(db: Session, user_id: int, last_sync_time: datetime, nullable_sets: bool) -> WorkoutDeltaResponse:
    # Taken before the query so that changes made while the query runs are included in the next delta
    current_sync_time = crud.get_sync_time(db)
    last_sync_time = check_last_sync_time(db, last_sync_time)

    db_workouts = crud.get_workout_delta(db, user_id, last_sync_time)

    updates = []

    for workout in db_workouts:
        if workout.deleted_at:
            if workout.deleted_at < last_sync_time:
                continue # Deletion was already synced
            # Reported even if the workout was created after the last sync, since the client may have received it already
            action = 2  # Deleted
        else:
            action = 0 if workout.created_at >= last_sync_time else 1  # Created or updated

        mapped_exercises = []
        if action != 2:
            mapped_exercises = [_map_workout_exercise(ex, nullable_sets) for ex in workout.exercises]

        updates.append(
            SingleWorkoutDeltaResponse(
                id=workout.id,
                client_uuid=workout.client_uuid,
                action=action,
                name=workout.name if action != 2 else None,
                date=to_iso(workout.date) if action != 2 else None,
                duration=workout.duration if action != 2 else None,
                in_progress=workout.in_progress if action != 2 else None,
                notes=workout.notes if action != 2 else None,
                last_change=_iso_or_none(workout.last_change) if action != 2 else None,
                post=workout.post if action != 2 else None,
                exercises=mapped_exercises
            )
        )

    return WorkoutDeltaResponse(
        updates=updates,
        sync_time=to_iso(current_sync_time)
    )


def create_workout(db: Session, user_id: int, payload: CreateWorkoutRequest, nullable_sets: bool) -> WorkoutResponse:
    """
    If the user already created a workout with the same client UUID, that workout is returned instead.
    """
    if payload.client_uuid is not None:
        # Locked, so that a concurrent retry of the same request waits and then finds the created workout
        crud.lock_user(db, user_id)
        existing_workout = crud.get_workout_by_client_uuid(db, user_id, payload.client_uuid)
        if existing_workout:
            return _map_workout(existing_workout, nullable_sets)

    sets_by_exercise = []
    for exercise in payload.exercises:
        db_exercise = exercise_crud.get_usable_exercise_by_id(db, exercise.exercise_id, user_id)
        if not db_exercise:
            raise ExerciseNotFoundError(f"Exercise with ID {exercise.exercise_id} not found.", ErrorReason.EXERCISE_NOT_FOUND)
        sets_by_exercise.append((exercise, _normalize_sets(db_exercise, _sets_from_request(exercise.model_dump(), nullable_sets))))

    db_workout = crud.create_workout(
        db=db,
        user_id=user_id,
        name=payload.name,
        date=payload.date,
        duration=payload.duration,
        in_progress=payload.in_progress,
        notes=payload.notes,
        client_uuid=payload.client_uuid,
        # Without one the start counts, see push_service.remind_inactive_workouts
        last_change=_last_change(payload.last_change),
        post=payload.post
    )
    db.flush()

    for exercise, sets in sorted(sets_by_exercise, key=lambda item: item[0].index):
        db_workout.exercises.append(
            crud.create_workout_exercise(
                db=db,
                workout_id=db_workout.id,
                exercise_id=exercise.exercise_id,
                unilateral=exercise.unilateral,
                index=exercise.index,
                client_uuid=exercise.client_uuid,
                **sets
            )
        )
    db.flush()

    return _map_workout(db_workout, nullable_sets)


def _create_workout_exercise(db: Session, user_id: int, db_workout: Workout, change: CreateWorkoutExerciseChange, nullable_sets: bool) -> None:
    """
    Exercises at or after the index are moved back by one. If the workout already contains an exercise with the same
    client UUID, nothing is changed.
    """
    if change.client_uuid is not None:
        existing_exercise = crud.get_workout_exercise_by_client_uuid(db, db_workout.id, change.client_uuid)
        if existing_exercise:
            return

    db_exercise = exercise_crud.get_usable_exercise_by_id(db, change.exercise_id, user_id)
    if not db_exercise:
        raise ExerciseNotFoundError(f"Exercise with ID {change.exercise_id} not found.", ErrorReason.EXERCISE_NOT_FOUND)
    sets = _normalize_sets(db_exercise, _sets_from_request(change.model_dump(), nullable_sets))

    existing_exercises = db_workout.exercises
    if len(existing_exercises) >= MAX_EXERCISES:
        raise InvalidWorkoutStateError(f"A workout can have at most {MAX_EXERCISES} exercises.", ErrorReason.TOO_MANY_WORKOUT_EXERCISES, max=MAX_EXERCISES)
    if change.index > len(existing_exercises):
        raise InvalidWorkoutStateError(f"Index must be between 0 and {len(existing_exercises)}.", ErrorReason.INDEX_OUT_OF_RANGE, max=len(existing_exercises))

    for ex in existing_exercises:
        if ex.index >= change.index:
            ex.index += 1

    db_workout_exercise = crud.create_workout_exercise(
        db=db,
        workout_id=db_workout.id,
        exercise_id=change.exercise_id,
        unilateral=change.unilateral,
        index=change.index,
        client_uuid=change.client_uuid,
        **sets
    )
    # Added to the loaded collection, so that later changes of the same request see it
    db_workout.exercises.append(db_workout_exercise)

    db_workout.updated_at = func.now()
    db.flush()


def update_workout(db: Session, user_id: int, workout_id: int, payload: UpdateWorkoutRequest, nullable_sets: bool) -> WorkoutResponse:
    """
    First its fields, then the changes to its exercises in the given order. The workout is locked, so that concurrent
    changes to the exercise order are serialized.
    """
    db_workout = _get_owned_workout(db, user_id, workout_id, for_update=True)
    was_in_progress = db_workout.in_progress

    changes = payload.model_dump(exclude_unset=True, exclude={"exercise_changes", "last_change"})
    if changes or "last_change" in payload.model_fields_set:
        for field, value in changes.items():
            setattr(db_workout, field, value)
        if "last_change" in payload.model_fields_set:
            _set_last_change(db_workout, _last_change(payload.last_change))
        elif changes or payload.exercise_changes:
            _note_change(db_workout)
        if db_workout.in_progress and not was_in_progress:
            # Continued: reminded again once it isn't changed anymore
            db_workout.inactivity_reminded = False

        db_workout.updated_at = func.now()
        db.flush()
    elif payload.exercise_changes:
        _note_change(db_workout)

    for change in payload.exercise_changes:
        if isinstance(change, CreateWorkoutExerciseChange):
            _create_workout_exercise(db, user_id, db_workout, change, nullable_sets)
        else:
            _update_workout_exercise(db, user_id, db_workout, change, nullable_sets)

    return _map_workout(db_workout, nullable_sets)


def _update_workout_exercise(db: Session, user_id: int, db_workout: Workout, change: UpdateWorkoutExerciseChange, nullable_sets: bool) -> None:
    """
    A changed index shifts the exercises in between. Exercises of other workouts are reported as not found.
    """
    db_workout_exercise = next((ex for ex in db_workout.exercises if ex.id == change.id), None)
    if not db_workout_exercise:
        raise WorkoutExerciseNotFoundError(f"Workout exercise with ID {change.id} not found.", ErrorReason.WORKOUT_EXERCISE_NOT_FOUND)

    changes = _sets_from_request(change.model_dump(exclude_unset=True, exclude={"op", "id"}), nullable_sets)

    if "exercise_id" in changes or any(field in changes for field in SET_FIELDS):
        if "exercise_id" in changes:
            db_exercise = exercise_crud.get_usable_exercise_by_id(db, changes["exercise_id"], user_id)
        else:
            # The current exercise may no longer be usable (e.g. deleted), but its tracked fields still apply
            db_exercise = exercise_crud.get_exercise_by_id(db, db_workout_exercise.exercise_id)
        if not db_exercise:
            raise ExerciseNotFoundError(f"Exercise with ID {changes.get('exercise_id', db_workout_exercise.exercise_id)} not found.", ErrorReason.EXERCISE_NOT_FOUND)

        # All set arrays are replaced, so that fields the (new) exercise does not track become None
        changes.update(_normalize_sets(db_exercise, {
            field: changes[field] if field in changes else getattr(db_workout_exercise, field)
            for field in SET_FIELDS
        }))

    if "index" in changes:
        new_index = changes.pop("index")
        old_index = db_workout_exercise.index
        if new_index >= len(db_workout.exercises):
            raise InvalidWorkoutStateError(f"Index must be between 0 and {len(db_workout.exercises) - 1}.", ErrorReason.INDEX_OUT_OF_RANGE, max=len(db_workout.exercises) - 1)

        for ex in db_workout.exercises:
            if ex is db_workout_exercise:
                continue
            if old_index < ex.index <= new_index:
                ex.index -= 1
            elif new_index <= ex.index < old_index:
                ex.index += 1
        db_workout_exercise.index = new_index
        has_changes = new_index != old_index
    else:
        has_changes = False

    if changes or has_changes:
        for field, value in changes.items():
            setattr(db_workout_exercise, field, value)

        db_workout.updated_at = func.now()
        db.flush()


def delete_workout(db: Session, user_id: int, workout_id: int) -> None:
    db_workout = _get_owned_workout(db, user_id, workout_id)

    db_workout.deleted_at = func.now()
    db.flush()


def delete_workout_exercise(db: Session, user_id: int, workout_exercise_id: int) -> None:
    """
    Closes the gap in the exercise order.
    """
    db_workout, db_workout_exercise = _get_owned_workout_exercise(db, user_id, workout_exercise_id)

    # Removing it from the collection deletes the row (delete-orphan cascade)
    db_workout.exercises.remove(db_workout_exercise)
    for ex in db_workout.exercises:
        if ex.index > db_workout_exercise.index:
            ex.index -= 1

    _note_change(db_workout)
    db_workout.updated_at = func.now()
    db.flush()


def number_of_sets(ex: WorkoutExercise) -> int:
    """Like the apps count them: the right and the left side of a unilateral set have an entry each, but are one set."""
    entries = next((len(values) for field in SET_FIELDS if (values := getattr(ex, field)) is not None), 0)
    return entries // 2 if ex.unilateral else entries


def _workout_amounts(workout: Workout) -> dict[str, float]:
    """What the workout adds to each total of UserStatsResponse, calculated like in the apps (StatsOverview.swift)."""
    return {
        "workouts": 1,
        "trained": workout.duration,
        "sets": sum(number_of_sets(ex) for ex in workout.exercises),
        "reps": sum(reps or 0 for ex in workout.exercises for reps in ex.reps or []),
        # Only of the exercises that track both
        "volume": sum(
            (reps or 0) * float(weight or 0)
            for ex in workout.exercises
            for reps, weight in zip(ex.reps or [], ex.weights or [], strict=False)
        ),
        "distance": sum(float(distance or 0) for ex in workout.exercises for distance in ex.distance or []),
    }


def get_stats(db: Session, user: User) -> UserStatsResponse:
    """
    How the totals of the user's finished workouts grew. Per day in the user's time zone rather than per workout, so
    the points don't tell when the user trained.
    """
    totals: dict[str, float] = defaultdict(float)
    # The total at the end of each day that added to it. The workouts are sorted by date, and so are the days.
    points: dict[str, dict[date, float]] = defaultdict(dict)
    for workout in crud.get_finished_workouts(db, user.id):
        day, _ = local_day(workout.date, user.timezone)
        for name, amount in _workout_amounts(workout).items():
            if amount > 0:
                totals[name] += amount
                points[name][day] = round(totals[name], 3)

    return UserStatsResponse(**{
        name: [StatsPoint(date=day, value=value) for day, value in points[name].items()]
        for name in UserStatsResponse.model_fields
    })
