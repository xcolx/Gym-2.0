from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.deps import DbSession, get_current_user
from app.core.rate_limit import limiter
from app.schemas import CreatePlateSetRequest, PlateSetListResponse, PlateSetRequest, PlateSetResponse
from app.services import plate_set_service

router = APIRouter()


@router.get("", status_code=status.HTTP_200_OK, response_model=PlateSetListResponse)
@limiter.limit("60/minute")
def get_all(
    request: Request,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    The plate sets of the plate calculator: the public sets first, then the sets of the current user. The complete
    list every time, there is no delta.
    """
    return plate_set_service.get_plate_sets(db, user.id)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=PlateSetResponse)
@limiter.limit("30/minute")
def create_plate_set(
    request: Request,
    payload: CreatePlateSetRequest,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    Creates a plate set of the current user (never public). A user can have at most 20 (400 above).
    """
    return plate_set_service.create_plate_set(db, user.id, payload)


@router.put("/{plate_set_id}", status_code=status.HTTP_200_OK, response_model=PlateSetResponse)
@limiter.limit("100/minute")
def update_plate_set(
    request: Request,
    plate_set_id: int,
    payload: PlateSetRequest,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    Replaces the name, deadweight and plates of a set of the current user. Public sets can't be changed (404).
    """
    return plate_set_service.update_plate_set(db, user.id, plate_set_id, payload)


@router.delete("/{plate_set_id}", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("30/minute")
def delete_plate_set(
    request: Request,
    plate_set_id: int,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    Deletes a set of the current user. If it was the user's plate set, the user gets the default (plate_set_id null).
    """
    plate_set_service.delete_plate_set(db, user.id, plate_set_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
