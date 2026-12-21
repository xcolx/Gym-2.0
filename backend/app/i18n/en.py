"""The English texts, the default and the template of every other language (see app.i18n)."""

# The name of the language in English, shown by the admin
NAME = "English"

MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

DATE_FORMAT = "{month} {day}, {year}"

TEXTS: dict[str, str] = {
    # The title of a group without a name
    "push.group": "Group",
    # A message in a group: the title is the group, the body starts with the sender
    "push.message.group_body": "{username}: {preview}",
    "push.friend_request.title": "Friend request",
    "push.friend_request.body": "{username} wants to be your friend.",
    "push.friend_accepted.title": "New friend",
    "push.friend_accepted.body": "{username} accepted your friend request.",
    "push.group_added.body": "{username} added you to the group.",
    "push.friend_workout.title": "{username} is working out",
    "push.friend_workout.body": "Perfect timing to get your own workout in today. Let's go!",
    "push.workout_reminder.title": "Did you forget to end your workout?",
    "push.workout_reminder.body.one": "You haven't changed “{name}” for {count} minute. Tap to open it.",
    "push.workout_reminder.body.other": "You haven't changed “{name}” for {count} minutes. Tap to open it.",
}
