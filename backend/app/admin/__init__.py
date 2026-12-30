from app.admin.dashboard import GymAdmin
from app.admin.errors import ErrorsView
from app.admin.image_moderation import ImagesView
from app.admin.traffic import TrafficView
from app.admin.translations import (
    EquipmentTranslationAdmin,
    ExerciseTranslationAdmin,
    MuscleGroupTranslationAdmin,
    MuscleTranslationAdmin,
    TranslationsView,
)
from app.admin.views import (
    AIConversationAdmin,
    AIMessageAdmin,
    AppErrorAdmin,
    BannedEmailAdmin,
    BlockedUserAdmin,
    ChatAdmin,
    ChatUserAdmin,
    EquipmentAdmin,
    ExerciseAdmin,
    ExerciseLikeAdmin,
    ExerciseMuscleAdmin,
    ExerciseNoteAdmin,
    FriendAdmin,
    FriendRequestAdmin,
    MessageAdmin,
    MuscleAdmin,
    MuscleGroupAdmin,
    NotificationPreferencesAdmin,
    PlateSetAdmin,
    PostCommentAdmin,
    PostCongratsAdmin,
    PrivacyPreferencesAdmin,
    PushFriendRequestNoticeAdmin,
    PushFriendWorkoutNoticeAdmin,
    PushOutboxAdmin,
    PushSubscriptionAdmin,
    ReportAdmin,
    RequestStatAdmin,
    SessionAdmin,
    UserAdmin,
    UserPlateSetAdmin,
    WorkoutAdmin,
    WorkoutExerciseAdmin,
    WorkoutSchemeAdmin,
    WorkoutSchemeExerciseAdmin,
)

__all__ = ["GymAdmin", "all_admin_views"]

all_admin_views = [
    EquipmentAdmin, MuscleGroupAdmin, MuscleAdmin, ExerciseAdmin, ExerciseMuscleAdmin, ExerciseLikeAdmin, ExerciseNoteAdmin,
    UserAdmin, SessionAdmin, NotificationPreferencesAdmin, PrivacyPreferencesAdmin, FriendAdmin, FriendRequestAdmin,
    BlockedUserAdmin, ReportAdmin, BannedEmailAdmin,
    WorkoutAdmin, WorkoutExerciseAdmin, PostCongratsAdmin, PostCommentAdmin, WorkoutSchemeAdmin, WorkoutSchemeExerciseAdmin, PlateSetAdmin, UserPlateSetAdmin,
    ChatAdmin, ChatUserAdmin, MessageAdmin, AIConversationAdmin, AIMessageAdmin,
    PushSubscriptionAdmin, PushOutboxAdmin, PushFriendRequestNoticeAdmin, PushFriendWorkoutNoticeAdmin,
    EquipmentTranslationAdmin, MuscleGroupTranslationAdmin, MuscleTranslationAdmin, ExerciseTranslationAdmin,
    RequestStatAdmin, AppErrorAdmin,
    # The pages with their own UI come after all raw tables
    ImagesView, TranslationsView, TrafficView, ErrorsView,
]
