from datetime import date, datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import (
    BIGINT,
    CHAR,
    Boolean,
    Date,
    DateTime,
    Double,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, INET, JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class ExerciseMuscle(Base):
    __tablename__ = "exercise_muscles"
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id", ondelete="CASCADE"), primary_key=True)
    muscle_id: Mapped[int] = mapped_column(ForeignKey("muscle.id"), primary_key=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False)

    exercise: Mapped["Exercise"] = relationship(
        "Exercise",
        back_populates="exercise_muscles"
    )

class ExerciseLike(Base):
    """Whether a user likes (True) or dislikes (False) an exercise. No row means neutral."""
    __tablename__ = "exercise_like"
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    like: Mapped[bool] = mapped_column(Boolean, nullable=False)

class ExerciseNote(Base):
    """The note of a user on an exercise, e.g. the settings of the machine. No row means no note."""
    __tablename__ = "exercise_note"
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    note: Mapped[str] = mapped_column(Text, nullable=False)

class ChatUser(Base):
    __tablename__ = "chat_user"
    chat_id: Mapped[int] = mapped_column(ForeignKey("chat.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    last_read_message_id: Mapped[int] = mapped_column(BIGINT, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Whether the member is an admin of the group chat, None for direct chats
    admin: Mapped[bool | None] = mapped_column(Boolean)
    # A muted chat sends the member no push notifications of its messages
    muted: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")


class User(Base):
    __tablename__ = "user"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_name: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    # The requested new email, which only replaces email once it is verified
    email_change: Mapped[str | None] = mapped_column(String(255))
    profile_image_url: Mapped[str | None] = mapped_column(String(64))
    profile_icon_url: Mapped[str | None] = mapped_column(String(64))
    bodyweight: Mapped[float | None] = mapped_column(Numeric(5, 2))
    scheme_color: Mapped[str | None] = mapped_column(String(7))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    failed_login_attempts: Mapped[int | None] = mapped_column(Integer, default=0)
    pw_hash: Mapped[str | None] = mapped_column(String(255))
    pw_reset_token: Mapped[str | None] = mapped_column(String(255))
    pw_reset_expire: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    oauth_provider: Mapped[str | None] = mapped_column(String(20))
    oauth_id: Mapped[str | None] = mapped_column(String(255))
    updated_username_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_image_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_bodyweight_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_pw_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    uses_ios: Mapped[bool] = mapped_column(Boolean, nullable=False)
    uses_web: Mapped[bool] = mapped_column(Boolean, nullable=False)
    weight_unit: Mapped[int] = mapped_column(Integer, nullable=False)
    distance_unit: Mapped[int] = mapped_column(Integer, nullable=False)
    # The days in which the user trains every muscle once, which Home shows (V9__add_training_cycle_days.sql)
    training_cycle_days: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default="3")
    # The language of push notifications and emails, ISO 639-1, NULL is English
    # (V16__default_user_language_to_english.sql, app.i18n)
    language: Mapped[str | None] = mapped_column(String(2), server_default="en")
    # The language of the exercise catalog the server delivers, ISO 639-1 (V18__add_user_data_language.sql)
    data_language: Mapped[str] = mapped_column(String(2), nullable=False, server_default="en")
    # Whether the user finished or skipped the welcome tutorial of the apps (V19__add_user_tutorial_seen.sql)
    tutorial_seen: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    # The IANA time zone of the user's device, for the user's "today" (V11__add_friend_workout_notifications.sql)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, server_default="Europe/Zurich")
    active: Mapped[bool] = mapped_column(Boolean, nullable=False)
    email_verify_token: Mapped[str | None] = mapped_column(String(255))
    email_verify_expire: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The keyed hash of the 6-digit code of a signup's verification email and the wrong codes entered since it was
    # issued (V12__add_email_verify_code.sql). It expires with the link (email_verify_expire).
    email_verify_code: Mapped[str | None] = mapped_column(String(64))
    email_verify_code_attempts: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default="0")
    # When the user last accepted the terms of use and the privacy policy, None if it isn't recorded (app/core/legal.py)
    accepted_tos: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    accepted_privacy: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    workouts: Mapped[list["Workout"]] = relationship(back_populates="user")

class Friend(Base):
    __tablename__ = "friend"
    user_id_1: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    user_id_2: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    since: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

class FriendRequest(Base):
    __tablename__ = "friend_request"
    sender_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    receiver_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted: Mapped[bool | None] = mapped_column(Boolean)

class BlockedUser(Base):
    __tablename__ = "blocked_users"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    blocked_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    since: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

class Report(Base):
    """
    A report of exactly one user, chat or message, with a copy of the reported content (the images are copies owned by
    the report). The reference is set to NULL once the reported row is removed for good, the copy stays.
    reported_user_id identifies the reported user also for a report of a message (V13__report_the_reported_user_and_
    ban_emails.sql): the copied username is only what the content showed, its user can change it and someone else can
    take it. A report of a user references no chat or message.
    """
    __tablename__ = "report"
    id: Mapped[int] = mapped_column(primary_key=True)
    # The user who sent the report. None only for the automatic reports of NudeNet (core.nudity_filter) and the word
    # filter (core.content_filter).
    reporter_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    # The reported user, the sender of a reported message or the uploader of an automatic report. None only for the
    # reports of group chats by users, and once the user is removed for good.
    reported_user_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    reported_chat_id: Mapped[int | None] = mapped_column(ForeignKey("chat.id", ondelete="SET NULL"))
    reported_message_id: Mapped[int | None] = mapped_column(BIGINT, ForeignKey("message.id", ondelete="SET NULL"))
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    user_name: Mapped[str | None] = mapped_column(String(20))
    profile_image: Mapped[str | None] = mapped_column(String(64))
    chat_name: Mapped[str | None] = mapped_column(String(25))
    chat_image: Mapped[str | None] = mapped_column(String(64))
    message_text: Mapped[str | None] = mapped_column(Text)
    message_image: Mapped[str | None] = mapped_column(String(64))

class BannedEmail(Base):
    """An email that can't be used for an account, see auth_service.check_email_not_banned. Lowercase like User.email."""
    __tablename__ = "banned_email"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class Equipment(Base):
    __tablename__ = "equipment"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)

    translations: Mapped[list["EquipmentTranslation"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)

class MuscleGroup(Base):
    __tablename__ = "musclegroup"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)

    translations: Mapped[list["MuscleGroupTranslation"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)

class Muscle(Base):
    __tablename__ = "muscle"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(25), unique=True, nullable=False)
    image_url: Mapped[str] = mapped_column(String(64), nullable=False)

    translations: Mapped[list["MuscleTranslation"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)

class Exercise(Base):
    __tablename__ = "exercise"
    id: Mapped[int] = mapped_column(primary_key=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    aliases: Mapped[list[str]] = mapped_column(ARRAY(String(50)), nullable=False, server_default="{}")
    image_urls: Mapped[list[str]] = mapped_column(ARRAY(String(64)), nullable=False, server_default="{}")
    muscle_group_id: Mapped[int] = mapped_column(ForeignKey("musclegroup.id"), nullable=False)
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipment.id"), nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    reps: Mapped[bool] = mapped_column(Boolean, nullable=False)
    weights: Mapped[bool] = mapped_column(Boolean, nullable=False)
    time: Mapped[bool] = mapped_column(Boolean, nullable=False)
    intensity: Mapped[bool] = mapped_column(Boolean, nullable=False)
    distance: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    exercise_muscles: Mapped[list["ExerciseMuscle"]] = relationship(
        "ExerciseMuscle",
        back_populates="exercise"
    )
    translations: Mapped[list["ExerciseTranslation"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)

# The names of the reference data and the verified exercises in other languages than English, whose rows stay the
# English source: a missing translation shows the English text (V17__add_reference_data_translations.sql)

class _Translation:
    if TYPE_CHECKING:
        # Mapped by the subclasses, not by this mixin
        language: str
        name: str

    def __str__(self) -> str:
        # Shown by the admin on the details page of the English row
        return f"{self.language}: {self.name}"

class EquipmentTranslation(_Translation, Base):
    __tablename__ = "equipment_translations"
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipment.id", ondelete="CASCADE"), primary_key=True)
    # ISO 639-1, never "en"
    language: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(20), nullable=False)

class MuscleGroupTranslation(_Translation, Base):
    __tablename__ = "muscle_group_translations"
    muscle_group_id: Mapped[int] = mapped_column(ForeignKey("musclegroup.id", ondelete="CASCADE"), primary_key=True)
    language: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(20), nullable=False)

class MuscleTranslation(_Translation, Base):
    __tablename__ = "muscle_translations"
    muscle_id: Mapped[int] = mapped_column(ForeignKey("muscle.id", ondelete="CASCADE"), primary_key=True)
    language: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(25), nullable=False)

