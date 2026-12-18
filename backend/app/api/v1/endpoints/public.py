from fastapi import APIRouter, Path, Query, Request, status
from sqlalchemy.orm import Session

from app.core.deps import DbSession
from app.core.rate_limit import limiter
from app.i18n import DEFAULT_LANGUAGE
from app.schemas import PublicExerciseLibraryResponse, PublicImageResponse
from app.services import exercise_service

# Without login: the public exercise library of the website (gym2.app/exercises)
router = APIRouter()


@router.get("/exercises", status_code=status.HTTP_200_OK, response_model=PublicExerciseLibraryResponse)
@limiter.limit("60/minute")
def get_public_exercises(
    request: Request,
    language: str = Query(
        DEFAULT_LANGUAGE,
        pattern=r"^[a-z]{2}$",
        description="ISO 639-1 code of the language of the names and descriptions, English where it isn't translated.",
    ),
    db: Session = DbSession
):
    """
    All non-deleted verified exercises with the equipment, muscle groups and muscles in the language. Custom exercises
    of users are never included.
    """
    return exercise_service.get_public_library(db, language)


@router.get("/images/{image_hash}", status_code=status.HTTP_200_OK, response_class=PublicImageResponse)
@limiter.limit("600/minute")
def get_public_image(
    request: Request,
    image_hash: str = Path(..., pattern=r"^[0-9a-f]{64}$", description="A hash of the image_urls of a verified exercise."),
    db: Session = DbSession
):
    """
    Returns an image of a non-deleted verified exercise as JPEG. Every other image is 404.
    """
    return PublicImageResponse(exercise_service.get_public_image_path(db, image_hash))
