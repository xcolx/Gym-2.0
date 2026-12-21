from datetime import datetime

from sqlalchemy import func
from sqlalchemy.orm import Session

import app.db.queries.exercises as crud
from app.core.errors import (
    ErrorReason,
    ExerciseCreationError,
    ExerciseInUseError,
    ExerciseNotFoundError,
    ImageNotFoundError,
    PermissionDeniedError,
)
from app.db.models import Exercise, ExerciseTranslation
from app.db.queries.sync import check_last_sync_time
from app.db.queries.workouts import lock_user
from app.i18n import DEFAULT_LANGUAGE, catalog_language
from app.schemas import (
    CreateExerciseRequest,
    EquipmentResponse,
    ExerciseDeltaResponse,
    ExerciseLikeResponse,
    ExerciseListResponse,
    ExerciseNoteResponse,
    ExerciseResponse,
    MuscleGroupResponse,
    MuscleResponse,
    PublicExerciseLibraryResponse,
    PublicExerciseResponse,
    PublicMuscleResponse,
    SingleExerciseDeltaResponse,
    UpdateExerciseLikeRequest,
    UpdateExerciseNoteRequest,
)
from app.services import image_service
from app.util.time import to_iso

EXERCISE_IMAGE_QUALITY = 85
EXERCISE_IMAGE_MAX_DIMENSION = 1280
# An exercise is explained by a series of images, e.g. one per keyframe of the movement
MAX_EXERCISE_IMAGES = 10


def _validate_exercise_references(db: Session, payload: CreateExerciseRequest) -> None:
    """
    Also ensures that no muscle is listed twice.
    """
    if not crud.muscle_group_exists(db, payload.muscle_group_id):
        raise ExerciseCreationError(f"Muscle group with ID {payload.muscle_group_id} does not exist.", ErrorReason.MUSCLE_GROUP_NOT_FOUND)
    if not crud.equipment_exists(db, payload.equipment_id):
        raise ExerciseCreationError(f"Equipment with ID {payload.equipment_id} does not exist.", ErrorReason.EQUIPMENT_NOT_FOUND)

    all_muscle_ids = payload.primary_muscle_ids + payload.secondary_muscle_ids
    if len(all_muscle_ids) != len(set(all_muscle_ids)):
        raise ExerciseCreationError("A muscle can only be listed once, either as primary or as secondary muscle.", ErrorReason.MUSCLE_LISTED_TWICE)

    missing_ids = set(all_muscle_ids) - crud.get_existing_muscle_ids(db, all_muscle_ids)
    if missing_ids:
        raise ExerciseCreationError(f"Muscles with IDs {sorted(missing_ids)} do not exist.", ErrorReason.MUSCLES_NOT_FOUND)


def check_image_count(count: int) -> None:
    if count > MAX_EXERCISE_IMAGES:
        raise ExerciseCreationError(f"An exercise can have at most {MAX_EXERCISE_IMAGES} images.", ErrorReason.TOO_MANY_EXERCISE_IMAGES, max=MAX_EXERCISE_IMAGES)


def _store_images(db: Session, image_contents: list[bytes]) -> list[str]:
    return [
        image_service.store_image(db, contents, quality=EXERCISE_IMAGE_QUALITY, max_dimension=EXERCISE_IMAGE_MAX_DIMENSION)
        for contents in image_contents
    ]


def _get_editable_exercise(db: Session, exercise_id: int, user_id: int, action: str, check_in_use: bool = True) -> Exercise:
    """
    Retrieves and locks a non-deleted exercise that the user is allowed to change.
    Unverified exercises of other users are reported as not found, so that existing IDs cannot be probed.
    Exercises that are part of a non-deleted workout or workout scheme cannot be deleted, unless check_in_use is False.
    """
    exercise = crud.get_exercise_by_id(db, exercise_id, for_update=True)

    if not exercise or exercise.deleted_at is not None or (not exercise.verified and exercise.user_id != user_id):
        raise ExerciseNotFoundError(f"Exercise with ID {exercise_id} not found.", ErrorReason.EXERCISE_NOT_FOUND)
    if exercise.user_id != user_id or exercise.verified:
        raise PermissionDeniedError(f"You do not have permission to {action} this exercise.", ErrorReason.EXERCISE_NOT_EDITABLE)
    if check_in_use and crud.is_exercise_used_in_workouts(db, exercise_id):
        raise ExerciseInUseError(f"The exercise cannot be {action}d because it is part of a workout.", ErrorReason.EXERCISE_IN_WORKOUT)
    if check_in_use and crud.is_exercise_used_in_workout_schemes(db, exercise_id):
        raise ExerciseInUseError(f"The exercise cannot be {action}d because it is part of a workout scheme.", ErrorReason.EXERCISE_IN_SCHEME)

    return exercise


