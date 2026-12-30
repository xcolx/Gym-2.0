import { t } from "@/lib/i18n";

// Port of ios/Gym 2.0/Core/Networking/APIErrorReason.swift

/** The params of an error reason, e.g. { max: 25 } */
export type ErrorParams = Record<string, string | number | boolean>;

function int(params: ErrorParams, key: string): number | null {
  const value = params[key];
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function text(params: ErrorParams, key: string): string | null {
  const value = params[key];
  return typeof value === "string" ? value : null;
}

/** "You can send 10 messages to Gym-AI per hour.", like core.rate_limit.take_ai_message */
function aiRateLimit(params: ErrorParams): string | null {
  const count = int(params, "count");
  const seconds = int(params, "seconds");
  if (count === null || seconds === null) return null;
  const periods: Record<string, () => string> = {
    seconds: () => (count === 1 ? t`every ${seconds} seconds` : t`per ${seconds} seconds`),
    minute: () => t`per minute`,
    hour: () => t`per hour`,
    day: () => t`per day`,
  };
  const period = periods[text(params, "period") ?? ""]?.();
  if (period === undefined) return null;
  return count === 1 ? t`You can send one message to Gym-AI ${period}.` : t`You can send ${count} messages to Gym-AI ${period}.`;
}

/**
 * The text of a reason of the backend's errors (ErrorReason in backend/app/core/errors.py) in the language of the app,
 * with the values of its params. Null for a reason this version doesn't know (yet), the error shows the English
 * "detail" of the backend then. error-reasons.test.ts checks that every reason of the backend has a text.
 */
export function reasonMessage(reason: string, params: ErrorParams = {}): string | null {
  switch (reason) {
    case "not_authenticated":
      return t`You're not logged in.`;
    case "session_expired":
      return t`Your session has expired. Please log in again.`;
    case "account_not_found":
      return t`Your account was not found. Please log in again.`;
    case "account_deleted":
      return t`This account was deleted.`;
    case "email_not_verified":
      return t`Your email address isn't verified yet. Please verify it before logging in.`;
    case "email_used_by_other_account":
      return t`This email address is already used by another account. Please change your email to a different one.`;
    case "email_banned":
      return t`This email address can't be used for a Gym 2.0 account.`;
    case "username_taken":
      return t`This username is already taken.`;
    case "invalid_credentials":
      return t`Invalid email or password.`;
    case "invalid_verification_link":
      return t`This verification link is invalid.`;
    case "invalid_verification_code":
      return t`This code is invalid. Please enter the code of the newest verification email.`;
    case "too_many_verification_codes":
      return t`Too many wrong codes. Please open the link of the email or request a new email with a new code.`;
    case "verification_link_expired":
      return t`This verification link has expired. Please request a new verification email.`;
    case "verification_link_expired_resent":
      return t`This verification link has expired. A new one has been sent to your email.`;
    case "verification_code_expired":
      return t`This code has expired. Please request a new verification email.`;
    case "verification_code_expired_resent":
      return t`This code has expired. A new one has been sent to your email.`;
    case "invalid_reset_link":
      return t`This password reset link is invalid or has expired. Please request a new one.`;
    case "password_length": {
      const min = int(params, "min");
      const max = int(params, "max");
      return min === null || max === null ? null : t`The password must have between ${min} and ${max} characters.`;
    }
    case "password_characters": {
      const count = int(params, "count");
      return count === null ? null : t`The password must contain at least ${count} of the following: lowercase letters, uppercase letters, digits, special characters.`;
    }
    case "signup_provider_unavailable": {
      const provider = text(params, "provider");
      return provider === null ? null : t`Signing up with ${provider} is not available yet.`;
    }
    case "login_provider_unavailable": {
      const provider = text(params, "provider");
      return provider === null ? null : t`Logging in with ${provider} is not available yet.`;
    }
    case "no_password":
      return t`This account uses an external sign-in provider and has no password.`;
    case "incorrect_current_password":
      return t`Your current password is incorrect.`;
    case "incorrect_password":
      return t`Incorrect password.`;
    case "no_pending_email_change":
      return t`There is no pending email change.`;
    case "accept_legal_documents":
      return t`Accept the terms of use or the privacy policy.`;
    case "setting_required":
      return t`This setting can't be empty.`;
    case "bodyweight_out_of_range":
      return t`The bodyweight must be between 0.01 and 999.99 kg.`;
    case "user_not_found":
      return t`This user doesn't exist.`;
    case "profile_not_accessible":
      return t`You can't see this user's profile.`;
    case "stats_not_visible":
      return t`This user doesn't share their stats with you.`;
    case "friend_request_to_yourself":
      return t`You can't send a friend request to yourself.`;
    case "friend_request_not_allowed":
      return t`You can't send this user a friend request.`;
    case "already_friends":
      return t`You are already friends with this user.`;
    case "friend_request_not_found":
      return t`This friend request doesn't exist anymore.`;
    case "friend_request_not_acceptable":
      return t`You can't accept this friend request.`;
    case "friendship_not_found":
      return t`You aren't friends with this user.`;
    case "block_yourself":
      return t`You can't block yourself.`;
    case "block_not_found":
      return t`This user isn't blocked.`;
    case "username_objectionable":
      return t`This username isn't allowed. Please choose another one.`;
    case "chat_not_found":
      return t`This chat doesn't exist anymore.`;
    case "chat_with_yourself":
      return t`You can't start a chat with yourself.`;
    case "chat_not_allowed":
      return t`You can't start a chat with this user.`;
    case "chat_only_with_friends":
      return t`You can only chat with friends.`;
    case "not_chat_member":
      return t`You are not a member of this chat.`;
    case "group_name_empty":
      return t`The group name can't be empty.`;
    case "group_name_too_long": {
      const max = int(params, "max");
      return max === null ? null : t`The group name can have at most ${max} characters.`;
    }
    case "group_name_objectionable":
      return t`This group name isn't allowed. Please choose another one.`;
    case "group_needs_member":
      return t`A private group needs at least one other member.`;
    case "group_needs_admin":
      return t`A group needs at least one admin. Make another member admin first.`;
    case "group_admins_only":
      return t`Only admins of the group can do that.`;
    case "group_update_empty":
      return t`Provide a new name or image.`;
    case "only_groups_have_name_and_image":
      return t`Only groups have a name and an image.`;
    case "only_groups_have_members":
      return t`Only groups have members that can be added, removed or made admins, and only groups can be made public.`;
    case "public_group_add_members":
      return t`Members can't be added to a public group, everyone can join it themselves.`;
    case "public_group_remove_members":
      return t`Members can't be removed from a public group.`;
    case "member_not_found":
      return t`This user isn't a member of the chat.`;
    case "message_not_found":
      return t`This message doesn't exist anymore.`;
    case "message_empty":
      return t`A message needs text or a photo.`;
    case "message_too_long": {
      const max = int(params, "max");
      return max === null ? null : t`A message can have at most ${max} characters.`;
    }
    case "message_objectionable":
      return t`Your message contains words that aren't allowed. See the Terms of Use at gym2.app/tos.`;
    case "location_incomplete":
      return t`A location needs both the latitude and the longitude.`;
    case "location_with_content":
      return t`A location can't be sent with text or a photo.`;
    case "delete_message_not_allowed":
      return t`You can only delete your own messages, or those of others in groups you're an admin of.`;
    case "post_not_found":
      return t`This post doesn't exist anymore.`;
    case "comment_not_found":
      return t`This comment doesn't exist anymore.`;
    case "report_yourself":
      return t`You can't report yourself.`;
    case "report_direct_chat":
      return t`Report the other user instead of the chat.`;
    case "report_own_message":
      return t`You can't report your own message.`;
    case "user_already_reported":
      return t`You already reported this user.`;
    case "group_already_reported":
      return t`You already reported this group.`;
    case "message_already_reported":
      return t`You already reported this message.`;
    case "report_reason_required":
      return t`Provide a reason for the report.`;
    case "report_one_target":
      return t`Report exactly one user, chat or message.`;
    case "exercise_not_found":
      return t`This exercise doesn't exist anymore.`;
    case "muscle_group_not_found":
      return t`This muscle group doesn't exist.`;
    case "equipment_not_found":
      return t`This equipment doesn't exist.`;
    case "muscles_not_found":
      return t`Some of the muscles don't exist.`;
    case "muscle_listed_twice":
      return t`A muscle can only be listed once, either as primary or as secondary muscle.`;
    case "exercise_needs_metric":
      return t`An exercise has to track at least one metric (reps, weights, time, intensity or distance).`;
    case "too_many_exercise_images": {
      const max = int(params, "max");
      return max === null ? null : t`An exercise can have at most ${max} images.`;
    }
    case "exercise_not_editable":
      return t`You can't change this exercise.`;
    case "exercise_in_workout":
      return t`The exercise can't be deleted because it is part of a workout.`;
    case "exercise_in_scheme":
      return t`The exercise can't be deleted because it is part of a workout scheme.`;
    case "exercise_metrics_in_use":
      return t`The tracked metrics of the exercise can't be changed because it is part of a workout.`;
    case "workout_not_found":
      return t`This workout doesn't exist anymore.`;
    case "workout_exercise_not_found":
      return t`This exercise of the workout doesn't exist anymore.`;
    case "workout_scheme_not_found":
      return t`This workout scheme doesn't exist anymore.`;
    case "too_many_workout_exercises": {
      const max = int(params, "max");
      return max === null ? null : t`A workout can have at most ${max} exercises.`;
    }
    case "index_out_of_range": {
      const max = int(params, "max");
      return max === null ? null : t`The position must be between 0 and ${max}.`;
    }
    case "exercise_indexes_invalid":
      return t`The positions of the exercises must be unique and consecutive, starting at 0.`;
    case "client_uuids_not_unique":
      return t`The exercises must have unique IDs.`;
    case "metric_not_tracked":
      return t`The exercise doesn't track one of the given values.`;
    case "set_lengths_differ":
      return t`Every value of an exercise must be given for every set.`;
    case "field_null":
      return t`A required value is missing.`;
    case "plate_set_not_found":
      return t`This plate set doesn't exist anymore.`;
    case "too_many_plate_sets": {
      const max = int(params, "max");
      return max === null ? null : t`You can have at most ${max} plate sets. Delete one to add another.`;
    }
    case "plate_weight_not_positive":
      return t`The weight of a plate must be above 0.`;
    case "plate_weight_twice":
      return t`Every weight can only be in a plate set once.`;
    case "image_not_found":
      return t`This image doesn't exist anymore.`;
    case "image_empty":
      return t`The image is empty.`;
    case "image_unsupported":
      return t`Unsupported or corrupt image. Allowed formats are JPEG, PNG, WebP and HEIC.`;
    case "image_too_large": {
      const max = int(params, "max");
      return max === null ? null : t`Images can't be larger than ${max} MB.`;
    }
    case "image_too_many_pixels": {
      const max = int(params, "max");
      return max === null ? null : t`Images can't have more than ${max} pixels.`;
    }
    case "image_objectionable":
      return t`This image isn't allowed. See the Terms of Use at gym2.app/tos.`;
    case "ai_conversation_not_found":
      return t`This conversation doesn't exist anymore.`;
    case "ai_title_empty":
      return t`The title can't be empty.`;
    case "ai_title_too_long": {
      const max = int(params, "max");
      return max === null ? null : t`The title can have at most ${max} characters.`;
    }
    case "ai_message_empty":
      return t`A message can't be empty.`;
    case "ai_message_too_long": {
      const max = int(params, "max");
      return max === null ? null : t`A message can have at most ${max} characters.`;
    }
    case "ai_unavailable":
      return t`Gym-AI is unavailable at the moment. Please try again later.`;
    case "ai_empty_answer":
      return t`Gym-AI gave an empty answer. Please try again.`;
    case "ai_answer_pending":
      return t`Gym-AI is still answering the previous message. Please wait for its answer.`;
    case "ai_rate_limit":
      return aiRateLimit(params);
    case "sync_time_expired": {
      const days = int(params, "days");
      return days === null ? null : t`The last sync is more than ${days} days ago.`;
    }
    case "database_busy":
      return t`The server is busy at the moment. Please try again.`;
    case "database_error":
      return t`Something went wrong on the server. Please try again.`;
    case "api_version_retired":
      return t`This version of Gym 2.0 is no longer supported. Please update the app.`;
    case "too_many_requests":
      return t`Too many requests. Please wait a moment and try again.`;
    case "text_empty":
      return t`A text can't be empty.`;
    case "text_too_long": {
      const max = int(params, "max");
      return max === null ? null : t`A text can have at most ${max} characters.`;
    }
    case "text_too_short": {
      const min = int(params, "min");
      return min === null ? null : t`A text must have at least ${min} characters.`;
    }
    case "invalid_email":
      return t`This email address is invalid.`;
    case "invalid_request":
      return t`The request was invalid.`;
    // of the web server itself (lib/backend-proxy.ts), not of the backend
    case "server_unreachable":
      return t`The server could not be reached.`;
    case "server_timeout":
      return t`The server didn't answer in time.`;
    default:
      return null;
  }
}
