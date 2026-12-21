import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.orm import Session

import app.db.queries.chat as chat_crud
import app.db.queries.push as crud
import app.db.queries.users as user_crud
from app.core.config import settings
from app.db.models import Chat, PushOutbox, PushSubscription, User
from app.db.models import Session as UserSession
from app.i18n import DEFAULT_LANGUAGE, resolve_language, translate, translate_plural
from app.schemas.push import ApnsSubscriptionRequest, PushSubscriptionRequest
from app.services.push_clients import EXPIRATION_SECONDS, ApnsClient, Outcome, WebPushClient

logger = logging.getLogger(__name__)


def register_subscription(db: Session, user: User, session: UserSession, payload: PushSubscriptionRequest) -> None:
    """
    Registers the device (APNs token) or browser (Web Push subscription) of the session for the push notifications of
    the user. The apps register on every start, which updates last_seen_at. A session is one device, so its other
    subscriptions are removed (e.g. an outdated token). A token or endpoint registered by another user before (a shared
    device) moves to this user, without the notifications still waiting for the other user. The time zone of the device
    becomes the user's, for the user's "today" (see announce_workouts).
    """
    if payload.timezone is not None:
        user_crud.set_timezone(db, user.id, payload.timezone)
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

NotificationKind = Literal[
    "message", "friend_request", "friend_accepted", "group_added", "friend_workout", "workout_reminder"
]

# The preference (a column of NotificationPreferences) that turns a kind of notification off
PREFERENCE_OF_KIND: dict[NotificationKind, str] = {
    "message": "messages",
    "group_added": "messages",
    "friend_request": "friend_requests",
    "friend_accepted": "friend_requests",
    "friend_workout": "friend_workouts",
    "workout_reminder": "workout_reminders",
}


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


# The title and body of a notification in a language (a code of app.i18n.LANGUAGES)
Texts = Callable[[str], tuple[str, str]]


def _queue(db: Session, user_ids: list[int], kind: NotificationKind, texts: Texts, **data: Any) -> None:
    """
    Queues a notification for every device of the users, sent by the push worker once the transaction is committed.
    The payload is the same for APNs and Web Push, the sender turns it into theirs: kind, title and body to show (in the
    language of the user, built by texts), badge (the user's unread messages), thread (notifications of the same thread
    are grouped and a newer one replaces an older one on the web) and data for the app to open the right screen
    (chat_id, user_id, workout_id). Not for the users who turned the kind off (PREFERENCE_OF_KIND).
    """
    platforms = _enabled_platforms()
    if not platforms or not user_ids:
        return
    turned_off = user_crud.get_user_ids_with_preference_off(db, user_ids, PREFERENCE_OF_KIND[kind])
    user_ids = [user_id for user_id in user_ids if user_id not in turned_off]
    if not user_ids:
        return

    badges = crud.get_unread_counts(db, user_ids)
    languages = user_crud.get_languages(db, user_ids)
    texts_by_language: dict[str, tuple[str, str]] = {}
    if "chat_id" in data:
        thread = f"chat-{data['chat_id']}"
    elif "workout_id" in data:
        thread = f"workout-{data['workout_id']}"
    else:
        thread = "friends"
    queued = 0
    for user_id in user_ids:
        language = resolve_language(languages.get(user_id, DEFAULT_LANGUAGE))
        if language not in texts_by_language:
            texts_by_language[language] = texts(language)
        title, body = texts_by_language[language]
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

    def texts(language: str) -> tuple[str, str]:
        if not chat.group_chat:
            return sender.user_name, preview
        title = chat.name or translate("push.group", language)
        return title, translate("push.message.group_body", language, username=sender.user_name, preview=preview)

    _queue(db, recipient_ids, "message", texts, chat_id=chat.id, message_id=message_id, user_id=sender.id)


# A sender's friend requests notify the same receiver at most once in this time: cancelling and sending again (or a
# declined request sent again) would otherwise notify every time
FRIEND_REQUEST_NOTICE_INTERVAL = timedelta(hours=1)


def notify_friend_request(db: Session, sender: User, receiver_id: int) -> None:
    """Tells the receiver about the friend request, unless a request of the sender did within the last hour."""
    if not _enabled_platforms() or not crud.claim_friend_request_notice(
        db, sender.id, receiver_id, FRIEND_REQUEST_NOTICE_INTERVAL
    ):
        return
    _queue(db, [receiver_id], "friend_request", lambda language: (
        translate("push.friend_request.title", language),
        translate("push.friend_request.body", language, username=sender.user_name),
    ), user_id=sender.id)


def notify_friend_request_accepted(db: Session, accepter: User, sender_id: int) -> None:
    """Tells the sender of a friend request that it was accepted."""
    _queue(db, [sender_id], "friend_accepted", lambda language: (
        translate("push.friend_accepted.title", language),
        translate("push.friend_accepted.body", language, username=accepter.user_name),
    ), user_id=accepter.id)


