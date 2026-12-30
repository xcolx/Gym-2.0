from datetime import date as Date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator
from pydantic_core import PydanticCustomError

from app.core.errors import ErrorReason
from app.core.security import PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH
from app.schemas.fields import NormalizedEmail, StrongPassword, Username

# The days in which the user trains every muscle once (user.training_cycle_days, a CHECK constraint in the database)
MIN_TRAINING_CYCLE_DAYS = 1
MAX_TRAINING_CYCLE_DAYS = 14
DEFAULT_TRAINING_CYCLE_DAYS = 3

# Who can see the stats of a user (privacy_preferences.share_stats, a CHECK constraint in the database)
ShareStats = Literal["no_one", "friends", "everyone"]
DEFAULT_SHARE_STATS: ShareStats = "friends"


class UpdateUserRequest(BaseModel):
    bodyweight: float | None = Field(
        None,
        allow_inf_nan=False,
        description="User's bodyweight in kilograms, rounded to 2 decimal places. Must be between 0.01 and 999.99 after rounding.",
        examples=[70.5]
    )
    scheme_color: str | None = Field(
        None,
        pattern=r"^#[0-9A-Fa-f]{6}$",
        description="User's preferred color scheme for the app in hex code.",
        examples=["#FF0000"]
    )
    weight_unit: int | None = Field(
        None,
        ge=0,
        le=1,
        description="User's preferred weight unit. 0 for metric, 1 for imperial.",
        examples=[0]
    )
    distance_unit: int | None = Field(
        None,
        ge=0,
        le=1,
        description="User's preferred distance unit. 0 for metric, 1 for imperial.",
        examples=[0]
    )
    training_cycle_days: int | None = Field(
        None,
        ge=MIN_TRAINING_CYCLE_DAYS,
        le=MAX_TRAINING_CYCLE_DAYS,
        description="The number of days in which the user trains every muscle once. The apps show the muscles trained "
        f"in these days on Home. Between {MIN_TRAINING_CYCLE_DAYS} and {MAX_TRAINING_CYCLE_DAYS}, "
        f"{DEFAULT_TRAINING_CYCLE_DAYS} for new users.",
        examples=[3]
    )
    plate_set_id: int | None = Field(
        None,
        description="The plate set of the plate calculator (GET /v1/plate-sets): a public set or one of the user's. "
        "null for the default, the first public set.",
        examples=[1]
    )
    notify_friend_requests: bool | None = Field(
        None,
        description="Whether the user gets push notifications of friend requests and accepted friend requests. "
        "true for new users.",
        examples=[True]
    )
    notify_messages: bool | None = Field(
        None,
        description="Whether the user gets push notifications of chat messages and of being added to a group (muted "
        "chats never notify). true for new users.",
        examples=[True]
    )
    notify_friend_workouts: bool | None = Field(
        None,
        description="Whether the user gets a push notification when a friend is working out and the user hasn't "
        "started a workout that day. true for new users.",
        examples=[True]
    )
    notify_workout_reminders: bool | None = Field(
        None,
        description="Whether the user gets a push notification asking whether the user forgot to end a workout that "
        "wasn't changed for 20 minutes. true for new users.",
        examples=[True]
    )
    share_workouts: bool | None = Field(
        None,
        description="Whether the user's friends are notified when the user is working out. true for new users.",
        examples=[True]
    )
    share_stats: ShareStats | None = Field(
        None,
        description="Who can see the user's stats (GET /v1/users/{id}/stats): 'no_one', 'friends' or 'everyone'. "
        "'friends' for new users.",
        examples=["no_one", "friends", "everyone"]
    )
    auto_post: bool | None = Field(
        None,
        description="Whether the apps post every workout the user ends (post of PATCH /v1/workouts/{id}) without asking. "
        "false for new users.",
        examples=[False]
    )
    language: str | None = Field(
        None,
        pattern=r"^[a-z]{2}$",
        description="The language of the user's push notifications and emails in ISO 639-1 format. 'en' for new "
        "users. No language (null) and one the server has no texts for get English ones.",
        examples=["en", "de", "fr"]
    )
    data_language: str | None = Field(
        None,
        pattern=r"^[a-z]{2}$",
        description="The language of the exercise catalog the server delivers (equipment, muscle groups, muscles and "
        "the verified exercises) in ISO 639-1 format, independent of the language of the apps. 'en' for new users. "
        "Where the catalog isn't translated into it, it's English.",
        examples=["en", "de"]
    )
    tutorial_seen: bool | None = Field(
        None,
        description="Whether the user finished or skipped the welcome tutorial, which the apps show once per account. "
        "false for new users.",
        examples=[True]
    )


    @field_validator("bodyweight")
    @classmethod
    def round_bodyweight(cls, value: float | None) -> float | None:
        # Rounded here, so that a value like 999.995 isn't rounded up to 1000 by the NUMERIC(5,2) column, which overflows
        if value is None:
            return value
        value = round(value, 2)
        if not 0.01 <= value <= 999.99:
            raise PydanticCustomError(ErrorReason.BODYWEIGHT_OUT_OF_RANGE, "Bodyweight must be between 0.01 and 999.99 kg.")
        return value


