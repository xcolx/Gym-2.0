"""The German texts, with the keys of en.py (see app.i18n)."""

NAME = "German"

MONTHS = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
]

DATE_FORMAT = "{day}. {month} {year}"

TEXTS: dict[str, str] = {
    "push.group": "Gruppe",
    "push.message.group_body": "{username}: {preview}",
    "push.friend_request.title": "Freundschaftsanfrage",
    "push.friend_request.body": "{username} möchte mit dir befreundet sein.",
    "push.friend_accepted.title": "Neuer Freund",
    "push.friend_accepted.body": "{username} hat deine Freundschaftsanfrage angenommen.",
    "push.group_added.body": "{username} hat dich zur Gruppe hinzugefügt.",
    "push.friend_workout.title": "{username} trainiert gerade",
    "push.friend_workout.body": "Perfekter Zeitpunkt für dein eigenes Training heute. Los geht's!",
    "push.workout_reminder.title": "Hast du vergessen, dein Training zu beenden?",
    "push.workout_reminder.body.one": "Du hast „{name}“ seit {count} Minute nicht geändert. Tippe, um es zu öffnen.",
    "push.workout_reminder.body.other": "Du hast „{name}“ seit {count} Minuten nicht geändert. Tippe, um es zu öffnen.",
}