def _translated_aliases(exercise: Exercise, translation: ExerciseTranslation) -> list[str]:
    """
    The aliases of the translation, then the English name and aliases, so that the search of the apps also finds an
    exercise by its English names. Without the translated name and duplicates (regardless of case).
    """
    aliases: list[str] = []
    seen = {translation.name.casefold()}
    for alias in [*translation.aliases, exercise.name, *exercise.aliases]:
        if alias.casefold() not in seen:
            seen.add(alias.casefold())
            aliases.append(alias)
    return aliases


def _map_exercise(
    exercise: Exercise, user_id: int, translation: ExerciseTranslation | None = None, translated_names: list[str] | None = None
) -> ExerciseResponse:
    """
    The client UUID is only included for exercises of the user. A verified exercise has the texts of its translation
    into the language of the request, if there is one (a missing description is the English one). translated_names are
    its names in all languages but English.
    """
    name, description, aliases = exercise.name, exercise.description, exercise.aliases
    if translation is not None and exercise.verified:
        name = translation.name
        description = translation.description or exercise.description
        aliases = _translated_aliases(exercise, translation)
    return ExerciseResponse(
        id=exercise.id,
        client_uuid=exercise.client_uuid if exercise.user_id == user_id else None,
        name=name,
        # Without duplicates, in their order
        other_language_names=[
            other for other in dict.fromkeys([exercise.name, *(translated_names or [])]) if other != name
        ] if exercise.verified else [],
        description=description,
        aliases=aliases,
        image_urls=exercise.image_urls,
        muscle_group_id=exercise.muscle_group_id,
        equipment_id=exercise.equipment_id,
        verified=exercise.verified,
        reps=exercise.reps,
        weights=exercise.weights,
        time=exercise.time,
        intensity=exercise.intensity,
        distance=exercise.distance,
        primary_muscle_ids=[em.muscle_id for em in exercise.exercise_muscles if em.is_primary],
        secondary_muscle_ids=[em.muscle_id for em in exercise.exercise_muscles if not em.is_primary]
    )


def _get_likes(db: Session, user_id: int) -> list[ExerciseLikeResponse]:
    return [ExerciseLikeResponse.model_validate(like) for like in crud.get_exercise_likes(db, user_id)]


def _get_notes(db: Session, user_id: int) -> list[ExerciseNoteResponse]:
    return [ExerciseNoteResponse.model_validate(note) for note in crud.get_exercise_notes(db, user_id)]


def _get_translations(db: Session, exercises: list[Exercise], language: str) -> dict[int, ExerciseTranslation]:
    """The translations of the verified exercises into the language, none for English (the exercises themselves)."""
    if language == DEFAULT_LANGUAGE:
        return {}
    return crud.get_exercise_translations(db, language, [exercise.id for exercise in exercises if exercise.verified])


def _get_translated_names(db: Session, exercises: list[Exercise]) -> dict[int, list[str]]:
    """The names of the verified exercises in all languages but English"""
    return crud.get_exercise_names(db, [exercise.id for exercise in exercises if exercise.verified])


def get_all_exercises(db: Session, user_id: int, data_language: str = DEFAULT_LANGUAGE) -> ExerciseListResponse:
    language = catalog_language(data_language)
    # Taken before the query so that changes made while the query runs are included in the next delta
    sync_time = crud.get_sync_time(db)
    exercises = crud.get_all_exercises_for_user(db, user_id)
    translations = _get_translations(db, exercises, language)
    names = _get_translated_names(db, exercises)

    return ExerciseListResponse(
        exercises=[_map_exercise(exercise, user_id, translations.get(exercise.id), names.get(exercise.id)) for exercise in exercises],
        likes=_get_likes(db, user_id),
        notes=_get_notes(db, user_id),
        sync_time=to_iso(sync_time),
        language=language,
    )


