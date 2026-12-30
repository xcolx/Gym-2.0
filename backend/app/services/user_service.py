from datetime import UTC, datetime
from typing import cast

from sqlalchemy.orm import Session

import app.db.queries.session as crud_session
import app.db.queries.users as crud
from app.core import content_filter, nudity_filter, security
from app.core.errors import (
    ErrorReason,
    InvalidUserActionError,
    PermissionDeniedError,
    RelationshipNotFoundError,
    UserAlreadyExistsError,
    UserNotFoundError,
)
from app.db.models import User
from app.i18n import resolve_language
from app.schemas import (
    DeleteAccountRequest,
    FriendRequestPatchResponse,
    FriendRequestResponse,
    FriendRequestUpdateRequest,
    LegalAcceptanceRequest,
    SentFriendRequestResponse,
    UpdateEmailRequest,
    UpdatePasswordRequest,
    UpdateUsernameRequest,
    UpdateUserRequest,
    UserImageUpdateResponse,
    UserResponse,
    UserStatsResponse,
    UserUpdateResponse,
)
from app.schemas.users import DEFAULT_SHARE_STATS, ShareStats
from app.services import (
    chat_service,
    image_service,
    plate_set_service,
    push_service,
    report_service,
    workout_service,
)
from app.services.auth_service import (
    check_email_not_banned,
    clear_email_verification,
    get_or_issue_email_verification,
    issue_email_verification,
)
from app.util.time import to_iso

# The fields of UpdateUserRequest and UserResponse that are stored in notification_preferences and in
# privacy_preferences, with their columns
NOTIFICATION_PREFERENCE_FIELDS = {
    "notify_friend_requests": "friend_requests",
    "notify_messages": "messages",
    "notify_friend_workouts": "friend_workouts",
    "notify_workout_reminders": "workout_reminders",
}
PRIVACY_PREFERENCE_FIELDS = {
    "share_workouts": "share_workouts",
    "share_stats": "share_stats",
    "auto_post": "auto_post",
}

PROFILE_IMAGE_QUALITY = 85
PROFILE_IMAGE_MAX_DIMENSION = 1024
PROFILE_ICON_QUALITY = 80
PROFILE_ICON_SIZE = 128


