from typing import Any
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.db.models import PlateSet


def get_visible_plate_sets(db: Session, user_id: int) -> list[PlateSet]:
    """The public sets and the sets of the user: the public ones first, then oldest first."""
    return (
        db.query(PlateSet)
        .filter(or_(PlateSet.public.is_(True), PlateSet.user_id == user_id))
        .order_by(PlateSet.public.desc(), PlateSet.id)
        .all()
    )


def get_plate_set_by_id(db: Session, plate_set_id: int, for_update: bool = False) -> PlateSet | None:
    query = db.query(PlateSet).filter(PlateSet.id == plate_set_id)
    if for_update:
        query = query.with_for_update()
    return query.first()


def get_plate_set_by_client_uuid(db: Session, user_id: int, client_uuid: UUID) -> PlateSet | None:
    return db.query(PlateSet).filter(PlateSet.user_id == user_id, PlateSet.client_uuid == client_uuid).first()


def count_plate_sets_of_user(db: Session, user_id: int) -> int:
    return db.query(func.count(PlateSet.id)).filter(PlateSet.user_id == user_id).scalar() or 0


def get_plate_sets_of_user(db: Session, user_id: int) -> list[PlateSet]:
    return db.query(PlateSet).filter(PlateSet.user_id == user_id).order_by(PlateSet.id).all()


def create_plate_set(
    db: Session,
    user_id: int,
    name: str,
    deadweight: float,
    plates: list[dict[str, Any]],
    client_uuid: UUID | None = None
) -> PlateSet:
    plate_set = PlateSet(
        user_id=user_id,
        client_uuid=client_uuid,
        name=name,
        deadweight=deadweight,
        plates=plates,
        public=False,
        created_at=func.now()
    )
    db.add(plate_set)
    return plate_set
