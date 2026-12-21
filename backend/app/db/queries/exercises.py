from datetime import datetime
from uuid import UUID

from sqlalchemy import any_, delete, exists, literal, or_, select, true
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, joinedload

from app.db.models import (
    Equipment,
    EquipmentTranslation,
    Exercise,
    ExerciseLike,
    ExerciseMuscle,
    ExerciseNote,
    ExerciseTranslation,
    Muscle,
    MuscleGroup,
    MuscleGroupTranslation,
    MuscleTranslation,
    Workout,
    WorkoutExercise,
    WorkoutScheme,
    WorkoutSchemeExercise,
)
from app.db.queries.sync import get_sync_time  # noqa: F401 (re-exported for the exercise service)


def create_exercise(db: Session, exercise_data: dict) -> Exercise:
    db_exercise = Exercise(**exercise_data)
    db.add(db_exercise)
    return db_exercise


def create_exercise_muscles(db: Session, exercise_id: int, primary_ids: list[int], secondary_ids: list[int]) -> None:
    junction_records = []

    for muscle_id in primary_ids:
        junction_records.append(
            ExerciseMuscle(exercise_id=exercise_id, muscle_id=muscle_id, is_primary=True)
        )

    for muscle_id in secondary_ids:
        junction_records.append(
            ExerciseMuscle(exercise_id=exercise_id, muscle_id=muscle_id, is_primary=False)
        )

    if junction_records:
        db.bulk_save_objects(junction_records)


def get_all_exercises_for_user(db: Session, user_id: int) -> list[Exercise]:
    """
    Non-deleted exercises that are verified or were created by the user.
    """
    return (
        db.query(Exercise)
        .options(joinedload(Exercise.exercise_muscles))
        .filter(
            Exercise.deleted_at.is_(None),
            or_(
                Exercise.verified == true(),
                Exercise.user_id == user_id
            )
        )
        .all()
    )

def get_exercise_delta(db: Session, user_id: int, last_sync_time: datetime) -> list[Exercise]:
    """
    Including deleted ones. The comparison is inclusive, since changes with exactly the sync timestamp may not have been
    visible at the last sync.
    """
    return (
        db.query(Exercise)
        .options(joinedload(Exercise.exercise_muscles))
        .filter(
            or_(
                Exercise.updated_at >= last_sync_time,
                Exercise.created_at >= last_sync_time,
                Exercise.deleted_at >= last_sync_time
            ),
            or_(
                Exercise.verified == true(),
                Exercise.user_id == user_id
            )
        )
        .all()
    )


def get_exercise_by_id(db: Session, exercise_id: int, for_update: bool = False) -> Exercise | None:
    """
    for_update locks the row until the end of the transaction.
    """
    query = db.query(Exercise).filter(Exercise.id == exercise_id)
    if for_update:
        query = query.with_for_update()
    return query.first()


def get_exercise_by_client_uuid(db: Session, user_id: int, client_uuid: UUID) -> Exercise | None:
    """
    Including deleted ones.
    """
    return (
        db.query(Exercise)
        .options(joinedload(Exercise.exercise_muscles))
        .filter(Exercise.user_id == user_id, Exercise.client_uuid == client_uuid)
        .first()
    )


def get_usable_exercise_by_id(db: Session, exercise_id: int, user_id: int) -> Exercise | None:
    """
    Only if the user may use it (verified or created by the user). The row is share-locked until the end of the
    transaction, so that the exercise can't be changed or deleted while it's being added to a workout.
    """
    return (
        db.query(Exercise)
        .filter(
            Exercise.id == exercise_id,
            Exercise.deleted_at.is_(None),
            or_(
                Exercise.verified == true(),
                Exercise.user_id == user_id
            )
        )
        .with_for_update(read=True)
        .first()
    )


def is_exercise_used_in_workouts(db: Session, exercise_id: int) -> bool:
    return db.query(
        exists().where(
            WorkoutExercise.exercise_id == exercise_id,
            WorkoutExercise.workout_id == Workout.id,
            Workout.deleted_at.is_(None)
        )
    ).scalar()


def is_exercise_used_in_workout_schemes(db: Session, exercise_id: int) -> bool:
    return db.query(
        exists().where(
            WorkoutSchemeExercise.exercise_id == exercise_id,
            WorkoutSchemeExercise.workout_scheme_id == WorkoutScheme.id,
            WorkoutScheme.deleted_at.is_(None)
        )
    ).scalar()


def set_exercise_like(db: Session, exercise_id: int, user_id: int, like: bool) -> None:
    db.execute(
        insert(ExerciseLike)
        .values(exercise_id=exercise_id, user_id=user_id, like=like)
        .on_conflict_do_update(index_elements=[ExerciseLike.exercise_id, ExerciseLike.user_id], set_={"like": like})
    )


def delete_exercise_like(db: Session, exercise_id: int, user_id: int) -> None:
    db.execute(delete(ExerciseLike).where(ExerciseLike.exercise_id == exercise_id, ExerciseLike.user_id == user_id))


def get_exercise_likes(db: Session, user_id: int) -> list[ExerciseLike]:
    return list(db.scalars(
        select(ExerciseLike).where(ExerciseLike.user_id == user_id).order_by(ExerciseLike.exercise_id)
    ).all())


