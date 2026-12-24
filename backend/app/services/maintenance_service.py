from datetime import timedelta
from typing import Any, cast

from sqlalchemy import CursorResult, Date, delete, exists, false, func, or_, select
from sqlalchemy import cast as sql_cast
from sqlalchemy.orm import Session

from app.db.models import (
    AIConversation,
    AppError,
    Chat,
    Exercise,
    Message,
    PushFriendRequestNotice,
    PushFriendWorkoutNotice,
    PushOutbox,
    PushSubscription,
    Report,
    RequestStat,
    User,
    Workout,
    WorkoutExercise,
    WorkoutScheme,
    WorkoutSchemeExercise,
)
from app.db.models import Session as UserSession
from app.db.queries.session import is_session_expired
from app.db.queries.sync import DELTA_MAX_AGE
from app.services import image_service
from app.services.push_service import FRIEND_REQUEST_NOTICE_INTERVAL
from app.services.push_service import MAX_AGE as PUSH_MAX_AGE

# Soft deleted rows are removed permanently by remove_old_data once they have been deleted for this long
RETENTION = timedelta(days=30)
# Accounts whose email was never verified are removed after this long, so they don't reserve their username and email
UNVERIFIED_RETENTION = timedelta(days=3)
# The hourly request counts of the admin's traffic page are kept this long
REQUEST_STATS_RETENTION = timedelta(days=90)
# The errors of the admin's errors page are removed when they didn't happen again for this long
APP_ERROR_RETENTION = timedelta(days=14)
# Push subscriptions whose device didn't register again for this long are removed. The apps register on every start, and
# a device that isn't used is logged out long before (its session expires, which removes the subscription with it), so
# this only catches devices whose app stopped registering, e.g. after the user turned off its notifications.
PUSH_SUBSCRIPTION_RETENTION = timedelta(days=60)
# The notifications that a friend is working out are limited per day in the recipient's time zone, which is up to 14
# hours off UTC. The days that ended everywhere are removed.
FRIEND_WORKOUT_NOTICE_RETENTION = timedelta(days=2)

# Clients that synced longer ago than RETENTION would miss the deletions of the removed rows, the delta endpoints
# reject their sync time and they load everything instead
assert DELTA_MAX_AGE < RETENTION, "DELTA_MAX_AGE must stay below RETENTION"

SOFT_DELETED_MODELS = {
    "users": User,
    "exercises": Exercise,
    "workouts": Workout,
    "schemes": WorkoutScheme,
    "chats": Chat,
    "messages": Message,
    "AI conversations": AIConversation,
}


def _is_old(model: Any) -> Any:
    return model.deleted_at < func.now() - RETENTION


def _is_stale_unverified() -> Any:
    """
    Signups that never verified their email. Accounts that have logged in before (last_login) are kept, e.g. one
    that was marked unverified in the admin.
    """
    return (
        (User.active == false())
        & (User.last_login.is_(None))
        & (User.deleted_at.is_(None))
        & (User.created_at < func.now() - UNVERIFIED_RETENTION)
    )


def _is_stale_push_subscription() -> Any:
    return PushSubscription.last_seen_at < func.now() - PUSH_SUBSCRIPTION_RETENTION


def _is_old_push_notification() -> Any:
    """Notifications that the push worker would only drop by now, left over e.g. while it wasn't running."""
    return PushOutbox.created_at < func.now() - PUSH_MAX_AGE


def _is_old_friend_request_notice() -> Any:
    """Notices that don't hold back a notification anymore."""
    return PushFriendRequestNotice.notified_at < func.now() - FRIEND_REQUEST_NOTICE_INTERVAL


def _is_old_friend_workout_notice() -> Any:
    """Notices of days that are over in every time zone, which don't limit the notifications anymore."""
    return PushFriendWorkoutNotice.day < sql_cast(func.now() - FRIEND_WORKOUT_NOTICE_RETENTION, Date)


def count_old_data(session: Session) -> int:
    """Number of rows that remove_old_data would remove (not counting the dependent rows)."""
    soft_deleted = sum(
        session.execute(select(func.count()).select_from(model).where(_is_old(model))).scalar_one()
        for model in SOFT_DELETED_MODELS.values()
    )
    return (
        soft_deleted
        + session.execute(select(func.count()).select_from(User).where(_is_stale_unverified())).scalar_one()
        + session.execute(select(func.count()).select_from(UserSession).where(is_session_expired())).scalar_one()
        + session.execute(
            select(func.count()).select_from(PushSubscription).where(_is_stale_push_subscription())
        ).scalar_one()
        + session.execute(select(func.count()).select_from(PushOutbox).where(_is_old_push_notification())).scalar_one()
        + session.execute(
            select(func.count()).select_from(PushFriendRequestNotice).where(_is_old_friend_request_notice())
        ).scalar_one()
        + session.execute(
            select(func.count()).select_from(PushFriendWorkoutNotice).where(_is_old_friend_workout_notice())
        ).scalar_one()
    )