def notify_added_to_group(db: Session, adder: User, chat: Chat, member_ids: list[int]) -> None:
    """Tells the users that the adder added them to the group chat."""
    _queue(db, member_ids, "group_added", lambda language: (
        chat.name or translate("push.group", language),
        translate("push.group_added.body", language, username=adder.user_name),
    ), chat_id=chat.id, user_id=adder.id)


# A workout tells the friends once it is in progress this long, so one that is started and cancelled right away doesn't
FRIEND_WORKOUT_DELAY = timedelta(minutes=5)
# Workouts that started longer ago aren't announced anymore: one that is continued later, or synced only hours later
FRIEND_WORKOUT_MAX_AGE = timedelta(hours=3)
# A recipient gets at most this many of the notifications a day (in the recipient's time zone), one per friend
MAX_FRIEND_WORKOUT_NOTICES_PER_DAY = 3
# The time zone of the users whose apps didn't send one yet, like the default of user.timezone
DEFAULT_TIMEZONE = "Europe/Zurich"


def local_day(now: datetime, timezone: str) -> tuple[date, datetime]:
    """The day in the time zone at the time now, and when it started. An unknown time zone counts as DEFAULT_TIMEZONE."""
    try:
        zone = ZoneInfo(timezone)
    except (ZoneInfoNotFoundError, ValueError):
        zone = ZoneInfo(DEFAULT_TIMEZONE)
    local = now.astimezone(zone)
    return local.date(), local.replace(hour=0, minute=0, second=0, microsecond=0)


def announce_workouts(db: Session, limit: int = 50) -> int:
    """
    Tells the friends of users who are working out (the push worker calls it): every workout that is in progress for
    FRIEND_WORKOUT_DELAY is announced once, unless it was finished or deleted before. Returns how many workouts were
    taken, so the worker knows whether more may be waiting, 0 while another worker announces.
    """
    if not crud.lock_announcements(db):
        return 0
    workouts = crud.claim_unannounced_workouts(db, FRIEND_WORKOUT_DELAY, limit)
    now = datetime.now(UTC)
    for _workout_id, user_id, started_at in workouts:
        if started_at >= now - FRIEND_WORKOUT_MAX_AGE:
            notify_friend_workout(db, user_id, now)
    db.flush()
    return len(workouts)


def notify_friend_workout(db: Session, user_id: int, now: datetime) -> None:
    """
    Tells the user's friends that the user is working out, if the user shares it (share_workouts): those who want to
    know (friend_workouts), have a device, haven't started a workout today themselves (in their time zone, also one in
    progress) and haven't been told of this friend today nor of MAX_FRIEND_WORKOUT_NOTICES_PER_DAY friends. Not those who
    block the user or are blocked by them.
    """
    platforms = _enabled_platforms()
    user = user_crud.get_user_by_id(db, user_id)
    if not platforms or user is None:
        return
    privacy = user_crud.get_privacy_preferences(db, user.id)
    if privacy is not None and not privacy.share_workouts:
        return

    friends = user_crud.get_friends_list(db, user.id)
    friend_ids = [friend.id for friend in friends]
    excluded = user_crud.get_block_partner_ids(db, user.id, friend_ids)
    excluded |= user_crud.get_user_ids_with_preference_off(db, friend_ids, "friend_workouts")
    reachable = crud.get_user_ids_with_subscriptions(db, friend_ids, platforms)
    candidates = [friend for friend in friends if friend.id in reachable and friend.id not in excluded]

    days = {friend.id: local_day(now, friend.timezone) for friend in candidates}
    trained_today = crud.get_user_ids_with_workout_since(db, {i: start for i, (_, start) in days.items()})
    recipient_ids = [
        friend.id for friend in sorted(candidates, key=lambda friend: friend.id)
        if friend.id not in trained_today
        and crud.claim_friend_workout_notice(
            db, friend.id, days[friend.id][0], user.id, MAX_FRIEND_WORKOUT_NOTICES_PER_DAY
        )
    ]
    _queue(db, recipient_ids, "friend_workout", lambda language: (
        translate("push.friend_workout.title", language, username=user.user_name),
        translate("push.friend_workout.body", language),
    ), user_id=user.id)


# A workout in progress without a change for this long reminds the user to end it, once until the next change
WORKOUT_REMINDER_DELAY = timedelta(minutes=20)
# Workouts inactive for longer aren't reminded of anymore: e.g. one whose last change was synced only hours later
WORKOUT_REMINDER_MAX_AGE = timedelta(hours=6)


def remind_inactive_workouts(db: Session, limit: int = 50) -> int:
    """
    Reminds the users of workouts in progress without a change for WORKOUT_REMINDER_DELAY to end them (the push worker
    calls it), once until the next change, unless they turned it off (workout_reminders). Tapping it opens the workout
    (workout_id). Returns how many workouts were
    taken, so the worker knows whether more may be waiting.
    """
    workouts = crud.claim_inactive_workouts(db, WORKOUT_REMINDER_DELAY, limit)
    now = datetime.now(UTC)
    for workout_id, user_id, name, last_activity in workouts:
        if last_activity >= now - WORKOUT_REMINDER_MAX_AGE:
            notify_inactive_workout(db, user_id, workout_id, name, now - last_activity)
    db.flush()
    return len(workouts)