def merge_exercise_likes(db: Session, from_exercise_id: int, into_exercise_id: int) -> None:
    """
    Copies the likes of an exercise to the one that replaces it. Users who already like or dislike that one keep theirs.
    """
    db.execute(
        insert(ExerciseLike)
        .from_select(
            ["exercise_id", "user_id", "like"],
            select(literal(into_exercise_id), ExerciseLike.user_id, ExerciseLike.like)
            .where(ExerciseLike.exercise_id == from_exercise_id)
        )
        .on_conflict_do_nothing(index_elements=[ExerciseLike.exercise_id, ExerciseLike.user_id])
    )


def set_exercise_note(db: Session, exercise_id: int, user_id: int, note: str) -> None:
    db.execute(
        insert(ExerciseNote)
        .values(exercise_id=exercise_id, user_id=user_id, note=note)
        .on_conflict_do_update(index_elements=[ExerciseNote.exercise_id, ExerciseNote.user_id], set_={"note": note})
    )


def delete_exercise_note(db: Session, exercise_id: int, user_id: int) -> None:
    db.execute(delete(ExerciseNote).where(ExerciseNote.exercise_id == exercise_id, ExerciseNote.user_id == user_id))


def get_exercise_notes(db: Session, user_id: int) -> list[ExerciseNote]:
    return list(db.scalars(
        select(ExerciseNote).where(ExerciseNote.user_id == user_id).order_by(ExerciseNote.exercise_id)
    ).all())


def merge_exercise_notes(db: Session, from_exercise_id: int, into_exercise_id: int) -> None:
    """
    Copies the notes of an exercise to the one that replaces it. Users who already have a note on that one keep theirs.
    """
    db.execute(
        insert(ExerciseNote)
        .from_select(
            ["exercise_id", "user_id", "note"],
            select(literal(into_exercise_id), ExerciseNote.user_id, ExerciseNote.note)
            .where(ExerciseNote.exercise_id == from_exercise_id)
        )
        .on_conflict_do_nothing(index_elements=[ExerciseNote.exercise_id, ExerciseNote.user_id])
    )


def get_all_equipment(db: Session) -> list[Equipment]:
    return db.query(Equipment).order_by(Equipment.id).all()


def get_all_muscle_groups(db: Session) -> list[MuscleGroup]:
    return db.query(MuscleGroup).order_by(MuscleGroup.id).all()


def get_all_muscles(db: Session) -> list[Muscle]:
    return db.query(Muscle).order_by(Muscle.id).all()


def get_exercise_translations(db: Session, language: str, exercise_ids: list[int]) -> dict[int, ExerciseTranslation]:
    if not exercise_ids:
        return {}
    statement = select(ExerciseTranslation).where(
        ExerciseTranslation.language == language, ExerciseTranslation.exercise_id.in_(exercise_ids)
    )
    return {translation.exercise_id: translation for translation in db.scalars(statement)}


def get_exercise_names(db: Session, exercise_ids: list[int]) -> dict[int, list[str]]:
    """The translated names in all languages by exercise ID, without the exercises that aren't translated."""
    names: dict[int, list[str]] = {}
    if not exercise_ids:
        return names
    statement = (
        select(ExerciseTranslation.exercise_id, ExerciseTranslation.name)
        .where(ExerciseTranslation.exercise_id.in_(exercise_ids))
        .order_by(ExerciseTranslation.language)
    )
    for exercise_id, name in db.execute(statement).all():
        names.setdefault(exercise_id, []).append(name)
    return names


def _translated_names(db: Session, model: type[EquipmentTranslation | MuscleGroupTranslation | MuscleTranslation], key: str, language: str) -> dict[int, str]:
    column = getattr(model, key)
    return {row_id: name for row_id, name in db.execute(select(column, model.name).where(model.language == language)).all()}


def get_equipment_names(db: Session, language: str) -> dict[int, str]:
    """The translated names by equipment ID, without the equipment that isn't translated."""
    return _translated_names(db, EquipmentTranslation, "equipment_id", language)


def get_muscle_group_names(db: Session, language: str) -> dict[int, str]:
    return _translated_names(db, MuscleGroupTranslation, "muscle_group_id", language)


def get_muscle_names(db: Session, language: str) -> dict[int, str]:
    return _translated_names(db, MuscleTranslation, "muscle_id", language)


def get_existing_muscle_ids(db: Session, muscle_ids: list[int]) -> set[int]:
    if not muscle_ids:
        return set()
    return set(db.scalars(select(Muscle.id).where(Muscle.id.in_(muscle_ids))).all())


def muscle_group_exists(db: Session, muscle_group_id: int) -> bool:
    return db.get(MuscleGroup, muscle_group_id) is not None


def equipment_exists(db: Session, equipment_id: int) -> bool:
    return db.get(Equipment, equipment_id) is not None


def delete_exercise_muscles(db: Session, exercise_id: int) -> None:
    db.execute(delete(ExerciseMuscle).where(ExerciseMuscle.exercise_id == exercise_id))


def get_public_exercises(db: Session) -> list[Exercise]:
    """
    Non-deleted verified exercises, sorted by name, for the public exercise library.
    """
    return (
        db.query(Exercise)
        .options(joinedload(Exercise.exercise_muscles))
        .filter(Exercise.deleted_at.is_(None), Exercise.verified == true())
        .order_by(Exercise.name, Exercise.id)
        .all()
    )


def is_public_exercise_image(db: Session, image_hash: str) -> bool:
    """
    Whether the image belongs to a non-deleted verified exercise.
    """
    return db.query(
        exists().where(
            Exercise.deleted_at.is_(None),
            Exercise.verified == true(),
            literal(image_hash) == any_(Exercise.image_urls)
        )
    ).scalar()
