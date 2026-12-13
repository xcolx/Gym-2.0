from sqlalchemy.orm import Session

import app.db.queries.push as crud
from app.db.models import Session as UserSession
from app.db.models import User
from app.schemas.push import ApnsSubscriptionRequest, PushSubscriptionRequest


def register_subscription(db: Session, user: User, session: UserSession, payload: PushSubscriptionRequest) -> None:
    """
    Registers the device (APNs token) or browser (Web Push subscription) of the session for the push notifications of
    the user. The apps register on every start, which updates last_seen_at. A session is one device, so its other
    subscriptions are removed (e.g. an outdated token). A token or endpoint registered by another user before (a shared
    device) moves to this user, without the notifications still waiting for the other user.
    """
    if isinstance(payload, ApnsSubscriptionRequest):
        crud.delete_subscription_of_other_user(db, user.id, apns_token=payload.token, web_endpoint=None)
        subscription_id = crud.upsert_apns_subscription(db, user.id, session.id, payload.token, payload.sandbox)
    else:
        crud.delete_subscription_of_other_user(db, user.id, apns_token=None, web_endpoint=payload.endpoint)
        subscription_id = crud.upsert_web_subscription(
            db, user.id, session.id, payload.endpoint, payload.keys.p256dh, payload.keys.auth
        )
    crud.delete_subscriptions_of_session(db, session.id, keep_id=subscription_id)
    db.flush()


def remove_subscriptions(db: Session, session: UserSession) -> None:
    """Stops the push notifications to the device of the session. Logging out does the same."""
    crud.delete_subscriptions_of_session(db, session.id)
    db.flush()