def get_exercise_delta(db, user_id: int, last_sync_time: datetime, data_language: str = DEFAULT_LANGUAGE) -> ExerciseDeltaResponse:
    """
    A translation that changed reaches the clients as an update of its exercise (the admin updates the exercise too).
    """
    language = catalog_language(data_language)
    # Taken before the query so that changes made while the query runs are included in the next delta
    current_sync_time = crud.get_sync_time(db)
    last_sync_time = check_last_sync_time(db, last_sync_time)

    exercises = crud.get_exercise_delta(db, user_id, last_sync_time)
    existing = [exercise for exercise in exercises if not exercise.deleted_at]
    translations = _get_translations(db, existing, language)
    names = _get_translated_names(db, existing)

    response_list = []

    for exercise in exercises:
        if exercise.deleted_at:
            if exercise.deleted_at < last_sync_time:
                continue # Deletion was already synced
            # Reported even if the exercise was created after the last sync, since the client may have received it already
            action = 2  # Deleted
        else:
            action = 0 if exercise.created_at >= last_sync_time else 1  # Created or updated

        response_list.append(
            SingleExerciseDeltaResponse(
                action=action,
                **_map_exercise(exercise, user_id, translations.get(exercise.id), names.get(exercise.id)).model_dump()
            )
        )

    return ExerciseDeltaResponse(
        updates=response_list,
        # All of them, a user only has a few. So the likes need no timestamps of their own.
        likes=_get_likes(db, user_id),
        # All of them as well, like the likes
        notes=_get_notes(db, user_id),
        sync_time=to_iso(current_sync_time),
        language=language,
    )


def create_exercise(db: Session, payload: CreateExerciseRequest, user_id: int, image_contents: list[bytes]) -> ExerciseResponse:
    """
    The images are shown in the order they were uploaded. If the user already created an exercise with the same client
    UUID, that exercise is returned instead.
    """
    if payload.client_uuid is not None:
        # Locked, so that a concurrent retry of the same request waits and then finds the created exercise
        lock_user(db, user_id)
        existing_exercise = crud.get_exercise_by_client_uuid(db, user_id, payload.client_uuid)
        if existing_exercise:
            return _map_exercise(existing_exercise, user_id)

    _validate_exercise_references(db, payload)
    check_image_count(len(image_contents))
    image_hashes = _store_images(db, image_contents)

    exercise_data = {
        "client_uuid": payload.client_uuid,
        "name": payload.name,
        "description": payload.description,
        "aliases": payload.aliases,
        "image_urls": image_hashes,
        "muscle_group_id": payload.muscle_group_id,
        "equipment_id": payload.equipment_id,
        "reps": payload.reps,
        "weights": payload.weights,
        "time": payload.time,
        "intensity": payload.intensity,
        "distance": payload.distance,
        "user_id": user_id,
        "verified": False,
        "created_at": func.now()
    }

    db_exercise = crud.create_exercise(db, exercise_data)
    db.flush()

    crud.create_exercise_muscles(
        db=db,
        exercise_id=db_exercise.id,
        primary_ids=payload.primary_muscle_ids,
        secondary_ids=payload.secondary_muscle_ids
    )

    db.refresh(db_exercise)

    return ExerciseResponse(
        id=db_exercise.id,
        client_uuid=db_exercise.client_uuid,
        name=db_exercise.name,
        description=db_exercise.description,
        aliases=db_exercise.aliases,
        image_urls=db_exercise.image_urls,
        muscle_group_id=db_exercise.muscle_group_id,
        equipment_id=db_exercise.equipment_id,
        verified=db_exercise.verified,
        reps=db_exercise.reps,
        weights=db_exercise.weights,
        intensity=db_exercise.intensity,
        time=db_exercise.time,
        distance=db_exercise.distance,
        primary_muscle_ids=payload.primary_muscle_ids,
        secondary_muscle_ids=payload.secondary_muscle_ids
    )