def notify_inactive_workout(db: Session, user_id: int, workout_id: int, name: str, inactive: timedelta) -> None:
    minutes = int(inactive.total_seconds() // 60)
    _queue(db, [user_id], "workout_reminder", lambda language: (
        translate("push.workout_reminder.title", language),
        translate_plural("push.workout_reminder.body", minutes, language, name=name),
    ), workout_id=workout_id)


# Delivery (the push worker): a notification that failed for a temporary reason is tried again after RETRY_DELAY,
# doubled for every attempt up to MAX_RETRY_DELAY (30 s, 1 min, 2 min, ... 1 h), MAX_ATTEMPTS times at most (about 3
# hours in all), and never after APNs and the push services would have stopped keeping it (EXPIRATION_SECONDS).
MAX_ATTEMPTS = 10
RETRY_DELAY = timedelta(seconds=30)
MAX_RETRY_DELAY = timedelta(hours=1)
MAX_AGE = timedelta(seconds=EXPIRATION_SECONDS)
# How long a claimed notification stays with the worker that sends it, see crud.claim_due
CLAIM_LEASE = timedelta(minutes=5)


@dataclass
class Senders:
    """The senders of the platforms whose private key is set, None for the others."""
    apns: ApnsClient | None
    web: WebPushClient | None

    @classmethod
    def from_settings(cls) -> "Senders":
        return cls(
            apns=ApnsClient() if settings.APNS_PRIVATE_KEY else None,
            web=WebPushClient() if settings.VAPID_PRIVATE_KEY else None,
        )


def retry_delay(attempts: int) -> timedelta:
    """The wait after the given number of failed attempts."""
    return min(RETRY_DELAY * 2 ** (attempts - 1), MAX_RETRY_DELAY)


def send(senders: Senders, subscription: PushSubscription, payload: dict[str, Any]) -> Outcome:
    if subscription.platform == "apns" and senders.apns is not None:
        assert subscription.apns_token is not None and subscription.apns_sandbox is not None  # Checked by the table
        return senders.apns.send(subscription.apns_token, subscription.apns_sandbox, payload)
    if subscription.platform == "web" and senders.web is not None:
        assert subscription.web_endpoint and subscription.web_p256dh and subscription.web_auth  # Checked by the table
        return senders.web.send(subscription.web_endpoint, subscription.web_p256dh, subscription.web_auth, payload)
    # Queued while its key was set, which it isn't anymore
    return Outcome.FAILED


def is_too_old(notification: PushOutbox) -> bool:
    """Whether APNs and the push services wouldn't keep it anymore, so it is dropped instead of sent or retried."""
    return notification.created_at < datetime.now(UTC) - MAX_AGE


def record_outcome(db: Session, notification: PushOutbox, outcome: Outcome) -> None:
    """
    Delivered or refused for good: the notification is done. Gone: the token or subscription is removed with its other
    pending notifications. A temporary error: tried again later, unless it ran out of attempts or is too old.
    """
    if outcome is Outcome.GONE:
        crud.delete_subscription(db, notification.subscription_id)
    elif outcome is Outcome.RETRY:
        if notification.attempts >= MAX_ATTEMPTS or is_too_old(notification):
            logger.warning("Gave up a push notification after %d attempts", notification.attempts)
            crud.delete_outbox_row(db, notification.id)
        else:
            crud.reschedule(db, notification.id, retry_delay(notification.attempts))
    else:
        crud.delete_outbox_row(db, notification.id)
    db.flush()


def deliver_due(db: Session, senders: Senders, limit: int = 50, stop: Callable[[], bool] | None = None) -> int:
    """
    Sends up to limit notifications that are due and records what came of each. Commits the claim before sending, so the
    rows aren't locked while the requests run (a logout deletes the subscription meanwhile), and every outcome on its
    own. Once stop() is true no more are sent, the rest are due again when their lease is over. Returns how many were
    taken, so the worker knows whether more may be waiting.
    """
    claimed = crud.claim_due(db, limit, CLAIM_LEASE)
    # Detached, so the commits don't expire them: a row deleted meanwhile couldn't be loaded again
    for notification, subscription in claimed:
        db.expunge(notification)
        if subscription in db:
            db.expunge(subscription)
    db.commit()
    for notification, subscription in claimed:
        if stop is not None and stop():
            break
        # E.g. queued while the worker wasn't running: a day late it would only confuse
        outcome = Outcome.FAILED if is_too_old(notification) else send(senders, subscription, notification.payload)
        record_outcome(db, notification, outcome)
        db.commit()
    return len(claimed)
