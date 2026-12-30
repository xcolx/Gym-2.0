from enum import StrEnum
from typing import Any


class ErrorReason(StrEnum):
    """
    Why a request failed, sent as "reason" in the error responses next to "error" (the class of the error) and
    "detail" (an English message), with the values of the message as "params", e.g. {"max": 10}. The apps show their
    own text for a reason in the language of the app, and "detail" for a reason they don't know (yet), so a reason can
    be added any time. The values are part of the API: never rename one, add a new one instead. tests/test_errors.py
    checks that every error has one and that the apps have a text for every one.
    """
    # Sessions and accounts
    NOT_AUTHENTICATED = "not_authenticated"
    SESSION_EXPIRED = "session_expired"
    ACCOUNT_NOT_FOUND = "account_not_found"
    ACCOUNT_DELETED = "account_deleted"
    EMAIL_NOT_VERIFIED = "email_not_verified"
    EMAIL_USED_BY_OTHER_ACCOUNT = "email_used_by_other_account"
    EMAIL_BANNED = "email_banned"
    USERNAME_TAKEN = "username_taken"
    INVALID_CREDENTIALS = "invalid_credentials"
    INVALID_VERIFICATION_LINK = "invalid_verification_link"
    INVALID_VERIFICATION_CODE = "invalid_verification_code"
    TOO_MANY_VERIFICATION_CODES = "too_many_verification_codes"
    VERIFICATION_LINK_EXPIRED = "verification_link_expired"
    VERIFICATION_LINK_EXPIRED_RESENT = "verification_link_expired_resent"
    VERIFICATION_CODE_EXPIRED = "verification_code_expired"
    VERIFICATION_CODE_EXPIRED_RESENT = "verification_code_expired_resent"
    INVALID_RESET_LINK = "invalid_reset_link"
    # params: min, max (characters)
    PASSWORD_LENGTH = "password_length"
    # params: count (of the kinds of characters)
    PASSWORD_CHARACTERS = "password_characters"
    # params: provider
    SIGNUP_PROVIDER_UNAVAILABLE = "signup_provider_unavailable"
    LOGIN_PROVIDER_UNAVAILABLE = "login_provider_unavailable"
    NO_PASSWORD = "no_password"
    INCORRECT_CURRENT_PASSWORD = "incorrect_current_password"
    INCORRECT_PASSWORD = "incorrect_password"
    NO_PENDING_EMAIL_CHANGE = "no_pending_email_change"
    ACCEPT_LEGAL_DOCUMENTS = "accept_legal_documents"
    # A setting sent as null that can't be empty. params: setting (the field)
    SETTING_REQUIRED = "setting_required"
    BODYWEIGHT_OUT_OF_RANGE = "bodyweight_out_of_range"

    # Users and friends
    USER_NOT_FOUND = "user_not_found"
    PROFILE_NOT_ACCESSIBLE = "profile_not_accessible"
    STATS_NOT_VISIBLE = "stats_not_visible"
    FRIEND_REQUEST_TO_YOURSELF = "friend_request_to_yourself"
    FRIEND_REQUEST_NOT_ALLOWED = "friend_request_not_allowed"
    ALREADY_FRIENDS = "already_friends"
    FRIEND_REQUEST_NOT_FOUND = "friend_request_not_found"
    FRIEND_REQUEST_NOT_ACCEPTABLE = "friend_request_not_acceptable"
    FRIENDSHIP_NOT_FOUND = "friendship_not_found"
    BLOCK_YOURSELF = "block_yourself"
    BLOCK_NOT_FOUND = "block_not_found"
    USERNAME_OBJECTIONABLE = "username_objectionable"

    # Chats
    CHAT_NOT_FOUND = "chat_not_found"
    CHAT_WITH_YOURSELF = "chat_with_yourself"
    CHAT_NOT_ALLOWED = "chat_not_allowed"
    CHAT_ONLY_WITH_FRIENDS = "chat_only_with_friends"
    NOT_CHAT_MEMBER = "not_chat_member"
    GROUP_NAME_EMPTY = "group_name_empty"
    # params: max
    GROUP_NAME_TOO_LONG = "group_name_too_long"
    GROUP_NAME_OBJECTIONABLE = "group_name_objectionable"
    GROUP_NEEDS_MEMBER = "group_needs_member"
    GROUP_NEEDS_ADMIN = "group_needs_admin"
    GROUP_ADMINS_ONLY = "group_admins_only"
    GROUP_UPDATE_EMPTY = "group_update_empty"
    ONLY_GROUPS_HAVE_NAME_AND_IMAGE = "only_groups_have_name_and_image"
    ONLY_GROUPS_HAVE_MEMBERS = "only_groups_have_members"
    PUBLIC_GROUP_ADD_MEMBERS = "public_group_add_members"
    PUBLIC_GROUP_REMOVE_MEMBERS = "public_group_remove_members"
    MEMBER_NOT_FOUND = "member_not_found"
    MESSAGE_NOT_FOUND = "message_not_found"
    MESSAGE_EMPTY = "message_empty"
    # params: max
    MESSAGE_TOO_LONG = "message_too_long"
    MESSAGE_OBJECTIONABLE = "message_objectionable"
    LOCATION_INCOMPLETE = "location_incomplete"
    LOCATION_WITH_CONTENT = "location_with_content"
    DELETE_MESSAGE_NOT_ALLOWED = "delete_message_not_allowed"

    # Posts
    POST_NOT_FOUND = "post_not_found"
    COMMENT_NOT_FOUND = "comment_not_found"

    # Reports
    REPORT_YOURSELF = "report_yourself"
    REPORT_DIRECT_CHAT = "report_direct_chat"
    REPORT_OWN_MESSAGE = "report_own_message"
    USER_ALREADY_REPORTED = "user_already_reported"
    GROUP_ALREADY_REPORTED = "group_already_reported"
    MESSAGE_ALREADY_REPORTED = "message_already_reported"
    REPORT_REASON_REQUIRED = "report_reason_required"
    REPORT_ONE_TARGET = "report_one_target"

    # Exercises
    EXERCISE_NOT_FOUND = "exercise_not_found"
    MUSCLE_GROUP_NOT_FOUND = "muscle_group_not_found"
    EQUIPMENT_NOT_FOUND = "equipment_not_found"
    MUSCLES_NOT_FOUND = "muscles_not_found"
    MUSCLE_LISTED_TWICE = "muscle_listed_twice"
    EXERCISE_NEEDS_METRIC = "exercise_needs_metric"
    # params: max
    TOO_MANY_EXERCISE_IMAGES = "too_many_exercise_images"
    EXERCISE_NOT_EDITABLE = "exercise_not_editable"
    EXERCISE_IN_WORKOUT = "exercise_in_workout"
    EXERCISE_IN_SCHEME = "exercise_in_scheme"
    EXERCISE_METRICS_IN_USE = "exercise_metrics_in_use"

    # Workouts, schemes and plate sets
    WORKOUT_NOT_FOUND = "workout_not_found"
    WORKOUT_EXERCISE_NOT_FOUND = "workout_exercise_not_found"
    WORKOUT_SCHEME_NOT_FOUND = "workout_scheme_not_found"
    # params: max
    TOO_MANY_WORKOUT_EXERCISES = "too_many_workout_exercises"
    # params: max
    INDEX_OUT_OF_RANGE = "index_out_of_range"
    EXERCISE_INDEXES_INVALID = "exercise_indexes_invalid"
    CLIENT_UUIDS_NOT_UNIQUE = "client_uuids_not_unique"
    # params: metric (reps, weights, time, intensity or distance)
    METRIC_NOT_TRACKED = "metric_not_tracked"
    SET_LENGTHS_DIFFER = "set_lengths_differ"
    FIELD_NULL = "field_null"
    PLATE_SET_NOT_FOUND = "plate_set_not_found"
    # params: max
    TOO_MANY_PLATE_SETS = "too_many_plate_sets"
    PLATE_WEIGHT_NOT_POSITIVE = "plate_weight_not_positive"
    PLATE_WEIGHT_TWICE = "plate_weight_twice"

    # Images
    IMAGE_NOT_FOUND = "image_not_found"
    IMAGE_EMPTY = "image_empty"
    IMAGE_UNSUPPORTED = "image_unsupported"
    # params: max (megabytes)
    IMAGE_TOO_LARGE = "image_too_large"
    # params: max (pixels)
    IMAGE_TOO_MANY_PIXELS = "image_too_many_pixels"
    IMAGE_OBJECTIONABLE = "image_objectionable"

    # Gym-AI
    AI_CONVERSATION_NOT_FOUND = "ai_conversation_not_found"
    AI_TITLE_EMPTY = "ai_title_empty"
    # params: max
    AI_TITLE_TOO_LONG = "ai_title_too_long"
    AI_MESSAGE_EMPTY = "ai_message_empty"
    # params: max
    AI_MESSAGE_TOO_LONG = "ai_message_too_long"
    AI_UNAVAILABLE = "ai_unavailable"
    AI_EMPTY_ANSWER = "ai_empty_answer"
    AI_ANSWER_PENDING = "ai_answer_pending"
    # params: count (messages), period ("seconds", "minute", "hour" or "day"), seconds (the length of the period)
    AI_RATE_LIMIT = "ai_rate_limit"

    # Requests
    # params: days
    SYNC_TIME_EXPIRED = "sync_time_expired"
    DATABASE_BUSY = "database_busy"
    DATABASE_ERROR = "database_error"
    API_VERSION_RETIRED = "api_version_retired"
    TOO_MANY_REQUESTS = "too_many_requests"
    # Validation errors (422) of a text. params: max or min (characters)
    TEXT_EMPTY = "text_empty"
    TEXT_TOO_LONG = "text_too_long"
    TEXT_TOO_SHORT = "text_too_short"
    INVALID_EMAIL = "invalid_email"
    # Any other validation error (422), e.g. a value of the wrong type, which the apps don't send
    INVALID_REQUEST = "invalid_request"


