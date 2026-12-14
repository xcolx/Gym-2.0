from datetime import date, datetime, timedelta
from typing import Any, cast

from sqlalchemy import CursorResult, and_, delete, func, literal, or_, select, text, update
from sqlalchemy.dialects.postgresql import JSONB, insert
from sqlalchemy.orm import Session

from app.db.models import (
    Chat,
    ChatUser,
    Message,
    PushFriendRequestNotice,
    PushFriendWorkoutNotice,
    PushOutbox,
    PushSubscription,
    Workout,
)
from app.db.models import Session as UserSession
from app.db.queries.session import is_session_expired

# The channel the push worker listens on for new rows of push_outbox
OUTBOX_CHANNEL = "push_outbox"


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


def enqueue(db: Session, user_id: int, payload: dict[str, Any], platforms: list[str]) -> int:
    """
    Queues the notification for every subscription of the user on the platforms, not for those of expired sessions (a
    device that is logged out by now, whose session the nightly prune hasn't removed yet). Returns how many were queued.
    """
    statement = insert(PushOutbox).from_select(
        ["subscription_id", "payload"],
        select(PushSubscription.id, literal(payload, JSONB))
        .join(UserSession, UserSession.id == PushSubscription.session_id)
        .where(PushSubscription.user_id == user_id, PushSubscription.platform.in_(platforms), ~is_session_expired())
    )
    return cast(CursorResult, db.execute(statement)).rowcount


def claim_friend_request_notice(db: Session, sender_id: int, receiver_id: int, interval: timedelta) -> bool:
    """
    Whether a friend request of the sender may notify the receiver: not if one did within the interval. If it may, the
    time is recorded, in one statement, so two requests at once don't both notify.
    """
    statement = (
        insert(PushFriendRequestNotice)
        .values(sender_id=sender_id, receiver_id=receiver_id, notified_at=func.now())
        .on_conflict_do_update(
            index_elements=[PushFriendRequestNotice.sender_id, PushFriendRequestNotice.receiver_id],
            set_={"notified_at": func.now()},
            where=PushFriendRequestNotice.notified_at <= func.now() - interval,
        )
        .returning(PushFriendRequestNotice.sender_id)
    )
    return db.execute(statement).first() is not None


def wake_worker(db: Session) -> None:
    """
    Tells the push worker that there are new notifications. Postgres delivers it once the transaction is committed, and
    only once per transaction.
    """
    db.execute(text(f"NOTIFY {OUTBOX_CHANNEL}"))


def get_unread_counts(db: Session, user_ids: list[int]) -> dict[int, int]:
    """
    The number of messages of others each user hasn't read yet, over all of their chats: the badge of the app icon,
    counted like the apps count the unread messages of a chat.
    """
    rows = db.execute(
        select(ChatUser.user_id, func.count(Message.id))
        .join(Chat, Chat.id == ChatUser.chat_id)
        .join(Message, Message.chat_id == ChatUser.chat_id)
        .where(
            ChatUser.user_id.in_(user_ids),
            Chat.deleted_at.is_(None),
            Message.id > ChatUser.last_read_message_id,
            Message.deleted_at.is_(None),
            Message.sender_id.is_distinct_from(ChatUser.user_id),
        )
        .group_by(ChatUser.user_id)
    ).all()
    counts = {user_id: 0 for user_id in user_ids}
    counts.update({user_id: count for user_id, count in rows})
    return counts