def update_user_profile(db: Session, user: User, payload: UpdateUserRequest) -> UserUpdateResponse:
    update_data = payload.model_dump(exclude_unset=True)

    if not update_data:
        return UserUpdateResponse(success=False, message="No fields provided for update.")

    if "weight_unit" in update_data and update_data["weight_unit"] is None:
        raise InvalidUserActionError("Weight unit cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="weight_unit")
    if "distance_unit" in update_data and update_data["distance_unit"] is None:
        raise InvalidUserActionError("Distance unit cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="distance_unit")
    if "training_cycle_days" in update_data and update_data["training_cycle_days"] is None:
        raise InvalidUserActionError("Training cycle cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="training_cycle_days")
    if "data_language" in update_data and update_data["data_language"] is None:
        raise InvalidUserActionError("Data language cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="data_language")
    if "tutorial_seen" in update_data and update_data["tutorial_seen"] is None:
        raise InvalidUserActionError("Tutorial seen cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="tutorial_seen")

    notification_preferences = {
        column: update_data.pop(field) for field, column in NOTIFICATION_PREFERENCE_FIELDS.items() if field in update_data
    }
    privacy_preferences = {
        column: update_data.pop(field) for field, column in PRIVACY_PREFERENCE_FIELDS.items() if field in update_data
    }
    if any(value is None for value in notification_preferences.values()):
        raise InvalidUserActionError("Notification preferences cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="notification_preferences")
    if any(value is None for value in privacy_preferences.values()):
        raise InvalidUserActionError("Privacy preferences cannot be empty.", ErrorReason.SETTING_REQUIRED, setting="privacy_preferences")
    if notification_preferences:
        crud.upsert_notification_preferences(db, user.id, notification_preferences)
    if privacy_preferences:
        crud.upsert_privacy_preferences(db, user.id, privacy_preferences)

    if "plate_set_id" in update_data:
        plate_set_id = update_data.pop("plate_set_id")
        if plate_set_id is not None:
            plate_set_service.get_usable_plate_set(db, user.id, plate_set_id)
        plate_set_service.select_plate_set(db, user.id, plate_set_id)

    for key, value in update_data.items():
        setattr(user, key, value)

    if "bodyweight" in update_data:
        user.updated_bodyweight_at = datetime.now(UTC)

    db.flush()
    return UserUpdateResponse(success=True, message="Profile updated successfully.")


def accept_legal_documents(db: Session, user: User, payload: LegalAcceptanceRequest) -> UserResponse:
    """
    Stores that the user accepts the current terms of use and/or privacy policy now. Returns the updated profile.
    """
    if not payload.accepted_tos and not payload.accepted_privacy:
        raise InvalidUserActionError("Accept the terms of use or the privacy policy.", ErrorReason.ACCEPT_LEGAL_DOCUMENTS)

    now = datetime.now(UTC)
    if payload.accepted_tos:
        user.accepted_tos = now
    if payload.accepted_privacy:
        user.accepted_privacy = now
    db.flush()

    return get_user_profile(db, user, user.id)


def update_profile_image(db: Session, user: User, file_contents: bytes) -> UserImageUpdateResponse:
    """
    Stores the uploaded profile image together with a square icon cropped from it and replaces the user's old ones.
    Images that NudeNet blocks are rejected, the ones it flags or blocks are reported (report_service.report_nudity).
    """
    image = image_service.decode_image(file_contents)
    report_service.report_nudity(
        db, nudity_filter.check_image(image), user, image,
        image_column="profile_image", quality=PROFILE_IMAGE_QUALITY, max_dimension=PROFILE_IMAGE_MAX_DIMENSION,
        user_name=user.user_name
    )
    image_hash = image_service.store_image(db, image, quality=PROFILE_IMAGE_QUALITY, max_dimension=PROFILE_IMAGE_MAX_DIMENSION)
    icon_hash = image_service.store_image(db, image, quality=PROFILE_ICON_QUALITY, max_dimension=PROFILE_ICON_SIZE, square=True)

    image_service.discard_image(db, user.profile_image_url)
    image_service.discard_image(db, user.profile_icon_url)

    user.profile_image_url = image_hash
    user.profile_icon_url = icon_hash
    user.updated_image_at = datetime.now(UTC)
    db.flush()

    return UserImageUpdateResponse(
        success=True,
        image_url=image_hash,
        icon_url=icon_hash,
        message="Profile image uploaded and updated successfully."
    )


def delete_profile_image(db: Session, user: User) -> None:
    if user.profile_image_url is None and user.profile_icon_url is None:
        return

    image_service.discard_image(db, user.profile_image_url)
    image_service.discard_image(db, user.profile_icon_url)

    user.profile_image_url = None
    user.profile_icon_url = None
    user.updated_image_at = datetime.now(UTC)
    db.flush()


def update_username(db: Session, user: User, payload: UpdateUsernameRequest) -> UserUpdateResponse:
    """
    Ensures it isn't taken by any other user, deleted ones included.
    """
    if payload.username == user.user_name:
        return UserUpdateResponse(success=False, message="No changes were made.")

    content_filter.check_username(payload.username)
    if crud.get_user_by_username(db, payload.username):
        raise UserAlreadyExistsError("Username is already taken.", ErrorReason.USERNAME_TAKEN)

    user.user_name = payload.username
    user.updated_username_at = datetime.now(UTC)
    db.flush()

    return UserUpdateResponse(success=True, message="Username updated successfully.")


def update_password(db: Session, user: User, payload: UpdatePasswordRequest, current_raw_token: str | None) -> UserUpdateResponse:
    if not user.pw_hash:
        raise PermissionDeniedError("This account uses an external sign-in provider and has no password.", ErrorReason.NO_PASSWORD)

    if not security.verify_password(payload.current_password, user.pw_hash):
        raise PermissionDeniedError("Incorrect current password.", ErrorReason.INCORRECT_CURRENT_PASSWORD)

    security.validate_password_strength(payload.new_password)

    user.pw_hash = security.get_password_hash(payload.new_password)
    user.updated_pw_at = datetime.now(UTC)

    crud_session.delete_other_sessions_for_user(db, user.id, keep_raw_token=current_raw_token)
    db.flush()

    return UserUpdateResponse(success=True, message="Password updated successfully.")


def _email_change_requested(email: str) -> UserUpdateResponse:
    return UserUpdateResponse(
        success=True,
        message=f"We sent a confirmation link to {email}. Your email changes once you open it."
    )


def update_email(db: Session, user: User, payload: UpdateEmailRequest) -> tuple[UserUpdateResponse, str | None, str | None]:
    """
    Requests a change of the user's email after validating the password. The new email is stored in email_change and
    only replaces the email once it is verified, so a typo doesn't lock the user out: until then the user keeps
    logging in with the current email and stays logged in. Requesting the pending email again resends the same link,
    requesting the current email cancels the pending change.
    An email of another account isn't reported to the user, so it doesn't reveal which emails are registered: the
    response is the same as for a change, nothing is changed, and the address is told that it already has an account.
    Returns the response, the raw email verification token for the new email (None if no link has to be sent) and,
    if the new email has to be told that it is already registered, the language of the account that has it.
    A banned email is refused.
    """
    if not user.pw_hash:
        raise PermissionDeniedError("This account uses an external sign-in provider and has no password.", ErrorReason.NO_PASSWORD)

    if not security.verify_password(payload.password, user.pw_hash):
        raise PermissionDeniedError("Incorrect password.", ErrorReason.INCORRECT_PASSWORD)

    if payload.email == user.email:
        if not user.email_change:
            return UserUpdateResponse(success=False, message="No changes were made."), None, None
        user.email_change = None
        clear_email_verification(user)
        db.flush()
        return UserUpdateResponse(success=True, message="The pending email change was cancelled."), None, None

    check_email_not_banned(db, payload.email)

    registered = crud.get_user_by_email(db, payload.email, include_deleted=True)
    if registered:
        return _email_change_requested(payload.email), None, resolve_language(registered.language)

    if payload.email == user.email_change:
        raw_token = get_or_issue_email_verification(user).token
    else:
        user.email_change = payload.email
        raw_token = issue_email_verification(user).token

    # Committed before the email is sent, so the link never points to an uncommitted token
    db.commit()

    return _email_change_requested(payload.email), raw_token, None


def resend_email_change(db: Session, user: User) -> tuple[UserUpdateResponse, str]:
    """
    Returns the response and the raw email verification token for the pending email.
    """
    if not user.email_change:
        raise InvalidUserActionError("There is no pending email change.", ErrorReason.NO_PENDING_EMAIL_CHANGE)

    raw_token = get_or_issue_email_verification(user).token

    # Committed before the email is sent, so the link never points to an uncommitted token
    db.commit()

    return UserUpdateResponse(
        success=True,
        message=f"We sent the confirmation link to {user.email_change} again. Your email changes once you open it."
    ), raw_token


def get_user_profile(db: Session, current_user: User, target_id: int) -> UserResponse:
    target_user = crud.get_user_by_id(db, target_id)
    if not target_user:
        raise UserNotFoundError("User not found.", ErrorReason.USER_NOT_FOUND)

    if current_user.id == target_user.id:
        preferences = crud.get_notification_preferences(db, target_user.id)
        privacy = crud.get_privacy_preferences(db, target_user.id)
        return UserResponse(
            id=target_user.id,
            username=target_user.user_name,
            email=target_user.email,
            profile_image_url=target_user.profile_image_url or "",
            profile_icon_url=target_user.profile_icon_url or "",
            bodyweight=target_user.bodyweight,
            scheme_color=target_user.scheme_color,
            weight_unit=target_user.weight_unit,
            distance_unit=target_user.distance_unit,
            training_cycle_days=target_user.training_cycle_days,
            plate_set_id=plate_set_service.get_selected_plate_set_id(db, target_user.id),
            notify_friend_requests=preferences.friend_requests if preferences else True,
            notify_messages=preferences.messages if preferences else True,
            notify_friend_workouts=preferences.friend_workouts if preferences else True,
            notify_workout_reminders=preferences.workout_reminders if preferences else True,
            share_workouts=privacy.share_workouts if privacy else True,
            share_stats=cast(ShareStats, privacy.share_stats) if privacy else DEFAULT_SHARE_STATS,
            auto_post=privacy.auto_post if privacy else False,
            language=target_user.language,
            data_language=target_user.data_language,
            tutorial_seen=target_user.tutorial_seen,
            created_at=to_iso(target_user.created_at),
            accepted_tos=to_iso(target_user.accepted_tos) if target_user.accepted_tos else None,
            accepted_privacy=to_iso(target_user.accepted_privacy) if target_user.accepted_privacy else None
        )

    if crud.is_blocked(db, current_user.id, target_user.id):
        raise PermissionDeniedError("Cannot access this user's profile.", ErrorReason.PROFILE_NOT_ACCESSIBLE)

    return _other_profiles(db, [target_user], are_friends=crud.are_friends(db, current_user.id, target_user.id))[0]


def _other_profiles(db: Session, users: list[User], are_friends: bool) -> list[UserResponse]:
    """
    What the current user sees of other users, who are all friends or all not. Not for users blocked by either side,
    see get_blocked_users.
    """
    share_stats = crud.get_share_stats(db, [user.id for user in users])
    return [
        UserResponse(
            id=user.id,
            username=user.user_name,
            profile_image_url=user.profile_image_url or "",
            profile_icon_url=user.profile_icon_url or "",
            scheme_color=user.scheme_color,
            language=user.language if are_friends else None,
            stats_visibility=_shares_stats(share_stats.get(user.id, DEFAULT_SHARE_STATS), are_friends)
        ) for user in users
    ]


def _shares_stats(share_stats: str, are_friends: bool) -> bool:
    return share_stats == "everyone" or (share_stats == "friends" and are_friends)


def get_user_stats(db: Session, current_user: User, target_id: int) -> UserStatsResponse:
    """
    The points of the graphs of the user's totals, if the user shares them with the current user (share_stats). The
    current user always sees their own.
    """
    target_user = crud.get_user_by_id(db, target_id)
    if not target_user:
        raise UserNotFoundError("User not found.", ErrorReason.USER_NOT_FOUND)

    if not get_user_profile(db, current_user, target_id).stats_visibility and current_user.id != target_id:
        raise PermissionDeniedError("This user doesn't share their stats with you.", ErrorReason.STATS_NOT_VISIBLE)

    return workout_service.get_stats(db, target_user)


def find_user_by_username(db: Session, current_user: User, username: str) -> UserResponse:
    """
    Returns the same profile level as get_user_profile.
    """
    target_user = crud.get_active_user_by_username(db, username)
    if not target_user:
        raise UserNotFoundError("User not found.", ErrorReason.USER_NOT_FOUND)

    return get_user_profile(db, current_user, target_user.id)


def delete_own_account(db: Session, user: User, payload: DeleteAccountRequest) -> None:
    """
    Accounts without a password (external sign-in provider) need none.
    """
    if user.pw_hash and not (payload.password and security.verify_password(payload.password, user.pw_hash)):
        raise PermissionDeniedError("Incorrect password.", ErrorReason.INCORRECT_PASSWORD)

    delete_user_account(db, user)


def delete_user_account(db: Session, user: User) -> None:
    """
    Soft deletes the user account and logs it out on all devices. The messages the user sent are deleted right away, as if
    the user had deleted each of them, their direct chats are deleted and they leave their group chats.
    The account and its data are removed 30 days later by the daily prune job (app/jobs/prune.py). Until then the user
    reenables the account by logging in again (auth_service.login_with_email).
    """
    user.deleted_at = datetime.now(UTC)
    crud_session.delete_all_sessions_for_user(db, user.id)
    image_service.discard_image(db, user.profile_image_url)
    image_service.discard_image(db, user.profile_icon_url)
    chat_service.delete_messages_of_user(db, user.id)
    chat_service.remove_user_from_chats(db, user.id)
    db.flush()


def ban_user(db: Session, user: User) -> None:
    """
    Bans the email of the user if it is verified (BannedEmail), so no new account can be created with it, and deletes
    the account like delete_user_account. The banned email keeps it from being reenabled by a login, the prune job
    removes it 30 days later. An unverified email, the one of an unverified signup or a pending new one, isn't banned:
    whoever owns the address may not be the user, who may have mistyped it or used someone else's.
    """
    if user.active and user.email:
        crud.ban_email(db, user.email, f"Banned with the account {user.id} ({user.user_name})")
    if user.deleted_at is None:
        delete_user_account(db, user)
    db.flush()


def get_pending_friend_requests(db: Session, user: User) -> list[FriendRequestResponse]:
    requests_data = crud.get_pending_friend_requests(db, user.id)
    senders = _other_profiles(db, [sender for _, sender in requests_data], are_friends=False)

    return [
        FriendRequestResponse(sender=sender, timestamp=request.timestamp.isoformat())
        for (request, _), sender in zip(requests_data, senders, strict=True)
    ]


def get_sent_friend_requests(db: Session, user: User) -> list[SentFriendRequestResponse]:
    requests_data = crud.get_sent_friend_requests(db, user.id)
    receivers = _other_profiles(db, [receiver for _, receiver in requests_data], are_friends=False)

    return [
        SentFriendRequestResponse(receiver=receiver, timestamp=request.timestamp.isoformat())
        for (request, _), receiver in zip(requests_data, receivers, strict=True)
    ]


def get_friends(db: Session, user: User) -> list[UserResponse]:
    return _other_profiles(db, crud.get_friends_list(db, user.id), are_friends=True)


def send_friend_request(db: Session, current_user: User, receiver_id: int) -> UserUpdateResponse:
    """
    If the receiver already sent a pending request, that request is accepted instead. A previously declined or accepted
    request is set back to pending.
    """
    if current_user.id == receiver_id:
        raise InvalidUserActionError("Cannot send a friend request to yourself.", ErrorReason.FRIEND_REQUEST_TO_YOURSELF)

    target_user = crud.get_user_by_id(db, receiver_id)
    if not target_user:
        raise UserNotFoundError("Receiver not found.", ErrorReason.USER_NOT_FOUND)

    if crud.is_blocked(db, current_user.id, receiver_id):
        raise PermissionDeniedError("Cannot send friend request.", ErrorReason.FRIEND_REQUEST_NOT_ALLOWED)

    if crud.are_friends(db, current_user.id, receiver_id):
        raise InvalidUserActionError("You are already friends with this user.", ErrorReason.ALREADY_FRIENDS)

    inbound_request = crud.get_friend_request(db, receiver_id, current_user.id)
    if inbound_request and inbound_request.accepted is None:
        crud.accept_friend_request(db, receiver_id, current_user.id)
        db.flush()
        push_service.notify_friend_request_accepted(db, current_user, receiver_id)
        return UserUpdateResponse(success=True, message="Friend request accepted.")

    existing_request = crud.get_friend_request(db, current_user.id, receiver_id)
    if existing_request:
        if existing_request.accepted is None:
            return UserUpdateResponse(success=True, message="Friend request already sent.")
        crud.reset_friend_request(db, current_user.id, receiver_id)
    else:
        crud.create_friend_request(db, current_user.id, receiver_id)

    db.flush()
    push_service.notify_friend_request(db, current_user, receiver_id)
    return UserUpdateResponse(success=True, message="Friend request sent.")


def cancel_or_decline_friend_request(db: Session, current_user: User, user_id: int) -> None:
    if not crud.delete_pending_friend_request_between(db, current_user.id, user_id):
        raise RelationshipNotFoundError("Pending friend request not found.", ErrorReason.FRIEND_REQUEST_NOT_FOUND)
    db.flush()


def respond_to_friend_request(db: Session, current_user: User, sender_id: int, payload: FriendRequestUpdateRequest) -> FriendRequestPatchResponse:
    request = crud.get_friend_request(db, sender_id, current_user.id)
    if not request or request.accepted is not None:
        raise RelationshipNotFoundError("Pending friend request not found.", ErrorReason.FRIEND_REQUEST_NOT_FOUND)

    new_friend = None
    if payload.status:
        sender = crud.get_user_by_id(db, sender_id)
        if not sender:
            raise UserNotFoundError("Sender not found.", ErrorReason.USER_NOT_FOUND)
        if crud.is_blocked(db, current_user.id, sender_id):
            raise PermissionDeniedError("Cannot accept friend request.", ErrorReason.FRIEND_REQUEST_NOT_ACCEPTABLE)

        crud.accept_friend_request(db, sender_id, current_user.id)
        push_service.notify_friend_request_accepted(db, current_user, sender_id)
        new_friend = _other_profiles(db, [sender], are_friends=True)[0]
        message = "Friend request accepted."
    else:
        crud.reject_friend_request(db, sender_id, current_user.id)
        message = "Friend request declined."

    db.flush()

    return FriendRequestPatchResponse(
        success=True,
        message=message,
        new_friend=new_friend
    )


def remove_friend(db: Session, current_user: User, friend_id: int) -> None:
    if not crud.delete_friendship(db, current_user.id, friend_id):
        raise RelationshipNotFoundError("Friendship does not exist.", ErrorReason.FRIENDSHIP_NOT_FOUND)
    db.flush()


def get_blocked_users(db: Session, user: User) -> list[UserResponse]:
    return [
        UserResponse(
            id=u.id,
            username=u.user_name,
            profile_image_url=u.profile_image_url or "",
            profile_icon_url=u.profile_icon_url or "",
            scheme_color=u.scheme_color,
            stats_visibility=False
        ) for u in crud.get_blocked_users(db, user.id)
    ]


def block_user(db: Session, current_user: User, target_id: int) -> UserUpdateResponse:
    """
    Blocks the target user and removes an existing friendship and pending friend requests between the two users.
    Reporting the user is a separate request (report_service).
    The direct chat between the two is kept, so that it can be continued once the user is unblocked.
    """
    if current_user.id == target_id:
        raise InvalidUserActionError("You cannot block yourself.", ErrorReason.BLOCK_YOURSELF)

    target_user = crud.get_user_by_id(db, target_id)
    if not target_user:
        raise UserNotFoundError("Target user not found.", ErrorReason.USER_NOT_FOUND)

    if crud.get_block(db, current_user.id, target_id):
        return UserUpdateResponse(success=True, message="User is already blocked.")

    crud.block_target_user(db, current_user.id, target_id)
    crud.delete_friendship(db, current_user.id, target_id)
    crud.delete_pending_friend_request_between(db, current_user.id, target_id)
    db.flush()

    return UserUpdateResponse(success=True, message="User blocked successfully.")


def unblock_user(db: Session, current_user: User, target_id: int) -> None:
    if not crud.delete_block(db, current_user.id, target_id):
        raise RelationshipNotFoundError("Block record not found.", ErrorReason.BLOCK_NOT_FOUND)
    db.flush()
