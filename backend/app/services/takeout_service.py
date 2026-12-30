import json
import tempfile
import zipfile
from datetime import UTC, datetime
from typing import IO, Any

from sqlalchemy.orm import Session

import app.db.queries.plate_sets as plate_set_crud
import app.db.queries.takeout as crud
import app.db.queries.users as user_crud
from app.core import nudity_filter
from app.core.errors import ImageNotFoundError
from app.db.models import User
from app.schemas.plate_sets import DEFAULT_PLATE_COUNT
from app.schemas.users import DEFAULT_SHARE_STATS
from app.services import image_service
from app.util.time import to_iso

# Version of the structure of the takeout file, raised when it changes incompatibly
TAKEOUT_FORMAT_VERSION = 1
# The archive is kept in memory up to this size, larger ones (mostly images) are written to a temporary file
_ARCHIVE_MEMORY_LIMIT = 16 * 1024 * 1024


def _iso(value: datetime | None) -> str | None:
    return to_iso(value) if value is not None else None


def _numbers(values: list | None) -> list | None:
    # NUMERIC columns are loaded as Decimal
    return [None if value is None else float(value) for value in values] if values is not None else None


def build_takeout(db: Session, user: User) -> dict[str, Any]:
    """
    Collects all data stored about the user (GDPR data access), including soft deleted rows that are still stored.
    Secrets (password hash, session and email tokens) are left out, and so are the push tokens and endpoints, which
    address the user's devices. Images are listed by their hash, build_archive
    adds their files.
    """
    friends = crud.get_friends(db, user.id)
    friend_requests = crud.get_friend_requests(db, user.id)
    friend_request_notices = crud.get_friend_request_notices(db, user.id)
    friend_workout_notices = crud.get_friend_workout_notices(db, user.id)
    preferences = user_crud.get_notification_preferences(db, user.id)
    privacy = user_crud.get_privacy_preferences(db, user.id)
    blocks = crud.get_blocks(db, user.id)
    reports = crud.get_reports(db, user.id)
    nudenet_reports = crud.get_nudenet_reports(db, user.id)
    rejected_message_reports = crud.get_rejected_message_reports(db, user.id)
    exercises = crud.get_exercises(db, user.id)
    likes = crud.get_exercise_likes(db, user.id)
    notes = crud.get_exercise_notes(db, user.id)
    workouts = crud.get_workouts(db, user.id)
    schemes = crud.get_workout_schemes(db, user.id)
    plate_sets = plate_set_crud.get_plate_sets_of_user(db, user.id)
    memberships = crud.get_chat_memberships(db, user.id)
    members = crud.get_chat_members(db, [chat.id for _, chat in memberships])
    conversations = crud.get_ai_conversations(db, user.id)
    ai_messages = crud.get_ai_messages(db, [conversation.id for conversation in conversations])

    usernames = crud.get_usernames(
        db,
        {r.sender_id for r in friend_requests} | {r.receiver_id for r in friend_requests} | {b.blocked_id for b in blocks}
        | {n.sender_id for n in friend_request_notices} | {n.receiver_id for n in friend_request_notices}
        | {n.friend_id for n in friend_workout_notices} | {n.recipient_id for n in friend_workout_notices}
        | {r.reported_user_id for r in reports if r.reported_user_id is not None},
    )
    exercise_names = crud.get_exercise_names(
        db,
        {ex.exercise_id for w in workouts for ex in w.exercises} | {ex.exercise_id for s in schemes for ex in s.exercises}
        | {like.exercise_id for like in likes} | {note.exercise_id for note in notes},
    )

    members_by_chat: dict[int, list] = {}
    for membership, member in members:
        members_by_chat.setdefault(membership.chat_id, []).append({"user_id": member.id, "username": member.user_name, "admin": membership.admin})

    messages_by_conversation: dict[int, list] = {}
    for message in ai_messages:
        messages_by_conversation.setdefault(message.conversation_id, []).append({
            "role": message.role,
            "content": message.content,
            "created_at": _iso(message.created_at),
        })

    return {
        "export": {
            "format_version": TAKEOUT_FORMAT_VERSION,
            "created_at": to_iso(datetime.now(UTC)),
            "notes": "All data Gym 2.0 stores about your account. Deleted items that are still stored are included "
                     "with deleted_at. Images are listed by their hash, the files are in the images folder "
                     "(images/<hash>.jpg). Weights are in kg, bodyweight in kg, "
                     "workout durations in minutes, times in seconds and distances in meters.",
        },
        "account": {
            "id": user.id,
            "username": user.user_name,
            "email": user.email,
            "email_verified": user.active,
            "pending_email_change": user.email_change,
            "sign_in_provider": user.oauth_provider,
            "profile_image": user.profile_image_url,
            "profile_icon": user.profile_icon_url,
            "bodyweight": float(user.bodyweight) if user.bodyweight is not None else None,
            "scheme_color": user.scheme_color,
            "weight_unit": user.weight_unit,
            "distance_unit": user.distance_unit,
            "training_cycle_days": user.training_cycle_days,
            "plate_set_id": plate_set_crud.get_selected_plate_set_id(db, user.id),
            "language": user.language,
            "data_language": user.data_language,
            "tutorial_seen": user.tutorial_seen,
            "timezone": user.timezone,
            "notification_preferences": {
                "friend_requests": preferences.friend_requests if preferences else True,
                "chat_messages": preferences.messages if preferences else True,
                "friend_workouts": preferences.friend_workouts if preferences else True,
                "workout_reminders": preferences.workout_reminders if preferences else True,
            },
            "privacy_preferences": {
                "share_workouts_with_friends": privacy.share_workouts if privacy else True,
                "share_stats_with": privacy.share_stats if privacy else DEFAULT_SHARE_STATS,
                "post_workouts_automatically": privacy.auto_post if privacy else False,
            },
            "uses_ios": user.uses_ios,
            "uses_web": user.uses_web,
            "created_at": _iso(user.created_at),
            "last_login": _iso(user.last_login),
            "failed_login_attempts": user.failed_login_attempts,
            "username_updated_at": _iso(user.updated_username_at),
            "image_updated_at": _iso(user.updated_image_at),
            "bodyweight_updated_at": _iso(user.updated_bodyweight_at),
            "password_updated_at": _iso(user.updated_pw_at),
            "terms_of_use_accepted_at": _iso(user.accepted_tos),
            "privacy_policy_accepted_at": _iso(user.accepted_privacy),
        },
        "sessions": [
            {
                "client": session.agent,
                "ip_address": session.ip_address,
                "created_at": _iso(session.created_at),
                "last_active_at": _iso(session.last_active_at),
            }
            for session in crud.get_sessions(db, user.id)
        ],
        "push_devices": [
            {
                "id": subscription.id,
                "platform": subscription.platform,
                "apns_sandbox": subscription.apns_sandbox,
                "push_service": crud.push_service_host(subscription),
                "created_at": _iso(subscription.created_at),
                "last_registered_at": _iso(subscription.last_seen_at),
            }
            for subscription in crud.get_push_subscriptions(db, user.id)
        ],
        "queued_push_notifications": [
            {
                "device_id": notification.subscription_id,
                "content": notification.payload,
                "created_at": _iso(notification.created_at),
                "attempts": notification.attempts,
            }
            for notification in crud.get_queued_push_notifications(db, user.id)
        ],
        "friends": [
            {"user_id": other.id, "username": other.user_name, "since": _iso(friend.since)}
            for friend, other in friends
        ],
        "friend_requests": [
            {
                "direction": "sent" if request.sender_id == user.id else "received",
                "user_id": other_id,
                "username": usernames.get(other_id),
                "sent_at": _iso(request.timestamp),
                "status": {None: "pending", True: "accepted", False: "declined"}[request.accepted],
            }
            for request in friend_requests
            for other_id in [request.receiver_id if request.sender_id == user.id else request.sender_id]
        ],
        # Kept for an hour, so a friend request sent again doesn't notify again
        "friend_request_notifications": [
            {
                "direction": "sent" if notice.sender_id == user.id else "received",
                "user_id": other_id,
                "username": usernames.get(other_id),
                "notified_at": _iso(notice.notified_at),
            }
            for notice in friend_request_notices
            for other_id in [notice.receiver_id if notice.sender_id == user.id else notice.sender_id]
        ],
        # Kept for two days, so a recipient is told of at most 3 friends' workouts a day, and of each friend once
        "friend_workout_notifications": [
            {
                "direction": "sent" if notice.friend_id == user.id else "received",
                "user_id": other_id,
                "username": usernames.get(other_id),
                "day": notice.day.isoformat(),
                "notified_at": _iso(notice.notified_at),
            }
            for notice in friend_workout_notices
            for other_id in [notice.recipient_id if notice.friend_id == user.id else notice.friend_id]
        ],
        "blocked_users": [
            {
                "user_id": block.blocked_id,
                "username": usernames.get(block.blocked_id),
                "since": _iso(block.since),
            }
            for block in blocks
        ],
        "reports": [
            {
                "reported_user_id": report.reported_user_id,
                "reported_username": usernames.get(report.reported_user_id) if report.reported_user_id else None,
                "reported_chat_id": report.reported_chat_id,
                "reported_message_id": report.reported_message_id,
                "reason": report.reason,
                "created_at": _iso(report.created_at),
            }
            for report in reports
        ],
        "nudenet_reports": [
            {
                "upload": (
                    "profile_image" if report.profile_image else "group_image" if report.chat_image else "chat_photo"
                ),
                "blocked": report.reason.startswith(nudity_filter.BLOCKED_REASON),
                "reason": report.reason,
                "image": report.profile_image or report.chat_image or report.message_image,
                "chat_id": report.reported_chat_id,
                "chat_name": report.chat_name,
                "message_id": report.reported_message_id,
                "message_text": report.message_text,
                "created_at": _iso(report.created_at),
            }
            for report in nudenet_reports
        ],
        # The chat messages and comments the word filter rejected, with where they were sent to in the reason
        "rejected_messages": [
            {
                "reason": report.reason,
                "message_text": report.message_text,
                "created_at": _iso(report.created_at),
            }
            for report in rejected_message_reports
        ],
        "exercises": [
            {
                "id": exercise.id,
                "name": exercise.name,
                "description": exercise.description,
                "aliases": exercise.aliases,
                "images": exercise.image_urls,
                "muscle_group_id": exercise.muscle_group_id,
                "equipment_id": exercise.equipment_id,
                "primary_muscle_ids": [em.muscle_id for em in exercise.exercise_muscles if em.is_primary],
                "secondary_muscle_ids": [em.muscle_id for em in exercise.exercise_muscles if not em.is_primary],
                "tracks": {
                    "reps": exercise.reps,
                    "weights": exercise.weights,
                    "time": exercise.time,
                    "intensity": exercise.intensity,
                    "distance": exercise.distance,
                },
                "verified": exercise.verified,
                "created_at": _iso(exercise.created_at),
                "updated_at": _iso(exercise.updated_at),
                "deleted_at": _iso(exercise.deleted_at),
            }
            for exercise in exercises
        ],
        "exercise_likes": [
            {"exercise_id": like.exercise_id, "exercise_name": exercise_names.get(like.exercise_id), "like": like.like}
            for like in likes
        ],
        "exercise_notes": [
            {"exercise_id": note.exercise_id, "exercise_name": exercise_names.get(note.exercise_id), "note": note.note}
            for note in notes
        ],
        "workouts": [
            {
                "id": workout.id,
                "name": workout.name,
                "date": _iso(workout.date),
                "duration": workout.duration,
                "in_progress": workout.in_progress,
                "notes": workout.notes,
                "last_change": _iso(workout.last_change),
                "posted": workout.post,
                "created_at": _iso(workout.created_at),
                "updated_at": _iso(workout.updated_at),
                "deleted_at": _iso(workout.deleted_at),
                "exercises": [
                    {
                        "index": ex.index,
                        "exercise_id": ex.exercise_id,
                        "exercise_name": exercise_names.get(ex.exercise_id),
                        "unilateral": ex.unilateral,
                        "reps": ex.reps,
                        "weights": _numbers(ex.weights),
                        "time": ex.time,
                        "intensity": _numbers(ex.intensity),
                        "distance": _numbers(ex.distance),
                    }
                    for ex in workout.exercises
                ],
            }
            for workout in workouts
        ],
        # The user's own ones, on the posts of others too
        "post_congrats": [{"workout_id": congrats.workout_id} for congrats in crud.get_post_congrats(db, user.id)],
        "post_comments": [
            {
                "id": comment.id,
                "workout_id": comment.workout_id,
                "content": comment.content,
                "created_at": _iso(comment.created_at),
            }
            for comment in crud.get_post_comments(db, user.id)
        ],
        "plate_sets": [
            {
                "id": plate_set.id,
                "name": plate_set.name,
                "deadweight": float(plate_set.deadweight),
                "plates": [
                    {
                        "color": plate["color"],
                        "weight": float(plate["weight"]),
                        "count": int(plate.get("count", DEFAULT_PLATE_COUNT)),
                    }
                    for plate in plate_set.plates
                ],
                "created_at": _iso(plate_set.created_at),
                "updated_at": _iso(plate_set.updated_at),
            }
            for plate_set in plate_sets
        ],
        "workout_schemes": [
            {
                "id": scheme.id,
                "name": scheme.name,
                "last_performed": _iso(scheme.last_performed),
                "created_at": _iso(scheme.created_at),
                "updated_at": _iso(scheme.updated_at),
                "deleted_at": _iso(scheme.deleted_at),
                "exercises": [
                    {"index": ex.index, "exercise_id": ex.exercise_id, "exercise_name": exercise_names.get(ex.exercise_id)}
                    for ex in scheme.exercises
                ],
            }
            for scheme in schemes
        ],
        "chats": [
            {
                "id": chat.id,
                "group_chat": chat.group_chat,
                "name": chat.name,
                "image": chat.image_url,
                "public": chat.public,
                "created_by_you": chat.created_by == user.id,
                "admin": membership.admin,
                "created_at": _iso(chat.created_at),
                "joined_at": _iso(membership.joined_at),
                "last_read_message_id": membership.last_read_message_id,
                "muted": membership.muted,
                "deleted_at": _iso(chat.deleted_at),
                "members": members_by_chat.get(chat.id, []),
            }
            for membership, chat in memberships
        ],
        "sent_messages": [
            {
                "id": message.id,
                "chat_id": message.chat_id,
                "content": message.content,
                "image": message.image_url,
                "latitude": message.latitude,
                "longitude": message.longitude,
                "created_at": _iso(message.created_at),
                "deleted_at": _iso(message.deleted_at),
            }
            for message in crud.get_sent_messages(db, user.id)
        ],
        "ai_conversations": [
            {
                "id": conversation.id,
                "title": conversation.title,
                "created_at": _iso(conversation.created_at),
                "updated_at": _iso(conversation.updated_at),
                "deleted_at": _iso(conversation.deleted_at),
                "messages": messages_by_conversation.get(conversation.id, []),
            }
            for conversation in conversations
        ],
    }