def claim_due(db: Session, limit: int, lease: timedelta) -> list[tuple[PushOutbox, PushSubscription]]:
    """
    Takes up to limit notifications that are due, oldest first, with their subscriptions: counts the attempt and moves
    next_attempt_at by the lease, so no other worker takes them while they are sent. If the sender stops before it
    records the outcome, they are due again once the lease is over. Rows another transaction has locked are skipped.
    """
    due = (
        select(PushOutbox.id)
        .where(PushOutbox.next_attempt_at <= func.now())
        .order_by(PushOutbox.next_attempt_at, PushOutbox.id)
        .limit(limit)
        .with_for_update(skip_locked=True)
    )
    rows = list(db.scalars(
        update(PushOutbox)
        .where(PushOutbox.id.in_(due.scalar_subquery()))
        .values(attempts=PushOutbox.attempts + 1, next_attempt_at=func.now() + lease)
        .returning(PushOutbox),
        execution_options={"populate_existing": True}
    ).all())
    subscriptions = {
        subscription.id: subscription for subscription in db.scalars(
            select(PushSubscription).where(PushSubscription.id.in_({row.subscription_id for row in rows}))
        )
    }
    return [(row, subscriptions[row.subscription_id]) for row in sorted(rows, key=lambda row: row.id)]


def delete_outbox_row(db: Session, outbox_id: int) -> None:
    db.execute(delete(PushOutbox).where(PushOutbox.id == outbox_id))


def delete_subscription(db: Session, subscription_id: int) -> None:
    """Also deletes its pending notifications."""
    db.execute(delete(PushSubscription).where(PushSubscription.id == subscription_id))


def reschedule(db: Session, outbox_id: int, delay: timedelta) -> None:
    db.execute(update(PushOutbox).where(PushOutbox.id == outbox_id).values(next_attempt_at=func.now() + delay))


def seconds_until_next_due(db: Session) -> float | None:
    """How long until the next notification is due (0 or less if one is due now), None if none is waiting."""
    seconds = db.execute(
        select(func.extract("epoch", func.min(PushOutbox.next_attempt_at) - func.now()))
    ).scalar_one_or_none()
    return float(seconds) if seconds is not None else None


# The key of the advisory lock that lets only one push worker at a time announce workouts, see lock_announcements
ANNOUNCEMENT_LOCK_KEY = 7_265_301


def _is_unannounced_workout() -> Any:
    """Workouts in progress that the friends weren't told about yet (the index workout_unannounced_idx)."""
    return and_(Workout.in_progress.is_(True), Workout.announced.is_(False), Workout.deleted_at.is_(None))


def lock_announcements(db: Session) -> bool:
    """
    Whether this transaction may announce workouts: false while another one does (until it ends). Like this two workers
    don't both notify a recipient, beyond the limit of the day.
    """
    return bool(db.execute(select(func.pg_try_advisory_xact_lock(ANNOUNCEMENT_LOCK_KEY))).scalar_one())


def claim_unannounced_workouts(db: Session, delay: timedelta, limit: int) -> list[tuple[int, int, datetime]]:
    """
    Marks up to limit workouts as announced that are in progress since delay or longer (not deleted, oldest first).
    Returns their (id, user_id, date). Rows another transaction has locked (e.g. the workout being saved) are skipped.
    """
    due = (
        select(Workout.id)
        .where(_is_unannounced_workout(), Workout.date <= func.now() - delay)
        .order_by(Workout.date, Workout.id)
        .limit(limit)
        .with_for_update(skip_locked=True)
    )
    rows = db.execute(
        update(Workout)
        .where(Workout.id.in_(due.scalar_subquery()))
        .values(announced=True)
        .returning(Workout.id, Workout.user_id, Workout.date)
    ).all()
    return sorted(((row.id, row.user_id, row.date) for row in rows), key=lambda row: (row[2], row[0]))


def seconds_until_next_announcement(db: Session, delay: timedelta) -> float | None:
    """How long until the next workout is in progress since delay (0 or less if one is now), None if none is waiting."""
    seconds = db.execute(
        select(func.extract("epoch", func.min(Workout.date) + delay - func.now())).where(_is_unannounced_workout())
    ).scalar_one_or_none()
    return float(seconds) if seconds is not None else None


