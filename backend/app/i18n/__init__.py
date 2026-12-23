"""
The texts the server sends to users in their language (user.language): the push notifications (push_service) and the
dates of the emails, whose texts are in the mailserver (infra/mailserver/emails). The messages of the API responses
stay English, the apps show their own texts.

Every language is a module with its NAME, the same TEXTS keys as en.py and the names of the months. A key missing in a language
and a language without a module fall back to English (DEFAULT_LANGUAGE), so the apps can send any language. To add a
language, copy en.py, translate it and add it to LANGUAGES; tests/test_i18n.py checks that every language has every key
with the same placeholders.

The texts are str.format templates with named placeholders ("{username} accepted your friend request."). Plurals have
a key per CLDR category, "<key>.one" and "<key>.other" (and e.g. ".few" for languages that have it), picked by
translate_plural.
"""

from datetime import date
from types import ModuleType

from app.i18n import ar, de, en, es, fr

DEFAULT_LANGUAGE = "en"

LANGUAGES: dict[str, ModuleType] = {"en": en, "de": de, "es": es, "fr": fr, "ar": ar}

# The languages the exercise catalog is translated into in the admin (app/admin/translations.py), English is the source
TRANSLATED_LANGUAGES = [language for language in LANGUAGES if language != DEFAULT_LANGUAGE]


def catalog_language(data_language: str) -> str:
    """
    The language the exercise catalog is delivered in for a user's data_language: English if it isn't translated into
    it (yet), e.g. "it".
    """
    return data_language if data_language in TRANSLATED_LANGUAGES else DEFAULT_LANGUAGE


def language_name(language: str) -> str:
    """The name of the language in English, e.g. "German"."""
    return str(LANGUAGES[language].NAME)


def resolve_language(language: str | None) -> str:
    """The language the texts are sent in: the user's if the server has it, English otherwise."""
    return language if language in LANGUAGES else DEFAULT_LANGUAGE


def translate(key: str, language: str | None, **values: object) -> str:
    """The text of the key in the language, with the values filled in."""
    texts: dict[str, str] = LANGUAGES[resolve_language(language)].TEXTS
    template = texts.get(key) or en.TEXTS[key]
    return template.format(**values)


def plural_category(count: int, language: str | None) -> str:
    """
    The CLDR plural category of a whole number. English, German and Spanish use "one" and "other" for counts; a language
    with other rules (e.g. "few", or French, where 0 is "one") defines a function plural_category(count) in its module.
    """
    module = LANGUAGES[resolve_language(language)]
    category = getattr(module, "plural_category", None)
    if category is not None:
        return str(category(count))
    return "one" if count == 1 else "other"


def translate_plural(key: str, count: int, language: str | None, **values: object) -> str:
    """The text of the key for the count ("<key>.one", "<key>.other", ...), with count and the values filled in."""
    resolved = resolve_language(language)
    texts: dict[str, str] = LANGUAGES[resolved].TEXTS
    category = plural_category(count, resolved)
    template = texts.get(f"{key}.{category}") or texts.get(f"{key}.other") or en.TEXTS[f"{key}.other"]
    return template.format(count=count, **values)


def format_date(day: date, language: str | None) -> str:
    """A date as the emails state it, e.g. "December 17, 2026" or "17. Dezember 2026"."""
    module = LANGUAGES[resolve_language(language)]
    return str(module.DATE_FORMAT.format(day=day.day, month=module.MONTHS[day.month - 1], year=day.year))