def update_exercise(
    db: Session, exercise_id: int, payload: CreateExerciseRequest, user_id: int,
    kept_image_urls: list[str], image_contents: list[bytes]
) -> ExerciseResponse:
    """
    The tracked metrics can only be changed as long as the exercise is not part of a workout, since the set data of
    those workouts depends on them. The images become the stored images listed in kept_image_urls (in that order)
    followed by the uploaded ones. Hashes that are not images of the exercise are ignored, e.g. the ones of a client
    that hasn't received an earlier change yet.
    """
    exercise = _get_editable_exercise(db, exercise_id, user_id, "update", check_in_use=False)

    metrics_changed = (exercise.reps, exercise.weights, exercise.time, exercise.intensity, exercise.distance) != \
        (payload.reps, payload.weights, payload.time, payload.intensity, payload.distance)
    if metrics_changed and crud.is_exercise_used_in_workouts(db, exercise_id):
        raise ExerciseInUseError("The tracked metrics of the exercise cannot be changed because it is part of a workout.", ErrorReason.EXERCISE_METRICS_IN_USE)

    _validate_exercise_references(db, payload)

    kept = list(dict.fromkeys(image_hash for image_hash in kept_image_urls if image_hash in exercise.image_urls))
    check_image_count(len(kept) + len(image_contents))
    for image_hash in exercise.image_urls:
        if image_hash not in kept:
            image_service.discard_image(db, image_hash)
    exercise.image_urls = kept + _store_images(db, image_contents)

    update_data = {
        "name": payload.name,
        "description": payload.description,
        "aliases": payload.aliases,
        "muscle_group_id": payload.muscle_group_id,
        "equipment_id": payload.equipment_id,
        "reps": payload.reps,
        "weights": payload.weights,
        "time": payload.time,
        "intensity": payload.intensity,
        "distance": payload.distance,
        "updated_at": func.now()
    }

    for key, value in update_data.items():
        setattr(exercise, key, value)

    crud.delete_exercise_muscles(db, exercise_id)
    crud.create_exercise_muscles(db, exercise_id, payload.primary_muscle_ids, payload.secondary_muscle_ids)

    db.flush()
    db.refresh(exercise)

    return ExerciseResponse(
        id=exercise.id,
        client_uuid=exercise.client_uuid,
        name=exercise.name,
        description=exercise.description,
        aliases=exercise.aliases,
        image_urls=exercise.image_urls,
        muscle_group_id=exercise.muscle_group_id,
        equipment_id=exercise.equipment_id,
        verified=exercise.verified,
        reps=exercise.reps,
        weights=exercise.weights,
        intensity=exercise.intensity,
        time=exercise.time,
        distance=exercise.distance,
        primary_muscle_ids=payload.primary_muscle_ids,
        secondary_muscle_ids=payload.secondary_muscle_ids
    )


def soft_delete_exercise(db: Session, exercise_id: int, user_id: int):
    exercise = _get_editable_exercise(db, exercise_id, user_id, "delete")

    exercise.deleted_at = func.now()
    for image_hash in exercise.image_urls:
        image_service.discard_image(db, image_hash)
    db.flush()


def update_exercise_like(db: Session, exercise_id: int, payload: UpdateExerciseLikeRequest, user_id: int) -> None:
    if crud.get_usable_exercise_by_id(db, exercise_id, user_id) is None:
        raise ExerciseNotFoundError(f"Exercise with ID {exercise_id} not found.", ErrorReason.EXERCISE_NOT_FOUND)
    crud.set_exercise_like(db, exercise_id, user_id, payload.like)


def delete_exercise_like(db: Session, exercise_id: int, user_id: int) -> None:
    crud.delete_exercise_like(db, exercise_id, user_id)