class ExerciseTranslation(_Translation, Base):
    """Without a description the English one is shown, the English aliases are searched too."""
    __tablename__ = "exercise_translations"
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id", ondelete="CASCADE"), primary_key=True)
    language: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    aliases: Mapped[list[str]] = mapped_column(ARRAY(String(50)), nullable=False, server_default="{}")
    # Earlier than exercise.updated_at: the exercise changed after it was translated
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

class Workout(Base):
    __tablename__ = "workout"
    id: Mapped[int] = mapped_column(primary_key=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(25), nullable=False)
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration: Mapped[int] = mapped_column(Integer, nullable=False)
    in_progress: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # Whether the push worker told the friends about it (or decided not to), see push_service.announce_workouts
    announced: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    # The user's last change while it is in progress, see workout_service._note_change
    last_change: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Whether the push worker reminded the user to end it since the last change, see push_service.remind_inactive_workouts
    inactivity_reminded: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    notes: Mapped[str | None] = mapped_column(Text)
    # Whether the friends see it in the feed, see post_service
    post: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped["User"] = relationship(back_populates="workouts")
    exercises: Mapped[list["WorkoutExercise"]] = relationship(
        "WorkoutExercise",
        cascade="all, delete-orphan",
        order_by="WorkoutExercise.index"
    )

