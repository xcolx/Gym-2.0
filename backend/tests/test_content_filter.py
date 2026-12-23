import re

import pytest
from conftest import make_friends, read_takeout, run_sql

from app.core import content_filter
from app.core.content_filter_words import MESSAGE_WORDS, USERNAME_WORDS, WHOLE_PART_ONLY
from app.core.errors import ObjectionableContentError
from app.i18n import LANGUAGES


def test_every_language_has_words():
    assert set(MESSAGE_WORDS) == set(USERNAME_WORDS) == set(LANGUAGES)


def test_word_lists_are_consistent():
    entries = [entry for words in (MESSAGE_WORDS, USERNAME_WORDS) for listed in words.values() for entry in listed]
    assert len(entries) == len(set(entries))
    assert set(entries) >= WHOLE_PART_ONLY
    # Anything else (accents, capitals, digits) could never match the normalized texts
    assert [entry for entry in entries if not re.fullmatch(r"([a-z]+( [a-z]+)*|[ء-ي]+( [ء-ي]+)*)\*?", entry)] == []
    assert [entry for entry in entries if re.search("[ةى]", entry)] == []


@pytest.mark.parametrize("entry", [entry for listed in MESSAGE_WORDS.values() for entry in listed])
def test_every_message_word_is_rejected_everywhere(entry):
    word = entry.removesuffix("*")
    assert content_filter.contains_objectionable_words(f"Hey, {word.upper()}!")
    assert content_filter.is_objectionable_username(word.replace(" ", "_"))
    assert content_filter.is_objectionable_group_name(word)


@pytest.mark.parametrize("message", [
    "you are a whore",
    "send nudes",
    "SEND   NUDES!!",
    "kys",
    "Kill Yourself",
    "n1gg3r",
    "whoooore",
    "sieg heil",
    "porno",
    "du Hurensohn",
    "you retard",
    "Töte dich",
    "Ausländer raus!",
    "eres un maricón",
    "HIJO DE PUTA",
    "suicídate",
    "espèce d'enculé",
    "Nique ta mère",
    "tue-toi",
    "sale pédé",
    "يا شَرموطة",
    "ابن القحبة",
    "كـــس أمك",
    "اقتل نفسك!",
    "انتي قحبة",
    "صور عارية",
    "شباب وسكس",
    "العادة السرية",
    "ya sharmouta",
    "Kos Ommak",
])
def test_messages_with_objectionable_words_are_rejected(message):
    assert content_filter.contains_objectionable_words(message)
    with pytest.raises(ObjectionableContentError):
        content_filter.check_message(message)


@pytest.mark.parametrize("message", [
    "Leg day was great",
    "fuck this is heavy",          # ordinary swearing is fine between friends
    "that set was shit",
    "my therapist says rest more",
    "grapes after the workout",
    "spicy food",
    "peacock",
    "Scunthorpe",
    "",
    "clean and jerk off the blocks",
    "hang yourself on the bar for 30 seconds",
    "ran 5 kms today",
    "our Maine Coon is 8 kg",
    # Ordinary words of one language that are objectionable in another, or without their accents
    "Heute gibt es Pute mit Reis",
    "Ich verrecke gleich, scheiß Beintag",
    "Der Traktor hat einen neuen Vergaser",
    "Hola Kike, ¿entrenamos mañana?",
    "no me molesta, voy con retraso",
    "qué puta serie más pesada",
    "rape a la plancha con verduras",
    "de color negro",
    "je suis en retard, j'arrive",
    "la séance a été retardée",
    "carottes râpées et fromage râpé",
    "putain c'est lourd",
    "le violon et la violence",
    "une technique unique",
    "petit rappel pour demain",
    "that rapper was rapping about squats",
    "عبد الله وصل إلى النادي",
    "نيك يتدرب معنا اليوم",           # the name Nick
    "خوّلتك بتعديل الخطة",
    "ثلاث مجموعات للصدر ثم بكس",
    "أريد سكس باك قبل الصيف",         # six-pack
    "السكس باك يحتاج إلى صبر",
    "أمسك قضيب الباربل بقوة",
    "تمرين المؤخرة والفخذين",
    "أنا فخور، فخرًا كبيرًا بك",
    "وصلت متأخرًا، أكملوا التمرين",
    "رفعت 100 كغ وكسرت رقمي",
    "Holidays on Kos, Omar is coming too",
])
def test_ordinary_messages_are_allowed(message):
    assert not content_filter.contains_objectionable_words(message)
    content_filter.check_message(message)


@pytest.mark.parametrize("username", [
    "fuckface",
    "xX_n1gger_Xx",
    "fuuuuck",
    "big_cock",
    "dick69",
    "ass.man",
    "shithead",
    "Hitler88",
    "arsch_geige",
    "puta.madre",
    "el_cabron",
    "mierda123",
    "xXconnardXx",
    "xXfuckXx",
    "dumbshit",
    "superporno",
    "gros.cul",
    "sharmouta99",
    "kos_omak",
    "xXkosomakXx",
    "ibn.kalb",
])
def test_objectionable_usernames_are_rejected(username):
    assert content_filter.is_objectionable_username(username)
    with pytest.raises(ObjectionableContentError):
        content_filter.check_username(username)