# The values of the params of a reason, simple ones so that the apps can read them
ParamValue = str | int | float | bool


class AppException(Exception):
    """
    Base of all errors that the exception handlers turn into responses: the message is the English "detail", the
    reason and its params let the apps show their own text (ErrorReason).
    """
    def __init__(self, message: str = "An unexpected error occurred.", reason: ErrorReason | None = None, **params: ParamValue):
        self.message = message
        self.reason = reason
        self.params = params
        super().__init__(self.message)

    def response_content(self) -> dict[str, Any]:
        """The body of the error response (also of the error event of the AI's answer stream)."""
        content: dict[str, Any] = {"error": self.__class__.__name__, "detail": str(self)}
        if self.reason is not None:
            content["reason"] = self.reason
        if self.params:
            content["params"] = self.params
        return content


class AuthenticationError(AppException):
    """Raised when token validation, cookie parsing, or credentials fail."""
    pass


class PermissionDeniedError(AppException):
    """Raised when a valid user tries to access a resource they do not own."""
    pass


class UserNotFoundError(AppException):
    pass


class WorkoutNotFoundError(AppException):
    pass


class ExerciseNotFoundError(AppException):
    pass


class WorkoutExerciseNotFoundError(AppException):
    pass


class WorkoutSchemeNotFoundError(AppException):
    pass


