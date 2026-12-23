"""
A simple word filter against objectionable content (App Store guideline 1.2, section 4 of the terms of use). The words
of every language are in core.content_filter_words. It checks usernames, group names and the messages sent to group
chats, but not the messages of private chats (chat_service.send_message). It can be fooled with spaces between the
letters, the reports are the second line of defense.
"""

import re
import unicodedata
from collections.abc import Iterable
from itertools import chain, groupby

from app.core.content_filter_words import (
    HARMLESS_EXPRESSIONS,
    MESSAGE_WORDS,
    MIN_PART_LENGTH,
    USERNAME_WORDS,
    WHOLE_PART_ONLY,
)
from app.core.errors import ErrorReason, ObjectionableContentError

# The start of the reason of the automatic report of a rejected chat message, followed by the chat it was sent to
REJECTED_MESSAGE_REASON = "Word filter rejected a message"

# Hamza to yeh, without the forms NFKD takes apart ("أ" is "ا")
ARABIC_LETTERS = "ء-ي"
_TATWEEL = "ـ"  # only stretches a word
# Teh marbuta and alef maksura, often typed as heh and yeh at the end of a word
_ARABIC_SPELLING = str.maketrans("ةى", "هي")

_LEET = str.maketrans("013457@$!", "oieastasi")


def _letters(entry: str) -> str:
    """The letters of the script of an entry, for a character class"""
    return "a-z" if entry.isascii() else ARABIC_LETTERS


def _letters_pattern(word: str) -> str:
    """
    Every letter may be repeated, the words of a phrase are separated by anything that isn't a letter. Double letters are
    one "g{2,}" instead of "g+g+", which would take quadratic time for a long run of the letter.
    """
    return rf"[^{_letters(word)}]+".join(
        "".join(f"{letter}{{{len(list(run))},}}" for letter, run in groupby(part)) for part in word.split()
    )


def _word_pattern(entry: str) -> str:
    """The entry as a whole word, or with any ending for "word*" """
    word = entry.removesuffix("*")
    end = "" if entry.endswith("*") else f"(?![{_letters(entry)}])"
    # The Arabic "and" and article ("the") are written together with the word
    start = "(?<![a-z])" if entry.isascii() else f"(?<![{ARABIC_LETTERS}])و?(?:ال)?"
    return start + _letters_pattern(word) + end


def _part_pattern(entry: str) -> str:
    """The entry anywhere in a text without separators"""
    return _letters_pattern(entry.removesuffix("*").replace(" ", ""))


def _is_whole_part_only(entry: str) -> bool:
    # The short roots of Arabic are parts of many harmless words
    return not entry.isascii() or entry in WHOLE_PART_ONLY or (not entry.endswith("*") and len(entry) < MIN_PART_LENGTH)


def _words_regex(entries: Iterable[str]) -> re.Pattern[str]:
    return re.compile("|".join(_word_pattern(entry) for entry in entries))


_MESSAGE_ENTRIES = list(chain.from_iterable(MESSAGE_WORDS.values()))
_USERNAME_ENTRIES = _MESSAGE_ENTRIES + list(chain.from_iterable(USERNAME_WORDS.values()))

# One pattern for all words, a pattern per word would search the text hundreds of times
_MESSAGE_PATTERN = _words_regex(_MESSAGE_ENTRIES)
_USERNAME_WORD_PATTERN = _words_regex(entry for entry in _USERNAME_ENTRIES if _is_whole_part_only(entry))
_USERNAME_PART_PATTERN = re.compile(
    "|".join(_part_pattern(entry) for entry in _USERNAME_ENTRIES if not _is_whole_part_only(entry))
)
_HARMLESS_PATTERN = re.compile(r"(?<!\w)(?:" + "|".join(HARMLESS_EXPRESSIONS) + r")(?!\w)")


def _without_harmless_expressions(text: str) -> str:
    text = unicodedata.normalize("NFC", text.casefold())  # casefold also turns "ß" into "ss"
    return _HARMLESS_PATTERN.sub(" ", text)


def _variants(text: str) -> set[str]:
    """
    The lowercased text without accents and harmless expressions, once with digits and symbols read as letters
    ("n1gg3r") and once with digits as separators ("dick69")
    """
    text = unicodedata.normalize("NFKD", _without_harmless_expressions(text))
    text = "".join(char for char in text if not unicodedata.combining(char) and char != _TATWEEL)
    text = text.translate(_ARABIC_SPELLING)
    return {text.translate(_LEET), re.sub(r"[0-9]", " ", text)}


def contains_objectionable_words(text: str) -> bool:
    """Whether a group chat message contains one of MESSAGE_WORDS"""
    return any(_MESSAGE_PATTERN.search(variant) for variant in _variants(text))


def is_objectionable_username(username: str) -> bool:
    """
    Whether a username contains one of MESSAGE_WORDS or USERNAME_WORDS, as a part of its own or anywhere for the longer
    ones
    """
    return any(
        _USERNAME_WORD_PATTERN.search(variant) or _USERNAME_PART_PATTERN.search(re.sub(r"[^a-z]", "", variant))
        for variant in _variants(username)
    )


def is_objectionable_group_name(name: str) -> bool:
    """
    Like a username, but word by word, so that the end and start of two words ("Glass Hole") don't match. Phrases
    ("Heil Hitler") are matched in the whole name.
    """
    return (
        contains_objectionable_words(name)
        or any(_USERNAME_WORD_PATTERN.search(variant) for variant in _variants(name))
        or any(is_objectionable_username(word) for word in _without_harmless_expressions(name).split())
    )


def check_message(content: str) -> None:
    if contains_objectionable_words(content):
        raise ObjectionableContentError(
            "Your message contains words that aren't allowed. See the Terms of Use at gym2.app/tos.",
            ErrorReason.MESSAGE_OBJECTIONABLE,
        )


def check_username(username: str) -> None:
    if is_objectionable_username(username):
        raise ObjectionableContentError("This username isn't allowed. Please choose another one.", ErrorReason.USERNAME_OBJECTIONABLE)


def check_group_name(name: str) -> None:
    if is_objectionable_group_name(name):
        raise ObjectionableContentError("This group name isn't allowed. Please choose another one.", ErrorReason.GROUP_NAME_OBJECTIONABLE)
