from typing import Any, Literal

from sqlalchemy.orm import Session

import app.db.queries.chat as chat_crud
import app.db.queries.push as crud
import app.db.queries.users as user_crud
from app.core.config import settings
from app.db.models import Chat, User
from app.db.models import Session as UserSession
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


# The text of a notification is cut to this many characters. A payload may have at most 4 KB (APNs) or about 3.9 KB
# (Web Push, after the encryption), and the systems only show a few lines anyway.
MAX_BODY_LENGTH = 200

NotificationKind = Literal["message", "friend_request", "friend_accepted", "group_added"]


def _enabled_platforms() -> list[str]:
    """The platforms whose key is set. Without a key nothing is queued for its devices, e.g. in development."""
    platforms = []
    if settings.APNS_PRIVATE_KEY:
        platforms.append("apns")
    if settings.VAPID_PRIVATE_KEY:
        platforms.append("web")
    return platforms


def _shorten(text: str) -> str:
    return text if len(text) <= MAX_BODY_LENGTH else text[:MAX_BODY_LENGTH - 1].rstrip() + "…"


def _queue(db: Session, user_ids: list[int], kind: NotificationKind, title: str, body: str, **data: Any) -> None:
    """
    Queues a notification for every device of the users, sent by the push worker once the transaction is committed.
    The payload is the same for APNs and Web Push, the sender turns it into theirs: kind, title and body to show, badge
    (the user's unread messages), thread (notifications of the same thread are grouped and a newer one replaces an older
    one on the web) and data for the app to open the right screen (chat_id, user_id).
    """
    platforms = _enabled_platforms()
    if not platforms or not user_ids:
        return

    badges = crud.get_unread_counts(db, user_ids)
    thread = f"chat-{data['chat_id']}" if "chat_id" in data else "friends"
    queued = 0
    for user_id in user_ids:
        payload = {"kind": kind, "title": title, "body": _shorten(body), "badge": badges[user_id], "thread": thread, **data}
        queued += crud.enqueue(db, user_id, payload, platforms)
    if queued:
        crud.wake_worker(db)


def notify_new_message(db: Session, sender: User, chat: Chat, message_id: int, preview: str) -> None:
    """
    Tells the other members of the chat about a new message: not those who muted the chat, and in a group chat not those
    who blocked the sender or were blocked by them (a direct chat only takes messages without a block).
    """
    memberships = chat_crud.get_memberships_for_chats(db, [chat.id])
    recipient_ids = [m.user_id for m in memberships if m.user_id != sender.id and not m.muted]
    blocked_ids = user_crud.get_block_partner_ids(db, sender.id, recipient_ids)
    recipient_ids = [user_id for user_id in recipient_ids if user_id not in blocked_ids]

    if chat.group_chat:
        title, body = chat.name or "Group", f"{sender.user_name}: {preview}"
    else:
        title, body = sender.user_name, preview
    _queue(db, recipient_ids, "message", title, body, chat_id=chat.id, message_id=message_id, user_id=sender.id)


def notify_friend_request(db: Session, sender: User, receiver_id: int) -> None:
    _queue(db, [receiver_id], "friend_request", "Friend request", f"{sender.user_name} wants to be your friend.",
           user_id=sender.id)


def notify_friend_request_accepted(db: Session, accepter: User, sender_id: int) -> None:
    """Tells the sender of a friend request that it was accepted."""
    _queue(db, [sender_id], "friend_accepted", "New friend", f"{accepter.user_name} accepted your friend request.",
           user_id=accepter.id)


def notify_added_to_group(db: Session, adder: User, chat: Chat, member_ids: list[int]) -> None:
    """Tells the users that the adder added them to the group chat."""
    _queue(db, member_ids, "group_added", chat.name or "Group", f"{adder.user_name} added you to the group.",
           chat_id=chat.id, user_id=adder.id)