@pytest.mark.parametrize("username", [
    "hancock",
    "therapist",
    "analysis",
    "grape_lover",
    "passion.fruit",
    "class_act",
    "marggus",
    "fit_guy123",
    "marsch",
    "barsch",
    "schnitten",
    "computadora",
    "reputation",
    "kike_gomez",
    "calculo",
    "monique",
    "clinique",
    "fichier",
    "violette",
    "sussex",
    "bonner_jung",
    "baisse_la_barre",
    "khaled_nayak",
    "omar.kos",
    "nikmokhtar",
    "nick_kosovo",
])
def test_harmless_usernames_are_allowed(username):
    assert not content_filter.is_objectionable_username(username)
    content_filter.check_username(username)


@pytest.mark.parametrize("name, objectionable", [
    ("Glass Hole", False),          # the end and start of two words don't match
    ("Heil Hitler", True),          # phrases are matched across words
    ("Shit Lifters", True),
    ("Morning Crew", False),
    ("Bench Bros", False),
    ("Scheiß Montag", True),
    ("Los Cabrones", True),
    ("Les Connards", True),
    ("Los Reyes del Gym", False),
    ("Les Costauds", False),
    ("نادي الطيز", True),
    ("أبطال الحديد", False),
    ("نادي البكس", False),
    ("أبناء ابن الكلب", True),
    ("فريق السكس باك", False),
    ("زبر الحديد", False),
    ("Maine Coon Club", False),
])
def test_group_names(name, objectionable):
    assert content_filter.is_objectionable_group_name(name) is objectionable
    if objectionable:
        with pytest.raises(ObjectionableContentError):
            content_filter.check_group_name(name)
    else:
        content_filter.check_group_name(name)


def _direct_chat(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    response = alice.client.post("/v1/chats", json={"user_id": bob.id})
    assert response.status_code == 201, response.text
    return alice, response.json()["id"]


def _group_chat(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    response = alice.client.post("/v1/chats/groups", data={"name": "Gym Crew", "user_ids": [bob.id], "public": "false"})
    assert response.status_code == 201, response.text
    return alice, response.json()["id"]


def test_private_chats_are_not_filtered(make_user):
    alice, chat_id = _direct_chat(make_user)

    response = alice.client.post(f"/v1/chats/{chat_id}/messages", data={"content": "send nudes"})

    assert response.status_code == 201, response.text
    assert response.json()["content"] == "send nudes"
    assert run_sql("SELECT count(*) FROM report")[0][0] == 0


def test_rejected_message_is_reported_with_an_unchanged_response(make_user):
    alice, chat_id = _group_chat(make_user)

    response = alice.client.post(f"/v1/chats/{chat_id}/messages", data={"content": "send nudes"})

    assert response.status_code == 400, response.text
    assert response.json()["error"] == "ObjectionableContentError"
    assert response.json()["detail"] == (
        "Your message contains words that aren't allowed. See the Terms of Use at gym2.app/tos."
    )
    assert run_sql("SELECT count(*) FROM message")[0][0] == 0
    [report] = [row._asdict() for row in run_sql("SELECT * FROM report")]
    assert report["reason"] == f"{content_filter.REJECTED_MESSAGE_REASON} to chat {chat_id}"
    assert (report["reporter_id"], report["reported_user_id"]) == (None, alice.id)
    assert (report["user_name"], report["message_text"]) == ("alice", "send nudes")
    assert (report["reported_chat_id"], report["reported_message_id"]) == (None, None)


def test_allowed_message_is_not_reported(make_user):
    alice, chat_id = _group_chat(make_user)

    assert alice.client.post(f"/v1/chats/{chat_id}/messages", data={"content": "leg day?"}).status_code == 201
    assert run_sql("SELECT count(*) FROM report")[0][0] == 0


def test_takeout_contains_the_users_rejected_messages_only(make_user):
    alice, chat_id = _group_chat(make_user)
    alice.client.post(f"/v1/chats/{chat_id}/messages", data={"content": "kys"})

    takeout, _ = read_takeout(alice.client.get("/v1/users/me/takeout"))

    [rejected] = takeout["rejected_messages"]
    assert rejected == {
        "reason": f"{content_filter.REJECTED_MESSAGE_REASON} to chat {chat_id}", "message_text": "kys",
        "created_at": rejected["created_at"],
    }
    # Not listed as a report of an image, and not part of another user's data
    assert takeout["nudenet_reports"] == []
    carol = make_user("carol")
    assert read_takeout(carol.client.get("/v1/users/me/takeout"))[0]["rejected_messages"] == []