def _image_hashes(takeout: dict[str, Any]) -> list[str]:
    """The hashes of all images the takeout references, in the order they appear."""
    account = takeout["account"]
    hashes = [
        account["profile_image"], account["profile_icon"],
        *(report["image"] for report in takeout["nudenet_reports"]),
        *(image for exercise in takeout["exercises"] for image in exercise["images"] or []),
        *(chat["image"] for chat in takeout["chats"]),
        *(message["image"] for message in takeout["sent_messages"]),
    ]
    return list(dict.fromkeys(image_hash for image_hash in hashes if image_hash))


def build_archive(takeout: dict[str, Any], folder: str) -> IO[bytes]:
    """
    Writes the takeout as a ZIP archive with one folder: <folder>/data.json and <folder>/images/<hash>.jpg for every
    image it references. Images whose file is gone (e.g. removed while the archive is written) are left out.
    Returns the archive as a file positioned at its start, the caller closes it.
    """
    archive = tempfile.SpooledTemporaryFile(max_size=_ARCHIVE_MEMORY_LIMIT)  # noqa: SIM115 - returned open, the caller closes it
    try:
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as zip_file:
            zip_file.writestr(f"{folder}/data.json", json.dumps(takeout, ensure_ascii=False, indent=2))
            for image_hash in _image_hashes(takeout):
                try:
                    path = image_service.get_image_path(image_hash)
                    # JPEGs are already compressed, so they're only stored
                    zip_file.write(path, f"{folder}/images/{image_hash}.jpg", compress_type=zipfile.ZIP_STORED)
                except (ImageNotFoundError, FileNotFoundError):
                    continue
    except BaseException:
        archive.close()
        raise
    archive.seek(0)
    return archive