class WorkoutExercise(Base):
    __tablename__ = "workout_exercise"
    id: Mapped[int] = mapped_column(primary_key=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    workout_id: Mapped[int] = mapped_column(ForeignKey("workout.id", ondelete="CASCADE"), nullable=False)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id"), nullable=False)
    unilateral: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # One value per set, None inside an array if it wasn't entered. The array is None if the exercise doesn't track it.
    reps: Mapped[list[int | None] | None] = mapped_column(ARRAY(Integer), nullable=True)
    weights: Mapped[list[float | None] | None] = mapped_column(ARRAY(Numeric(6, 2)), nullable=True)
    time: Mapped[list[int | None] | None] = mapped_column(ARRAY(Integer), nullable=True)
    intensity: Mapped[list[float | None] | None] = mapped_column(ARRAY(Numeric(6, 2)), nullable=True)
    distance: Mapped[list[float | None] | None] = mapped_column(ARRAY(Numeric(9, 3)), nullable=True)
    index: Mapped[int] = mapped_column(Integer, nullable=False)

    workout: Mapped["Workout"] = relationship("Workout", back_populates="exercises")

class PostCongrats(Base):
    """A user who congratulated on a posted workout."""
    __tablename__ = "post_congrats"
    workout_id: Mapped[int] = mapped_column(ForeignKey("workout.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)

class PostComment(Base):
    """A comment on a posted workout."""
    __tablename__ = "post_comments"
    id: Mapped[int] = mapped_column(primary_key=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    workout_id: Mapped[int] = mapped_column(ForeignKey("workout.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

class WorkoutScheme(Base):
    __tablename__ = "workout_scheme"
    id: Mapped[int] = mapped_column(primary_key=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(25), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_performed: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    exercises: Mapped[list["WorkoutSchemeExercise"]] = relationship(
        "WorkoutSchemeExercise",
        cascade="all, delete-orphan",
        order_by="WorkoutSchemeExercise.index"
    )

class PlateSet(Base):
    """
    A barbell of the plate calculator: the weight of the bar (deadweight, kg) and the plates that can be loaded onto it,
    a JSON list of {"color": "#RRGGBB", "weight": kg, "count": both sides}. Public sets have no user and are shown to
    everyone.
    """
    __tablename__ = "plate_sets"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(String(25), nullable=False)
    deadweight: Mapped[float] = mapped_column(Numeric(6, 3), nullable=False)
    plates: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    public: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

class UserPlateSet(Base):
    """The plate set a user selected for the plate calculator. No row for the default, the first public set."""
    __tablename__ = "user_plate_set"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    plate_set_id: Mapped[int] = mapped_column(ForeignKey("plate_sets.id", ondelete="CASCADE"), nullable=False, index=True)

class WorkoutSchemeExercise(Base):
    __tablename__ = "workout_scheme_exercise"
    id: Mapped[int] = mapped_column(primary_key=True)
    workout_scheme_id: Mapped[int] = mapped_column(ForeignKey("workout_scheme.id", ondelete="CASCADE"), nullable=False)
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercise.id"), nullable=False)
    index: Mapped[int] = mapped_column(Integer, nullable=False)

class Chat(Base):
    __tablename__ = "chat"
    id: Mapped[int] = mapped_column(primary_key=True)
    group_chat: Mapped[bool] = mapped_column(Boolean, nullable=False)
    name: Mapped[str | None] = mapped_column(String(25))
    image_url: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    public: Mapped[bool] = mapped_column(Boolean, nullable=False)
    latest_message_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    latest_message_preview: Mapped[str | None] = mapped_column(String(50))
    latest_message_sender_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    name_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    name_updated_by: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    image_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    image_updated_by: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    public_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    public_updated_by: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

class Message(Base):
    __tablename__ = "message"
    id: Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    sender_id: Mapped[int | None] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"))
    chat_id: Mapped[int] = mapped_column(ForeignKey("chat.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    content: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(64))
    latitude: Mapped[float | None] = mapped_column(Double)
    longitude: Mapped[float | None] = mapped_column(Double)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

class AIConversation(Base):
    __tablename__ = "ai_conversation"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str | None] = mapped_column(String(50))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

class AIMessage(Base):
    __tablename__ = "ai_message"
    id: Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    client_uuid: Mapped[UUID | None] = mapped_column(PG_UUID(as_uuid=True))
    conversation_id: Mapped[int] = mapped_column(ForeignKey("ai_conversation.id", ondelete="CASCADE"), nullable=False)
    role: Mapped[str] = mapped_column(String(9), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

class Session(Base):
    __tablename__ = "session"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    session_token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    agent: Mapped[str] = mapped_column(String(255), nullable=False)
    ip_address: Mapped[str | None] = mapped_column(INET)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_active_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class PushSubscription(Base):
    """
    A device (APNs token of the iOS app) or browser (Web Push subscription) that receives the push notifications of a
    user. Removed with the session that registered it, so logging out stops the notifications to the device.
    """
    __tablename__ = "push_subscription"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    session_id: Mapped[int] = mapped_column(ForeignKey("session.id", ondelete="CASCADE"), nullable=False)
    platform: Mapped[str] = mapped_column(String(5), nullable=False)  # "apns" or "web"
    # APNs: the device token and whether it is from a development build (sandbox)
    apns_token: Mapped[str | None] = mapped_column(String(200), unique=True)
    apns_sandbox: Mapped[bool | None] = mapped_column(Boolean)
    # Web Push: the endpoint of the push service and the keys of the payload encryption
    web_endpoint: Mapped[str | None] = mapped_column(Text, unique=True)
    web_p256dh: Mapped[str | None] = mapped_column(String(100))
    web_auth: Mapped[str | None] = mapped_column(String(50))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class PushOutbox(Base):
    """A push notification waiting to be sent to one subscription, sent and deleted by the push worker."""
    __tablename__ = "push_outbox"
    id: Mapped[int] = mapped_column(BIGINT, primary_key=True)
    subscription_id: Mapped[int] = mapped_column(
        ForeignKey("push_subscription.id", ondelete="CASCADE"), nullable=False
    )
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    attempts: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default="0")
    next_attempt_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class PushFriendRequestNotice(Base):
    """When a friend request of the sender last notified the receiver, see push_service.notify_friend_request."""
    __tablename__ = "push_friend_request_notice"
    sender_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    receiver_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    notified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class NotificationPreferences(Base):
    """Which push notifications the user gets. No row while the user didn't change any of them: everything is on."""
    __tablename__ = "notification_preferences"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    # Friend requests and their acceptance
    friend_requests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # Chat messages and being added to a group
    messages: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # A friend is working out
    friend_workouts: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # The reminder to end a workout without a change for 20 minutes
    workout_reminders: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")


class PrivacyPreferences(Base):
    """What the user shares with others. No row while the user didn't change any of them: the defaults apply."""
    __tablename__ = "privacy_preferences"
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    # The friends are told when the user works out
    share_workouts: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="true")
    # Who can see the totals of the user's workouts: no_one, friends or everyone (V20__add_share_stats.sql)
    share_stats: Mapped[str] = mapped_column(String(10), nullable=False, server_default="friends")
    # The apps post every workout the user ends without asking (V22__add_workout_posts.sql)
    auto_post: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")


class PushFriendWorkoutNotice(Base):
    """
    A notification to the recipient that the friend is working out, on the day in the recipient's time zone. Limits them
    to one per friend and three in all a day, see push_service.announce_workouts.
    """
    __tablename__ = "push_friend_workout_notice"
    recipient_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    friend_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), primary_key=True, index=True)
    notified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class RequestStat(Base):
    """The requests the API answered in one hour with the same route, method, status, API version and platform."""
    __tablename__ = "request_stats"
    hour: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    route: Mapped[str] = mapped_column(String(255), primary_key=True)
    method: Mapped[str] = mapped_column(String(10), primary_key=True)
    status: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    api_version: Mapped[str] = mapped_column(String(10), primary_key=True)
    platform: Mapped[str] = mapped_column(String(5), primary_key=True)
    requests: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_ms_sum: Mapped[int] = mapped_column(BIGINT, nullable=False)
    duration_ms_max: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_buckets: Mapped[list[int]] = mapped_column(ARRAY(Integer), nullable=False)


class AppError(Base):
    """An error of the backend or its jobs with how often it happened, see app/core/error_log.py."""
    __tablename__ = "app_errors"
    fingerprint: Mapped[str] = mapped_column(CHAR(64), primary_key=True)
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    message: Mapped[str] = mapped_column(String(255), nullable=False)
    error: Mapped[str] = mapped_column(String(1000), nullable=False)
    method: Mapped[str] = mapped_column(String(10), nullable=False)
    route: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[int | None] = mapped_column(SmallInteger)
    traceback: Mapped[str] = mapped_column(Text, nullable=False)
    platforms: Mapped[list[str]] = mapped_column(ARRAY(String(5)), nullable=False)
    count: Mapped[int] = mapped_column(Integer, nullable=False)
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