def _is_unreminded_workout() -> Any:
    """Workouts in progress whose user wasn't reminded to end them since the last change (workout_unreminded_idx)."""
    return and_(Workout.in_progress.is_(True), Workout.inactivity_reminded.is_(False), Workout.deleted_at.is_(None))


def _last_activity() -> Any:
    """The last change of the workout, its start without one (the expression of workout_unreminded_idx)."""
    return func.coalesce(Workout.last_change, Workout.date)


def claim_inactive_workouts(db: Session, delay: timedelta, limit: int) -> list[tuple[int, int, str, datetime]]:
    """
    Marks up to limit workouts as reminded whose last change (or start, without one) is delay or longer ago (in
    progress, not deleted, the longest inactive first). Returns their (id, user_id, name, last activity). Rows another
    transaction has locked (e.g. the workout being changed) are skipped, they are looked at again afterwards.
    """
    due = (
        select(Workout.id)
        .where(_is_unreminded_workout(), _last_activity() <= func.now() - delay)
        .order_by(_last_activity(), Workout.id)
        .limit(limit)
        .with_for_update(skip_locked=True)
    )
    rows = db.execute(
        update(Workout)
        .where(Workout.id.in_(due.scalar_subquery()))
        .values(inactivity_reminded=True)
        .returning(Workout.id, Workout.user_id, Workout.name, _last_activity().label("last_activity"))
    ).all()
    return sorted(((row.id, row.user_id, row.name, row.last_activity) for row in rows), key=lambda row: (row[3], row[0]))


def seconds_until_next_reminder(db: Session, delay: timedelta) -> float | None:
    """How long until the next workout is inactive for delay (0 or less if one is now), None if none is waiting."""
    seconds = db.execute(
        select(func.extract("epoch", func.min(_last_activity()) + delay - func.now())).where(_is_unreminded_workout())
    ).scalar_one_or_none()
    return float(seconds) if seconds is not None else None


def get_user_ids_with_subscriptions(db: Session, user_ids: list[int], platforms: list[str]) -> set[int]:
    """The users of user_ids that have a device on the platforms whose session isn't expired, see enqueue."""
    if not user_ids:
        return set()
    return set(db.scalars(
        select(PushSubscription.user_id)
        .join(UserSession, UserSession.id == PushSubscription.session_id)
        .where(PushSubscription.user_id.in_(user_ids), PushSubscription.platform.in_(platforms), ~is_session_expired())
        .distinct()
    ).all())


def get_user_ids_with_workout_since(db: Session, since: dict[int, datetime]) -> set[int]:
    """The users (keys of since) that have a workout that isn't deleted and started at their time or later."""
    if not since:
        return set()
    return set(db.scalars(
        select(Workout.user_id)
        .where(
            Workout.deleted_at.is_(None),
            or_(*(and_(Workout.user_id == user_id, Workout.date >= start) for user_id, start in since.items())),
        )
        .distinct()
    ).all())


def claim_friend_workout_notice(db: Session, recipient_id: int, day: date, friend_id: int, max_per_day: int) -> bool:
    """
    Whether the friend's workout may notify the recipient on the day: not if one of the friend's did already, or if
    max_per_day of any friends did. If it may, it is recorded. Not safe against a concurrent claim of the same
    recipient, lock_announcements prevents those.
    """
    notified_that_day = (
        select(func.count())
        .select_from(PushFriendWorkoutNotice)
        .where(PushFriendWorkoutNotice.recipient_id == recipient_id, PushFriendWorkoutNotice.day == day)
        .scalar_subquery()
    )
    statement = (
        insert(PushFriendWorkoutNotice)
        .from_select(
            ["recipient_id", "day", "friend_id"],
            select(literal(recipient_id), literal(day), literal(friend_id)).where(notified_that_day < max_per_day),
        )
        .on_conflict_do_nothing()
        .returning(PushFriendWorkoutNotice.recipient_id)
    )
    return db.execute(statement).first() is not None