class UpdateUsernameRequest(BaseModel):
    username: Username = Field(
        ...,
        description="The new, case-sensitive username for the user. Must be unique and between 3 to 20 characters. Allowed characters: a-z, A-Z, 0-9, '_', '.', '-'.",
        examples=["new_username"]
    )

class UpdatePasswordRequest(BaseModel):
    current_password: str = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The user's current password. Must be between 8 and 50 characters.",
        examples=["currentPassword123"]
    )
    new_password: StrongPassword = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The new password for the user. Must be between 8 and 50 characters and contain at least two of: lowercase letters, uppercase letters, digits, special characters.",
        examples=["newPassword456"]
    )

class UpdateEmailRequest(BaseModel):
    email: NormalizedEmail = Field(
        ...,
        description="The new email address to be registered. Case-insensitive, surrounding whitespace is ignored.",
        examples=["john.smith@gym2.app"]
    )
    password: str = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The user's current password to confirm the email change.",
        examples=["currentPassword123"]
    )

class DeleteAccountRequest(BaseModel):
    password: str | None = Field(
        None,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The user's current password to confirm the deletion. Required unless the account uses an external sign-in provider and has no password.",
        examples=["currentPassword123"]
    )

class FriendRequestUpdateRequest(BaseModel):
    status: bool = Field(
        ...,
        description="Answer to the friend request. True for accept, False for decline.",
        examples=[True, False]
    )


class UserUpdateResponse(BaseModel):
    success: bool = Field(
        ...,
        description="Indicates if the user update operation was successful.",
        examples=[True]
    )
    message: str | None = Field(
        None,
        description="Additional information about the update operation.",
        examples=["User updated successfully.", "No changes were made."]
    )


class UserImageUpdateResponse(BaseModel):
    success: bool = Field(
        ...,
        description="Indicates if the user image update operation was successful.",
        examples=[True]
    )
    image_url: str | None = Field(
        None,
        description="Image hash of the updated profile image (served by GET /v1/images/{hash}), if the update was successful.",
        examples=["3fa9c1d2e4b5a6978877665544332211ffeeddccbbaa99887766554433221100"]
    )
    icon_url: str | None = Field(
        None,
        description="Image hash of the updated square profile icon (served by GET /v1/images/{hash}), if the update was successful.",
        examples=["9b1e0c7d6a5f4e3d2c1b0a99887766554433221100ffeeddccbbaa9988776655"]
    )
    message: str | None = Field(
        None,
        description="Additional information about the image update operation.",
        examples=["Profile image updated successfully.", "No changes were made."]
    )


