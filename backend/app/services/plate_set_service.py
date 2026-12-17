from sqlalchemy import func
from sqlalchemy.orm import Session

import app.db.queries.plate_sets as crud
from app.core.errors import ErrorReason, InvalidUserActionError, PlateSetNotFoundError
from app.db.models import PlateSet
from app.db.queries.workouts import lock_user
from app.schemas import (
    CreatePlateSetRequest,
    PlateRequest,
    PlateResponse,
    PlateSetListResponse,
    PlateSetRequest,
    PlateSetResponse,
)
from app.schemas.plate_sets import DEFAULT_PLATE_COUNT, MAX_PLATE_SETS


def _map_plate_set(plate_set: PlateSet) -> PlateSetResponse:
    plates = sorted(plate_set.plates, key=lambda plate: float(plate["weight"]), reverse=True)
    return PlateSetResponse(
        id=plate_set.id,
        client_uuid=plate_set.client_uuid,
        name=plate_set.name,
        deadweight=float(plate_set.deadweight),
        plates=[
            PlateResponse(
                color=plate["color"],
                weight=float(plate["weight"]),
                count=int(plate.get("count", DEFAULT_PLATE_COUNT)),
            )
            for plate in plates
        ],
        public=plate_set.public
    )


def stored_plates(plates: list[PlateRequest]) -> list[dict]:
    """The plates as they are stored, heaviest first. Also used by the admin."""
    return [
        {"color": plate.color, "weight": plate.weight, "count": plate.count}
        for plate in sorted(plates, key=lambda p: p.weight, reverse=True)
    ]


def get_selected_plate_set_id(db: Session, user_id: int) -> int | None:
    """The plate set the user selected, None for the default (the first public set)"""
    return crud.get_selected_plate_set_id(db, user_id)


def select_plate_set(db: Session, user_id: int, plate_set_id: int | None) -> None:
    """Selects a set the user can use (check with `get_usable_plate_set`), None for the default"""
    crud.select_plate_set(db, user_id, plate_set_id)


def get_usable_plate_set(db: Session, user_id: int, plate_set_id: int) -> PlateSet:
    """
    A public set or one of the user. The sets of other users are reported as not found, so that existing IDs cannot be
    probed.
    """
    plate_set = crud.get_plate_set_by_id(db, plate_set_id)
    if not plate_set or not (plate_set.public or plate_set.user_id == user_id):
        raise PlateSetNotFoundError(f"Plate set with ID {plate_set_id} not found.", ErrorReason.PLATE_SET_NOT_FOUND)
    return plate_set


def _get_owned_plate_set(db: Session, user_id: int, plate_set_id: int) -> PlateSet:
    """Public sets can't be changed: like the sets of other users, they're not found for changes."""
    plate_set = crud.get_plate_set_by_id(db, plate_set_id, for_update=True)
    if not plate_set or plate_set.public or plate_set.user_id != user_id:
        raise PlateSetNotFoundError(f"Plate set with ID {plate_set_id} not found.", ErrorReason.PLATE_SET_NOT_FOUND)
    return plate_set


def get_plate_sets(db: Session, user_id: int) -> PlateSetListResponse:
    return PlateSetListResponse(plate_sets=[_map_plate_set(plate_set) for plate_set in crud.get_visible_plate_sets(db, user_id)])


def create_plate_set(db: Session, user_id: int, payload: CreatePlateSetRequest) -> PlateSetResponse:
    """
    If the user already created a set with the same client UUID, that set is returned instead.
    """
    # Locked, so that a concurrent retry of the same request waits and then finds the created set, and two creates
    # don't both pass the limit
    lock_user(db, user_id)
    if payload.client_uuid is not None:
        existing = crud.get_plate_set_by_client_uuid(db, user_id, payload.client_uuid)
        if existing:
            return _map_plate_set(existing)

    if crud.count_plate_sets_of_user(db, user_id) >= MAX_PLATE_SETS:
        raise InvalidUserActionError(f"You can have at most {MAX_PLATE_SETS} plate sets. Delete one to add another.", ErrorReason.TOO_MANY_PLATE_SETS, max=MAX_PLATE_SETS)

    plate_set = crud.create_plate_set(
        db,
        user_id=user_id,
        name=payload.name,
        deadweight=payload.deadweight,
        plates=stored_plates(payload.plates),
        client_uuid=payload.client_uuid
    )
    db.flush()
    db.refresh(plate_set)
    return _map_plate_set(plate_set)


def update_plate_set(db: Session, user_id: int, plate_set_id: int, payload: PlateSetRequest) -> PlateSetResponse:
    plate_set = _get_owned_plate_set(db, user_id, plate_set_id)

    plate_set.name = payload.name
    plate_set.deadweight = payload.deadweight
    plate_set.plates = stored_plates(payload.plates)
    plate_set.updated_at = func.now()
    db.flush()
    db.refresh(plate_set)
    return _map_plate_set(plate_set)


def delete_plate_set(db: Session, user_id: int, plate_set_id: int) -> None:
    """
    Deleted for good, the user then uses the default set again if it was selected (ON DELETE SET NULL).
    """
    plate_set = _get_owned_plate_set(db, user_id, plate_set_id)
    db.delete(plate_set)
    db.flush()
