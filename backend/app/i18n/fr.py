"""The French texts, with the keys of en.py (see app.i18n)."""

NAME = "French"

MONTHS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
]

DATE_FORMAT = "{day} {month} {year}"


def plural_category(count: int) -> str:
    """French uses the singular for 0 too: "0 minute", "1 minute", "2 minutes"."""
    return "one" if count in (0, 1) else "other"


TEXTS: dict[str, str] = {
    "push.group": "Groupe",
    "push.message.group_body": "{username}: {preview}",
    "push.friend_request.title": "Demande d’ami",
    "push.friend_request.body": "{username} souhaite devenir ton ami.",
    "push.friend_accepted.title": "Nouvel ami",
    "push.friend_accepted.body": "{username} a accepté ta demande d’ami.",
    "push.group_added.body": "{username} t’a ajouté au groupe.",
    "push.friend_workout.title": "{username} s’entraîne en ce moment",
    "push.friend_workout.body": "Le moment parfait pour faire ta propre séance aujourd’hui. C’est parti !",
    "push.workout_reminder.title": "As-tu oublié de terminer ta séance ?",
    "push.workout_reminder.body.one": "Tu n’as pas modifié « {name} » depuis {count} minute. Touche pour l’ouvrir.",
    "push.workout_reminder.body.other": "Tu n’as pas modifié « {name} » depuis {count} minutes. Touche pour l’ouvrir.",
}
