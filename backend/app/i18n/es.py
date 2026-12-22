"""The Spanish texts, with the keys of en.py (see app.i18n)."""

NAME = "Spanish"

MONTHS = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]

DATE_FORMAT = "{day} de {month} de {year}"

TEXTS: dict[str, str] = {
    "push.group": "Grupo",
    "push.message.group_body": "{username}: {preview}",
    "push.friend_request.title": "Solicitud de amistad",
    "push.friend_request.body": "{username} quiere agregarte a sus amigos.",
    "push.friend_accepted.title": "Nueva amistad",
    "push.friend_accepted.body": "{username} ha aceptado tu solicitud de amistad.",
    "push.group_added.body": "{username} te ha agregado al grupo.",
    "push.friend_workout.title": "{username} está entrenando",
    "push.friend_workout.body": "El momento perfecto para tu propio entrenamiento de hoy. ¡Vamos!",
    "push.workout_reminder.title": "¿Olvidaste terminar tu entrenamiento?",
    "push.workout_reminder.body.one": "No has cambiado “{name}” desde hace {count} minuto. Toca para abrirlo.",
    "push.workout_reminder.body.other": "No has cambiado “{name}” desde hace {count} minutos. Toca para abrirlo.",
}