def remove_old_data(session: Session) -> tuple[dict[str, int], int]:
    """
    Permanently deletes the rows that were soft deleted longer than RETENTION ago and the accounts that weren't verified
    within UNVERIFIED_RETENTION, together with their dependent rows (ON DELETE rules) and the images they reference.
    The workouts, schemes and unverified exercises of the removed users go with them, exercises that workouts or schemes
    still use are kept. Also removes the old request stats and errors, the expired login sessions (with their push subscriptions), the
    push subscriptions of devices that stopped registering, the push notifications too old to be sent and the times of
    friend request and friend workout notifications that no longer hold back another.
    Returns the number of removed rows per table and the number of kept exercises.
    """
    removed: dict[str, int] = {}
    old_users = select(User.id).where(or_(_is_old(User), _is_stale_unverified()))
    old_chats = select(Chat.id).where(_is_old(Chat))

    def discard(statement: Any) -> None:
        for value in session.scalars(statement):
            for image_hash in value if isinstance(value, list) else [value]:
                image_service.discard_image(session, image_hash)

    def remove(label: str, model: Any, condition: Any) -> None:
        removed[label] = cast(CursorResult[Any], session.execute(delete(model).where(condition))).rowcount

    remove("AI conversations", AIConversation, _is_old(AIConversation))

    discard(select(Message.image_url).where(_is_old(Message), Message.image_url.is_not(None)))
    remove("messages", Message, _is_old(Message))

    discard(select(Chat.image_url).where(Chat.id.in_(old_chats), Chat.image_url.is_not(None)))
    discard(select(Message.image_url).where(Message.chat_id.in_(old_chats), Message.image_url.is_not(None)))
    remove("chats", Chat, Chat.id.in_(old_chats))

    remove("schemes", WorkoutScheme, or_(_is_old(WorkoutScheme), WorkoutScheme.user_id.in_(old_users)))
    remove("workouts", Workout, or_(_is_old(Workout), Workout.user_id.in_(old_users)))

    # Unverified exercises are only visible to their creators, so nobody can use them once the creator is gone
    old_exercises = or_(_is_old(Exercise), Exercise.user_id.in_(old_users) & (Exercise.verified == false()))
    used = or_(
        exists().where(WorkoutExercise.exercise_id == Exercise.id),
        exists().where(WorkoutSchemeExercise.exercise_id == Exercise.id),
    )
    discard(select(Exercise.image_urls).where(old_exercises, ~used))
    remove("exercises", Exercise, old_exercises & ~used)
    kept_exercises = session.execute(select(func.count()).select_from(Exercise).where(_is_old(Exercise))).scalar_one()

    # Reports go with their reporter (ON DELETE CASCADE), their image copies with them. Reports of removed users, chats and
    # messages are kept with their copies, only the reference is emptied (ON DELETE SET NULL).
    for column in (Report.profile_image, Report.chat_image, Report.message_image):
        discard(select(column).where(Report.reporter_id.in_(old_users), column.is_not(None)))

    # The profile images of deleted accounts were already removed with the deletion, unverified ones can't have any
    remove("users", User, _is_old(User))
    remove("unverified accounts", User, _is_stale_unverified())

    # check_session_token already rejects them, they are only kept until here. Their push subscriptions go with them.
    remove("expired sessions", UserSession, is_session_expired())
    remove("stale push subscriptions", PushSubscription, _is_stale_push_subscription())
    remove("old push notifications", PushOutbox, _is_old_push_notification())
    remove("friend request notification times", PushFriendRequestNotice, _is_old_friend_request_notice())
    remove("friend workout notification times", PushFriendWorkoutNotice, _is_old_friend_workout_notice())
    remove("hourly request stats", RequestStat, RequestStat.hour < func.now() - REQUEST_STATS_RETENTION)
    remove("old errors", AppError, AppError.last_seen < func.now() - APP_ERROR_RETENTION)

    return removed, kept_exercises
