from typing import Any, cast

from sqlalchemy import CursorResult, delete, func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.models import PushSubscription


def upsert_apns_subscription(db: Session, user_id: int, session_id: int, token: str, sandbox: bool) -> int:
    """
    Creates the subscription of an APNs device token, or moves the existing one to the session. Returns its ID.
    """
    values = {"user_id": user_id, "session_id": session_id, "apns_sandbox": sandbox, "last_seen_at": func.now()}
    return db.execute(
        insert(PushSubscription)
        .values(platform="apns", apns_token=token, **values)
        .on_conflict_do_update(index_elements=[PushSubscription.apns_token], set_=values)
        .returning(PushSubscription.id)
    ).scalar_one()


def upsert_web_subscription(db: Session, user_id: int, session_id: int, endpoint: str, p256dh: str, auth: str) -> int:
    """
    Creates the subscription of a Web Push endpoint, or moves the existing one to the session with the new keys. Returns
    its ID.
    """
    values = {
        "user_id": user_id, "session_id": session_id, "web_p256dh": p256dh, "web_auth": auth, "last_seen_at": func.now()
    }
    return db.execute(
        insert(PushSubscription)
        .values(platform="web", web_endpoint=endpoint, **values)
        .on_conflict_do_update(index_elements=[PushSubscription.web_endpoint], set_=values)
        .returning(PushSubscription.id)
    ).scalar_one()


def delete_subscription_of_other_user(db: Session, user_id: int, apns_token: str | None, web_endpoint: str | None) -> None:
    """
    Deletes the subscription of the token or endpoint if it belongs to another user, with its pending notifications.
    """
    condition: Any = (
        PushSubscription.apns_token == apns_token if apns_token is not None
        else PushSubscription.web_endpoint == web_endpoint
    )
    db.execute(delete(PushSubscription).where(condition, PushSubscription.user_id != user_id))


def delete_subscriptions_of_session(db: Session, session_id: int, keep_id: int | None = None) -> int:
    """Deletes the subscriptions of a session, except keep_id. Returns how many were deleted."""
    statement = delete(PushSubscription).where(PushSubscription.session_id == session_id)
    if keep_id is not None:
        statement = statement.where(PushSubscription.id != keep_id)
    return cast(CursorResult, db.execute(statement)).rowcount
