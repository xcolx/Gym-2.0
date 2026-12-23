"""The Arabic texts, with the keys of en.py (see app.i18n)."""

NAME = "Arabic"

MONTHS = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
]

DATE_FORMAT = "{day} {month} {year}"


def plural_category(count: int) -> str:
    """Arabic has all six categories of the CLDR: 0, 1, 2, 3-10 ("few"), 11-99 ("many") and e.g. 100-102 ("other")."""
    if count in (0, 1, 2):
        return ("zero", "one", "two")[count]
    if 3 <= count % 100 <= 10:
        return "few"
    return "many" if count % 100 >= 11 else "other"


TEXTS: dict[str, str] = {
    "push.group": "مجموعة",
    "push.message.group_body": "{username}: {preview}",
    "push.friend_request.title": "طلب صداقة",
    "push.friend_request.body": "يريد {username} أن يصبح صديقك.",
    "push.friend_accepted.title": "صديق جديد",
    "push.friend_accepted.body": "قبِل {username} طلب صداقتك.",
    "push.group_added.body": "أضافك {username} إلى المجموعة.",
    "push.friend_workout.title": "{username} يتدرب الآن",
    "push.friend_workout.body": "التوقيت المثالي لتنجز جلسة تدريبك اليوم أيضًا. هيا بنا!",
    "push.workout_reminder.title": "هل نسيت إنهاء جلسة تدريبك؟",
    "push.workout_reminder.body.zero": "لم تغيّر «{name}» منذ {count} دقيقة. المس لفتحها.",
    "push.workout_reminder.body.one": "لم تغيّر «{name}» منذ دقيقة واحدة. المس لفتحها.",
    "push.workout_reminder.body.two": "لم تغيّر «{name}» منذ دقيقتين. المس لفتحها.",
    "push.workout_reminder.body.few": "لم تغيّر «{name}» منذ {count} دقائق. المس لفتحها.",
    "push.workout_reminder.body.many": "لم تغيّر «{name}» منذ {count} دقيقة. المس لفتحها.",
    "push.workout_reminder.body.other": "لم تغيّر «{name}» منذ {count} دقيقة. المس لفتحها.",
}
