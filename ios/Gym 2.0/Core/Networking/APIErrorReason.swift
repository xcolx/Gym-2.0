import Foundation

/// The texts of the reasons of the backend's errors (ErrorReason in backend/app/core/errors.py) in the language of the
/// app, with the values of their params. nil for a reason this version doesn't know (yet), the error shows the English
/// "detail" of the backend then. APIErrorReasonTests checks that every reason of the backend has a text.
enum APIErrorReason {
    static func message(for reason: String, params: [String: APIErrorBody.Param]) -> String? {
        switch reason {
        case "not_authenticated":
            return String(localized: "You're not logged in.")
        case "session_expired":
            return String(localized: "Your session has expired. Please log in again.")
        case "account_not_found":
            return String(localized: "Your account was not found. Please log in again.")
        case "account_deleted":
            return String(localized: "This account was deleted.")
        case "email_not_verified":
            return String(localized: "Your email address isn't verified yet. Please verify it before logging in.")
        case "email_used_by_other_account":
            return String(localized: "This email address is already used by another account. Please change your email to a different one.")
        case "email_banned":
            return String(localized: "This email address can't be used for a Gym 2.0 account.")
        case "username_taken":
            return String(localized: "This username is already taken.")
        case "invalid_credentials":
            return String(localized: "Invalid email or password.")
        case "invalid_verification_link":
            return String(localized: "This verification link is invalid.")
        case "invalid_verification_code":
            return String(localized: "This code is invalid. Please enter the code of the newest verification email.")
        case "too_many_verification_codes":
            return String(localized: "Too many wrong codes. Please open the link of the email or request a new email with a new code.")
        case "verification_link_expired":
            return String(localized: "This verification link has expired. Please request a new verification email.")
        case "verification_link_expired_resent":
            return String(localized: "This verification link has expired. A new one has been sent to your email.")
        case "verification_code_expired":
            return String(localized: "This code has expired. Please request a new verification email.")
        case "verification_code_expired_resent":
            return String(localized: "This code has expired. A new one has been sent to your email.")
        case "invalid_reset_link":
            return String(localized: "This password reset link is invalid or has expired. Please request a new one.")
        case "password_length":
            guard let min = params["min"]?.int, let max = params["max"]?.int else { return nil }
            return String(localized: "The password must have between \(min) and \(max) characters.")
        case "password_characters":
            guard let count = params["count"]?.int else { return nil }
            return String(localized: "The password must contain at least \(count) of the following: lowercase letters, uppercase letters, digits, special characters.")
        case "signup_provider_unavailable":
            guard let provider = params["provider"]?.text else { return nil }
            return String(localized: "Signing up with \(provider) is not available yet.")
        case "login_provider_unavailable":
            guard let provider = params["provider"]?.text else { return nil }
            return String(localized: "Logging in with \(provider) is not available yet.")
        case "no_password":
            return String(localized: "This account uses an external sign-in provider and has no password.")
        case "incorrect_current_password":
            return String(localized: "Your current password is incorrect.")
        case "incorrect_password":
            return String(localized: "Incorrect password.")
        case "no_pending_email_change":
            return String(localized: "There is no pending email change.")
        case "accept_legal_documents":
            return String(localized: "Accept the terms of use or the privacy policy.")
        case "setting_required":
            return String(localized: "This setting can't be empty.")
        case "bodyweight_out_of_range":
            return String(localized: "The bodyweight must be between 0.01 and 999.99 kg.")
        case "user_not_found":
            return String(localized: "This user doesn't exist.")
        case "profile_not_accessible":
            return String(localized: "You can't see this user's profile.")
        case "stats_not_visible":
            return String(localized: "This user doesn't share their stats with you.")
        case "friend_request_to_yourself":
            return String(localized: "You can't send a friend request to yourself.")
        case "friend_request_not_allowed":
            return String(localized: "You can't send this user a friend request.")
        case "already_friends":
            return String(localized: "You are already friends with this user.")
        case "friend_request_not_found":
            return String(localized: "This friend request doesn't exist anymore.")
        case "friend_request_not_acceptable":
            return String(localized: "You can't accept this friend request.")
        case "friendship_not_found":
            return String(localized: "You aren't friends with this user.")
        case "block_yourself":
            return String(localized: "You can't block yourself.")
        case "block_not_found":
            return String(localized: "This user isn't blocked.")
        case "username_objectionable":
            return String(localized: "This username isn't allowed. Please choose another one.")
        case "chat_not_found":
            return String(localized: "This chat doesn't exist anymore.")
        case "chat_with_yourself":
            return String(localized: "You can't start a chat with yourself.")
        case "chat_not_allowed":
            return String(localized: "You can't start a chat with this user.")
        case "chat_only_with_friends":
            return String(localized: "You can only chat with friends.")
        case "not_chat_member":
            return String(localized: "You are not a member of this chat.")
        case "group_name_empty":
            return String(localized: "The group name can't be empty.")
        case "group_name_too_long":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "The group name can have at most \(max) characters.")
        case "group_name_objectionable":
            return String(localized: "This group name isn't allowed. Please choose another one.")
        case "group_needs_member":
            return String(localized: "A private group needs at least one other member.")
        case "group_needs_admin":
            return String(localized: "A group needs at least one admin. Make another member admin first.")
        case "group_admins_only":
            return String(localized: "Only admins of the group can do that.")
        case "group_update_empty":
            return String(localized: "Provide a new name or image.")
        case "only_groups_have_name_and_image":
            return String(localized: "Only groups have a name and an image.")
        case "only_groups_have_members":
            return String(localized: "Only groups have members that can be added, removed or made admins, and only groups can be made public.")
        case "public_group_add_members":
            return String(localized: "Members can't be added to a public group, everyone can join it themselves.")
        case "public_group_remove_members":
            return String(localized: "Members can't be removed from a public group.")
        case "member_not_found":
            return String(localized: "This user isn't a member of the chat.")
        case "message_not_found":
            return String(localized: "This message doesn't exist anymore.")
        case "message_empty":
            return String(localized: "A message needs text or a photo.")
        case "message_too_long":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "A message can have at most \(max) characters.")
        case "message_objectionable":
            return String(localized: "Your message contains words that aren't allowed. See the Terms of Use at gym2.app/tos.")
        case "location_incomplete":
            return String(localized: "A location needs both the latitude and the longitude.")
        case "location_with_content":
            return String(localized: "A location can't be sent with text or a photo.")
        case "delete_message_not_allowed":
            return String(localized: "You can only delete your own messages, or those of others in groups you're an admin of.")
        case "post_not_found":
            return String(localized: "This post doesn't exist anymore.")
        case "comment_not_found":
            return String(localized: "This comment doesn't exist anymore.")
        case "report_yourself":
            return String(localized: "You can't report yourself.")
        case "report_direct_chat":
            return String(localized: "Report the other user instead of the chat.")
        case "report_own_message":
            return String(localized: "You can't report your own message.")
        case "user_already_reported":
            return String(localized: "You already reported this user.")
        case "group_already_reported":
            return String(localized: "You already reported this group.")
        case "message_already_reported":
            return String(localized: "You already reported this message.")
        case "report_reason_required":
            return String(localized: "Provide a reason for the report.")
        case "report_one_target":
            return String(localized: "Report exactly one user, chat or message.")
        case "exercise_not_found":
            return String(localized: "This exercise doesn't exist anymore.")
        case "muscle_group_not_found":
            return String(localized: "This muscle group doesn't exist.")
        case "equipment_not_found":
            return String(localized: "This equipment doesn't exist.")
        case "muscles_not_found":
            return String(localized: "Some of the muscles don't exist.")
        case "muscle_listed_twice":
            return String(localized: "A muscle can only be listed once, either as primary or as secondary muscle.")
        case "exercise_needs_metric":
            return String(localized: "An exercise has to track at least one metric (reps, weights, time, intensity or distance).")
        case "too_many_exercise_images":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "An exercise can have at most \(max) images.")
        case "exercise_not_editable":
            return String(localized: "You can't change this exercise.")
        case "exercise_in_workout":
            return String(localized: "The exercise can't be deleted because it is part of a workout.")
        case "exercise_in_scheme":
            return String(localized: "The exercise can't be deleted because it is part of a workout scheme.")
        case "exercise_metrics_in_use":
            return String(localized: "The tracked metrics of the exercise can't be changed because it is part of a workout.")
        case "workout_not_found":
            return String(localized: "This workout doesn't exist anymore.")
        case "workout_exercise_not_found":
            return String(localized: "This exercise of the workout doesn't exist anymore.")
        case "workout_scheme_not_found":
            return String(localized: "This workout scheme doesn't exist anymore.")
        case "too_many_workout_exercises":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "A workout can have at most \(max) exercises.")
        case "index_out_of_range":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "The position must be between 0 and \(max).")
        case "exercise_indexes_invalid":
            return String(localized: "The positions of the exercises must be unique and consecutive, starting at 0.")
        case "client_uuids_not_unique":
            return String(localized: "The exercises must have unique IDs.")
        case "metric_not_tracked":
            return String(localized: "The exercise doesn't track one of the given values.")
        case "set_lengths_differ":
            return String(localized: "Every value of an exercise must be given for every set.")
        case "field_null":
            return String(localized: "A required value is missing.")
        case "plate_set_not_found":
            return String(localized: "This plate set doesn't exist anymore.")
        case "too_many_plate_sets":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "You can have at most \(max) plate sets. Delete one to add another.")
        case "plate_weight_not_positive":
            return String(localized: "The weight of a plate must be above 0.")
        case "plate_weight_twice":
            return String(localized: "Every weight can only be in a plate set once.")
        case "image_not_found":
            return String(localized: "This image doesn't exist anymore.")
        case "image_empty":
            return String(localized: "The image is empty.")
        case "image_unsupported":
            return String(localized: "Unsupported or corrupt image. Allowed formats are JPEG, PNG, WebP and HEIC.")
        case "image_too_large":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "Images can't be larger than \(max) MB.")
        case "image_too_many_pixels":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "Images can't have more than \(max) pixels.")
        case "image_objectionable":
            return String(localized: "This image isn't allowed. See the Terms of Use at gym2.app/tos.")
        case "ai_conversation_not_found":
            return String(localized: "This conversation doesn't exist anymore.")
        case "ai_title_empty":
            return String(localized: "The title can't be empty.")
        case "ai_title_too_long":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "The title can have at most \(max) characters.")
        case "ai_message_empty":
            return String(localized: "A message can't be empty.")
        case "ai_message_too_long":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "A message can have at most \(max) characters.")
        case "ai_unavailable":
            return String(localized: "Gym-AI is unavailable at the moment. Please try again later.")
        case "ai_empty_answer":
            return String(localized: "Gym-AI gave an empty answer. Please try again.")
        case "ai_answer_pending":
            return String(localized: "Gym-AI is still answering the previous message. Please wait for its answer.")
        case "ai_rate_limit":
            return aiRateLimit(params)
        case "sync_time_expired":
            guard let days = params["days"]?.int else { return nil }
            return String(localized: "The last sync is more than \(days) days ago.")
        case "database_busy":
            return String(localized: "The server is busy at the moment. Please try again.")
        case "database_error":
            return String(localized: "Something went wrong on the server. Please try again.")
        case "api_version_retired":
            return String(localized: "This version of Gym 2.0 is no longer supported. Please update the app.")
        case "too_many_requests":
            return String(localized: "Too many requests. Please wait a moment and try again.")
        case "text_empty":
            return String(localized: "A text can't be empty.")
        case "text_too_long":
            guard let max = params["max"]?.int else { return nil }
            return String(localized: "A text can have at most \(max) characters.")
        case "text_too_short":
            guard let min = params["min"]?.int else { return nil }
            return String(localized: "A text must have at least \(min) characters.")
        case "invalid_email":
            return String(localized: "This email address is invalid.")
        case "invalid_request":
            return String(localized: "The request was invalid.")
        default:
            return nil
        }
    }

    /// "You can send 10 messages to Gym-AI per hour.", like core.rate_limit.take_ai_message
    private static func aiRateLimit(_ params: [String: APIErrorBody.Param]) -> String? {
        guard let count = params["count"]?.int, let seconds = params["seconds"]?.int else { return nil }
        let period: String
        switch params["period"]?.text {
        case "seconds" where count == 1: period = String(localized: "every \(seconds) seconds")
        case "seconds": period = String(localized: "per \(seconds) seconds")
        case "minute": period = String(localized: "per minute")
        case "hour": period = String(localized: "per hour")
        case "day": period = String(localized: "per day")
        default: return nil
        }
        if count == 1 {
            return String(localized: "You can send one message to Gym-AI \(period).")
        }
        return String(localized: "You can send \(count) messages to Gym-AI \(period).")
    }
}