class PlateSetNotFoundError(AppException):
    pass


class UserAlreadyExistsError(AppException):
    """Raised during registration if the email is already taken."""
    pass


class WeakPasswordError(AppException):
    """Raised when a new password does not satisfy the password policy (see core.security)."""
    pass


class InvalidWorkoutStateError(AppException):
    """
    Raised when attempting an illegal action on a workout.
    Example: Inserting a workout exercise at an index past the end of the workout.
    """
    pass


class InvalidRepetitionCountError(AppException):
    """
    Raised when the set data of a workout exercise does not fit the exercise.
    Example: Sending weights for an exercise that does not track weights, or set lists of different lengths.
    """
    pass


class DatabaseTimeoutError(AppException):
    """Raised when no database connection is free within the pool timeout or the database is unreachable (503)."""
    pass

class ExerciseCreationError(AppException):
    pass

class ExerciseInUseError(AppException):
    """
    Raised when deleting an exercise that is part of a workout or workout scheme, or changing its tracked metrics while
    it is part of a workout.
    """
    pass

class EmailVerificationError(AppException):
    """Raised for an invalid or expired verification token, or a login before the email is verified."""
    pass

class EmailBannedError(AppException):
    """Raised for a signup, login or email change with an email on the list of banned emails (BannedEmail)."""
    pass

class DatabaseError(AppException):
    pass

class RelationshipNotFoundError(AppException):
    """Raised when a friend request, friendship or block entry between two users cannot be found."""
    pass

class InvalidUserActionError(AppException):
    """
    Raised when a user action is not allowed in the current state.
    Example: Sending a friend request to yourself or to a user you are already friends with.
    """
    pass

class ChatNotFoundError(AppException):
    pass

class MessageNotFoundError(AppException):
    pass

class PostNotFoundError(AppException):
    pass

class CommentNotFoundError(AppException):
    pass

class InvalidImageError(AppException):
    """Raised when an uploaded file is not a supported image (JPEG, PNG, WebP, HEIC/HEIF) or cannot be decoded."""
    pass

class ImageTooLargeError(AppException):
    """Raised when an uploaded image exceeds the maximum file size or pixel count."""
    pass

class ImageNotFoundError(AppException):
    pass

class AIConversationNotFoundError(AppException):
    pass

class AIServiceUnavailableError(AppException):
    """Raised when the Ollama server cannot be reached, times out or returns an unusable answer."""
    pass

class AIAnswerPendingError(AppException):
    """Raised when a message is sent to a conversation whose previous message is still being answered."""
    pass

class AIRateLimitError(AppException):
    """
    Raised when a user sent too many messages to the AI (see core.rate_limit.AI_MESSAGE_LIMITS). The message can be
    sent again after retry_after seconds, the response says so in its Retry-After header and its retry_after field.
    """
    def __init__(self, message: str, reason: ErrorReason, retry_after: int, **params: ParamValue):
        super().__init__(message, reason, **params)
        self.retry_after = retry_after

class SyncTimeExpiredError(AppException):
    """
    Raised by the delta endpoints for a last sync time older than DELTA_MAX_AGE (app.db.queries.sync). Rows deleted
    before it may already be removed for good, so the client has to load everything (e.g. GET /workouts) instead.
    """
    pass

class ObjectionableContentError(AppException):
    """Raised when a group chat message, a group name or a new username contains objectionable words (see core.content_filter)."""
    pass

class FeatureNotImplementedError(AppException):
    """Raised by endpoints that exist in the API but are not implemented yet, e.g. the OAuth sign-in."""
    pass