class UserResponse(BaseModel):
    id: int = Field(
        ...,
        description="The unique identifier for the user.",
        examples=[1]
    )
    username: str = Field(
        ...,
        description="The username of the user.",
        examples=["johnsmith"]
    )
    email: EmailStr | None = Field( # only if requested user is current user
        None,
        description="The email address of the user.",
        examples=["john.smith@gym2.app"]
    )
    profile_image_url: str = Field(
        ...,
        description="Image hash of the user's profile image (served by GET /v1/images/{hash}), empty if the user has none.",
        examples=["3fa9c1d2e4b5a6978877665544332211ffeeddccbbaa99887766554433221100"]
    )
    profile_icon_url: str = Field(
        ...,
        description="Image hash of the user's square profile icon (served by GET /v1/images/{hash}), empty if the user has none.",
        examples=["9b1e0c7d6a5f4e3d2c1b0a99887766554433221100ffeeddccbbaa9988776655"]
    )
    bodyweight: float | None = Field( # only if requested user is current user
        None,
        description="User's bodyweight in kilograms, with up to 2 decimal places.",
        examples=[70.5]
    )
    scheme_color: str | None = Field( # always included, null if the user never chose one
        None,
        max_length=7,
        description="User's app color in hex code. Shared with everyone, e.g. for the border around the profile image.",
        examples=["#FF0000"]
    )
    weight_unit: int | None = Field( # only if requested user is current user
        None,
        description="User's preferred weight unit. 0 for metric, 1 for imperial.",
        examples=[0]
    )
    distance_unit: int | None = Field( # only if requested user is current user
        None,
        description="User's preferred distance unit. 0 for metric, 1 for imperial.",
        examples=[0]
    )
    training_cycle_days: int | None = Field( # only if requested user is current user
        None,
        description="The number of days in which the user trains every muscle once. The apps show the muscles "
        f"trained in these days on Home. Between {MIN_TRAINING_CYCLE_DAYS} and {MAX_TRAINING_CYCLE_DAYS}.",
        examples=[3]
    )
    plate_set_id: int | None = Field( # only if requested user is current user
        None,
        description="The plate set of the plate calculator, null for the default (the first public set).",
        examples=[1]
    )
    notify_friend_requests: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user gets push notifications of friend requests and accepted friend requests.",
        examples=[True]
    )
    notify_messages: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user gets push notifications of chat messages and of being added to a group.",
        examples=[True]
    )
    notify_friend_workouts: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user gets a push notification when a friend is working out.",
        examples=[True]
    )
    notify_workout_reminders: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user gets a push notification asking whether the user forgot to end a workout.",
        examples=[True]
    )
    share_workouts: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user's friends are notified when the user is working out.",
        examples=[True]
    )
    share_stats: ShareStats | None = Field( # only if requested user is current user
        None,
        description="Who can see the user's stats: 'no_one', 'friends' or 'everyone'.",
        examples=["friends"]
    )
    auto_post: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the apps post every workout the user ends without asking.",
        examples=[False]
    )
    stats_visibility: bool | None = Field( # only if requested user is another user
        None,
        description="Whether the current user can see the stats of this user (GET /v1/users/{id}/stats). null for the "
        "current user.",
        examples=[True]
    )
    language: str | None = Field( # only if requested user is friend of / or current user
        None,
        max_length=2,
        description="User's preferred language in ISO 639-1 format (e.g., 'en' for English).",
        examples=["en", "de", "fr"]
    )
    data_language: str | None = Field( # only if requested user is current user
        None,
        max_length=2,
        description="The language of the exercise catalog the server delivers in ISO 639-1 format, see PATCH /v1/users/me.",
        examples=["en", "de"]
    )
    tutorial_seen: bool | None = Field( # only if requested user is current user
        None,
        description="Whether the user finished or skipped the welcome tutorial of the apps.",
        examples=[True]
    )
    created_at: str | None = Field( # only if requested user is current user
        None,
        description="Date and time the account was created in ISO 8601 format.",
        examples=["2024-06-01T18:30:00+00:00"]
    )
    accepted_tos: str | None = Field( # only if requested user is current user
        None,
        description="Date and time the user last accepted the terms of use in ISO 8601 format, null if it isn't "
        "recorded. Outdated if it is before tos_updated_at of GET /v1/legal.",
        examples=["2026-12-11T18:30:00+00:00"]
    )
    accepted_privacy: str | None = Field( # only if requested user is current user
        None,
        description="Date and time the user last accepted the privacy policy in ISO 8601 format, null if it isn't "
        "recorded. Outdated if it is before privacy_updated_at of GET /v1/legal.",
        examples=["2026-12-11T18:30:00+00:00"]
    )


class StatsPoint(BaseModel):
    date: Date = Field(
        ...,
        description="The day in the time zone of the user.",
        examples=["2026-12-24"]
    )
    value: float = Field(
        ...,
        description="The total at the end of the day.",
        examples=[42]
    )


class UserStatsResponse(BaseModel):
    """
    How the totals of a user's finished workouts grew, for the graphs: per total a point for each day that added to it,
    oldest first. The last point is the total. Nothing about the workouts themselves.
    """
    workouts: list[StatsPoint] = Field(..., description="The number of workouts.")
    trained: list[StatsPoint] = Field(..., description="The time trained in minutes.")
    sets: list[StatsPoint] = Field(..., description="The number of sets, the right and the left side of a unilateral set are one.")
    reps: list[StatsPoint] = Field(..., description="The number of reps.")
    volume: list[StatsPoint] = Field(..., description="The volume (reps x weight) in kilograms.")
    distance: list[StatsPoint] = Field(..., description="The distance in meters.")


class FriendRequestResponse(BaseModel):
    sender: UserResponse = Field(
        ...,
        description="Public profile of the user who sent the friend request.",
    )
    timestamp: str = Field(
        ...,
        description="Date and time the friend request was sent in ISO 8601 format.",
        examples=["2024-06-01T18:30:00Z"]
    )


class SentFriendRequestResponse(BaseModel):
    receiver: UserResponse = Field(
        ...,
        description="Public profile of the user the friend request was sent to.",
    )
    timestamp: str = Field(
        ...,
        description="Date and time the friend request was sent in ISO 8601 format.",
        examples=["2024-06-01T18:30:00Z"]
    )


class FriendRequestPatchResponse(UserUpdateResponse):
    new_friend: UserResponse | None = Field(
        None,
        description="The updated friend information after the friend request has been accepted.",
    )