def update_exercise_note(db: Session, exercise_id: int, payload: UpdateExerciseNoteRequest, user_id: int) -> None:
    """An empty note deletes it, also of an exercise the user can't use anymore."""
    if not payload.note:
        crud.delete_exercise_note(db, exercise_id, user_id)
        return
    if crud.get_usable_exercise_by_id(db, exercise_id, user_id) is None:
        raise ExerciseNotFoundError(f"Exercise with ID {exercise_id} not found.", ErrorReason.EXERCISE_NOT_FOUND)
    crud.set_exercise_note(db, exercise_id, user_id, payload.note)


def delete_exercise_note(db: Session, exercise_id: int, user_id: int) -> None:
    crud.delete_exercise_note(db, exercise_id, user_id)


# The reference data is sent in the data language of the user where it's translated, in English otherwise (English has
# no translations, so its names are empty). The English name is always sent too, the apps recognize e.g. the barbell by it.

def get_all_equipment(db: Session, data_language: str = DEFAULT_LANGUAGE) -> list[EquipmentResponse]:
    names = crud.get_equipment_names(db, catalog_language(data_language))
    return [
        EquipmentResponse(id=equipment.id, name=names.get(equipment.id, equipment.name), english_name=equipment.name)
        for equipment in crud.get_all_equipment(db)
    ]


def get_all_muscle_groups(db: Session, data_language: str = DEFAULT_LANGUAGE) -> list[MuscleGroupResponse]:
    names = crud.get_muscle_group_names(db, catalog_language(data_language))
    return [
        MuscleGroupResponse(id=muscle_group.id, name=names.get(muscle_group.id, muscle_group.name), english_name=muscle_group.name)
        for muscle_group in crud.get_all_muscle_groups(db)
    ]


def get_all_muscles(db: Session, data_language: str = DEFAULT_LANGUAGE) -> list[MuscleResponse]:
    names = crud.get_muscle_names(db, catalog_language(data_language))
    return [
        MuscleResponse(id=muscle.id, name=names.get(muscle.id, muscle.name), english_name=muscle.name, image_url=muscle.image_url)
        for muscle in crud.get_all_muscles(db)
    ]


def get_public_library(db: Session, language: str = DEFAULT_LANGUAGE) -> PublicExerciseLibraryResponse:
    """
    The verified exercises and the reference data for the public exercise library of the website, without login, in the
    language (English where it isn't translated), the exercises sorted by their name in it.
    """
    language = catalog_language(language)
    exercises = crud.get_public_exercises(db)
    translations = _get_translations(db, exercises, language)
    muscle_names = crud.get_muscle_names(db, language)
    public_exercises = []
    for exercise in exercises:
        translated = _map_exercise(exercise, user_id=0, translation=translations.get(exercise.id))
        public_exercises.append(PublicExerciseResponse(
            id=exercise.id,
            name=translated.name,
            description=translated.description,
            aliases=translated.aliases,
            image_urls=exercise.image_urls,
            muscle_group_id=exercise.muscle_group_id,
            equipment_id=exercise.equipment_id,
            reps=exercise.reps,
            weights=exercise.weights,
            time=exercise.time,
            intensity=exercise.intensity,
            distance=exercise.distance,
            primary_muscle_ids=[em.muscle_id for em in exercise.exercise_muscles if em.is_primary],
            secondary_muscle_ids=[em.muscle_id for em in exercise.exercise_muscles if not em.is_primary]
        ))
    if translations:
        public_exercises.sort(key=lambda exercise: exercise.name.casefold())
    return PublicExerciseLibraryResponse(
        exercises=public_exercises,
        equipment=get_all_equipment(db, language),
        muscle_groups=get_all_muscle_groups(db, language),
        muscles=[
            PublicMuscleResponse(id=muscle.id, name=muscle_names.get(muscle.id, muscle.name), english_name=muscle.name)
            for muscle in crud.get_all_muscles(db)
        ],
        language=language,
    )


def get_public_image_path(db: Session, image_hash: str):
    """
    The file of an image of a verified exercise. Every other image (of custom exercises, chats, profiles) is reported
    as not found, so that it can't be probed without login.
    """
    if not crud.is_public_exercise_image(db, image_hash):
        raise ImageNotFoundError("Image not found.", ErrorReason.IMAGE_NOT_FOUND)
    return image_service.get_image_path(image_hash)
