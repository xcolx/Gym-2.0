import re
from datetime import UTC, date, datetime, timedelta

import pytest
from conftest import make_friends, run_sql
from sqlalchemy.exc import IntegrityError
from test_push_notifications import clear_queue, create_direct, create_group, queued, register_iphone, send

from app.core.config import settings
from app.i18n import (
    DEFAULT_LANGUAGE,
    LANGUAGES,
    catalog_language,
    en,
    format_date,
    resolve_language,
    translate,
    translate_plural,
)
from app.services import mail_service
from app.services.mail_service import send_password_reset_email

PLACEHOLDER = re.compile(r"{(\w+)}")
PLURAL_FORM = re.compile(r"\.(zero|two|few|many)$")


@pytest.fixture(autouse=True)
def push_keys(monkeypatch):
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "apns-test-key")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "vapid-test-key")


@pytest.mark.parametrize("language", list(LANGUAGES))
def test_every_language_has_every_text_with_its_placeholders(language):
    module = LANGUAGES[language]
    # The categories "zero", "two", "few" and "many" are only in the languages that have them, like Arabic
    extra = {key for key in module.TEXTS if PLURAL_FORM.search(key)} - en.TEXTS.keys()
    assert module.TEXTS.keys() - extra == en.TEXTS.keys()
    for key, text in module.TEXTS.items():
        expected = set(PLACEHOLDER.findall(en.TEXTS[PLURAL_FORM.sub(".other", key) if key in extra else key]))
        found = set(PLACEHOLDER.findall(text))
        # "one" and "two" can say the number as a word
        assert found == expected or (key.endswith((".one", ".two")) and found == expected - {"count"}), key
    assert len(module.MONTHS) == 12
    assert set(PLACEHOLDER.findall(module.DATE_FORMAT)) == {"day", "month", "year"}


def test_a_language_without_texts_gets_english():
    assert resolve_language("it") == DEFAULT_LANGUAGE
    assert resolve_language(None) == DEFAULT_LANGUAGE
    assert translate("push.friend_request.title", "it") == "Friend request"
    assert translate("push.friend_request.title", "de") == "Freundschaftsanfrage"
    assert translate("push.friend_request.title", "fr") == "Demande d’ami"


def test_plural_and_dates():
    assert translate_plural("push.workout_reminder.body", 1, "en", name="Push") == (
        "You haven't changed “Push” for 1 minute. Tap to open it."
    )
    assert translate_plural("push.workout_reminder.body", 25, "de", name="Push") == (
        "Du hast „Push“ seit 25 Minuten nicht geändert. Tippe, um es zu öffnen."
    )
    # French uses the singular for 0 too
    for count, minutes in ((0, "0 minute"), (1, "1 minute"), (2, "2 minutes")):
        assert f"depuis {minutes}." in translate_plural("push.workout_reminder.body", count, "fr", name="Push")
    assert format_date(date(2026, 12, 17), "en") == "December 17, 2026"
    assert format_date(date(2026, 3, 1), "de") == "1. März 2026"
    assert translate_plural("push.workout_reminder.body", 1, "es", name="Push") == (
        "No has cambiado “Push” desde hace 1 minuto. Toca para abrirlo."
    )
    assert format_date(date(2026, 3, 1), "es") == "1 de marzo de 2026"
    assert format_date(date(2026, 8, 17), "fr") == "17 août 2026"
    # Arabic has a form of its own for 1, 2, 3-10 and 11-99, which starts again after 100
    for count, minutes in (
        (0, "0 دقيقة"), (1, "دقيقة واحدة"), (2, "دقيقتين"), (3, "3 دقائق"), (25, "25 دقيقة"), (100, "100 دقيقة"), (105, "105 دقائق")
    ):
        assert f"منذ {minutes}." in translate_plural("push.workout_reminder.body", count, "ar", name="Push")
    assert format_date(date(2026, 8, 17), "ar") == "17 أغسطس 2026"


def test_the_language_is_english_by_default_and_optional(make_user):
    alice = make_user("alice")
    assert run_sql('SELECT language FROM "user" WHERE id = :id', id=alice.id) == [("en",)]
    assert alice.client.patch("/v1/users/me", json={"language": "de"}).status_code == 200
    assert alice.client.get("/v1/users/me").json()["language"] == "de"
    assert alice.client.patch("/v1/users/me", json={"language": None}).status_code == 200
    assert run_sql('SELECT language FROM "user" WHERE id = :id', id=alice.id) == [(None,)]


def test_a_user_without_a_language_gets_english(make_user, outbox):
    """The previous version of the server creates users with NULL, during the deploy and after a rollback"""
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    register_iphone(bob)
    set_language(bob, None)
    clear_queue()

    create_group(alice, [bob], name="Gym Crew")
    assert [p["body"] for p in queued(bob)] == ["alice added you to the group."]

    # The owner of the address is still told about the attempt
    response = alice.client.patch("/v1/users/me/email", json={"email": bob.email, "password": alice.password})
    assert response.status_code == 200
    mail = outbox.last("already_registered")
    assert (mail.email, mail.language) == (bob.email, "en")

    assert bob.client.get("/v1/users/me").json().get("language") is None
    assert bob.client.patch("/v1/users/me", json={"language": "de"}).status_code == 200


def set_language(user, language: str | None) -> None:
    run_sql('UPDATE "user" SET language = :language WHERE id = :id', language=language, id=user.id)


def test_push_notifications_are_in_the_language_of_each_recipient(make_user):
    alice, bob, carol = make_user("alice"), make_user("bob"), make_user("carol")
    make_friends(alice, bob)
    make_friends(alice, carol)
    for user in (alice, bob, carol):
        register_iphone(user)
    set_language(bob, "de")
    set_language(carol, "it")
    clear_queue()

    group = create_group(alice, [bob, carol], name="Gym Crew")
    assert [(p["title"], p["body"]) for p in queued(bob)] == [("Gym Crew", "alice hat dich zur Gruppe hinzugefügt.")]
    assert [(p["title"], p["body"]) for p in queued(carol)] == [("Gym Crew", "alice added you to the group.")]
    clear_queue()

    # A group without a name is called "Group" in the language of the recipient
    run_sql("UPDATE chat SET name = NULL WHERE id = :id", id=group["id"])
    send(alice, group["id"], "Leg day!")
    assert [(p["title"], p["body"]) for p in queued(bob)] == [("Gruppe", "alice: Leg day!")]
    assert [(p["title"], p["body"]) for p in queued(carol)] == [("Group", "alice: Leg day!")]

    clear_queue()
    send(bob, create_direct(bob, alice)["id"], "Hi")
    # A direct message is the sender and the message, in every language
    assert [(p["title"], p["body"]) for p in queued(alice)] == [("bob", "Hi")]


def test_the_already_registered_email_is_in_the_language_of_the_account_with_the_address(make_user, outbox):
    alice, bob = make_user("alice"), make_user("bob")
    set_language(bob, "de")

    response = alice.client.patch("/v1/users/me/email", json={"email": bob.email, "password": alice.password})

    assert response.status_code == 200
    mail = outbox.last("already_registered")
    assert (mail.email, mail.language) == (bob.email, "de")


def test_emails_tell_the_mailserver_the_language_and_the_date_in_it(monkeypatch):
    sent: list[dict] = []

    class Response:
        def raise_for_status(self) -> None:
            pass

    def post(url, json, timeout):
        sent.append(json)
        return Response()

    monkeypatch.setattr(mail_service.httpx, "post", post)
    expires_at = datetime.now(UTC) + timedelta(hours=1)

    assert send_password_reset_email("a@example.com", 1, "token", expires_at, date(2027, 1, 16), "de")
    assert send_password_reset_email("a@example.com", 1, "token", expires_at, None, "it")
    assert send_password_reset_email("a@example.com", 1, "token", expires_at, date(2027, 1, 16), None)

    assert (sent[0]["language"], sent[0]["removal_date"]) == ("de", "16. Januar 2027")
    assert sent[1]["language"] == "en" and "removal_date" not in sent[1]
    assert (sent[2]["language"], sent[2]["removal_date"]) == ("en", "January 16, 2027")


def test_the_signup_sets_the_language_of_the_account_and_its_verification_email(client, outbox):
    signup_request = {"client": "mobile", "password": "Str0ngP@ssw0rd!", "accepted_tos": True, "accepted_privacy": True}

    german = client.post("/v1/auth/signup/email", json={
        **signup_request, "email": "anna@example.com", "username": "anna", "language": "de"
    })
    # Without a language (older versions of the apps) the account is English
    english = client.post("/v1/auth/signup/email", json={**signup_request, "email": "ben@example.com", "username": "ben"})
    invalid = client.post("/v1/auth/signup/email", json={
        **signup_request, "email": "cleo@example.com", "username": "cleo", "language": "DE"
    })

    assert (german.status_code, english.status_code, invalid.status_code) == (201, 201, 422)
    assert outbox.last("verification", "anna@example.com").language == "de"
    assert outbox.last("verification", "ben@example.com").language == "en"
    assert run_sql('SELECT user_name, language FROM "user" ORDER BY user_name') == [("anna", "de"), ("ben", "en")]


def test_translations_of_the_reference_data_are_other_languages_than_english_and_go_with_their_row():
    [(equipment_id,)] = run_sql("INSERT INTO equipment (name) VALUES ('Barbell') RETURNING id")
    run_sql("INSERT INTO equipment_translations VALUES (:id, 'de', 'Langhantel')", id=equipment_id)

    # English is the row itself, and a name is unique per language like the English one
    for language, name in (("en", "Barbell 2"), ("DE", "Hantel"), ("fr", " ")):
        with pytest.raises(IntegrityError):
            run_sql("INSERT INTO equipment_translations VALUES (:id, :language, :name)", id=equipment_id,
                    language=language, name=name)
    [(other_id,)] = run_sql("INSERT INTO equipment (name) VALUES ('Dumbbell') RETURNING id")
    with pytest.raises(IntegrityError):
        run_sql("INSERT INTO equipment_translations VALUES (:id, 'de', 'Langhantel')", id=other_id)

    run_sql("DELETE FROM equipment WHERE id = :id", id=equipment_id)
    assert run_sql("SELECT count(*) FROM equipment_translations") == [(0,)]


def test_the_data_language_is_english_by_default_and_changed_separately(make_user):
    user = make_user()
    assert run_sql('SELECT language, data_language FROM "user" WHERE id = :id', id=user.id) == [("en", "en")]
    assert user.client.get("/v1/users/me").json()["data_language"] == "en"

    assert user.client.patch("/v1/users/me", json={"data_language": "de"}).status_code == 200
    me = user.client.get("/v1/users/me").json()
    assert (me["language"], me["data_language"]) == ("en", "de")

    assert user.client.patch("/v1/users/me", json={"data_language": "DE"}).status_code == 422
    assert user.client.patch("/v1/users/me", json={"data_language": None}).status_code == 400
    with pytest.raises(IntegrityError):
        run_sql('UPDATE "user" SET data_language = \'DE\' WHERE id = :id', id=user.id)

    # Only for the user
    friend = make_user()
    make_friends(user, friend)
    assert friend.client.get(f"/v1/users/{user.id}").json().get("data_language") is None


def test_the_catalog_language_is_the_data_language_if_translated():
    assert catalog_language("de") == "de"
    assert catalog_language("es") == "es"
    assert catalog_language("fr") == "fr"
    assert catalog_language("ar") == "ar"
    assert catalog_language("en") == "en"
    # Not translated (yet)
    assert catalog_language("it") == "en"


def test_the_exercise_catalog_is_sent_in_the_data_language_of_the_user(make_user, catalog, make_exercise):
    user = make_user()
    exercise_id = make_exercise()
    untranslated_id = make_exercise("Deadlift")
    own_id = make_exercise("My Press", verified=False, user_id=user.id)
    run_sql("UPDATE exercise SET description = 'Lie on a bench.', aliases = '{Flat Bench, Bankdrücken}' WHERE id = :id", id=exercise_id)
    run_sql("INSERT INTO equipment_translations VALUES (:id, 'de', 'Langhantel')", id=catalog.equipment_id)
    run_sql("INSERT INTO muscle_group_translations VALUES (:id, 'de', 'Brust')", id=catalog.muscle_group_id)
    run_sql("INSERT INTO muscle_translations VALUES (:id, 'de', 'Brustmuskel')", id=catalog.muscle_ids[0])
    # Only verified exercises are translated, a translation of the own exercise is ignored
    run_sql(
        "INSERT INTO exercise_translations (exercise_id, language, name, aliases) VALUES (:id, 'de', 'Bankdrücken', "
        "'{Flachbank}'), (:own, 'de', 'Mein Drücken', '{}')", id=exercise_id, own=own_id,
    )

    def names(path: str) -> dict[int, str]:
        return {item["id"]: item["name"] for item in user.client.get(path).json()}

    def set_data_language(language: str) -> None:
        assert user.client.patch("/v1/users/me", json={"data_language": language}).status_code == 200

    # English by default, also for the apps in German
    user.client.patch("/v1/users/me", json={"language": "de"})
    assert names("/v1/exercises/equipment") == {catalog.equipment_id: "Barbell"}
    english = user.client.get("/v1/exercises").json()
    assert english["language"] == "en"
    # The names in the other languages, to recognize the exercises of an imported file
    assert {e["id"]: e["other_language_names"] for e in english["exercises"]} == {
        exercise_id: ["Bankdrücken"], untranslated_id: [], own_id: []
    }
    # Not translated into Italian
    set_data_language("it")
    assert names("/v1/exercises/equipment") == {catalog.equipment_id: "Barbell"}
    assert user.client.get("/v1/exercises").json()["language"] == "en"

    set_data_language("de")
    assert names("/v1/exercises/equipment") == {catalog.equipment_id: "Langhantel"}
    assert names("/v1/exercises/muscle-groups") == {catalog.muscle_group_id: "Brust"}
    assert names("/v1/exercises/muscles") == {catalog.muscle_ids[0]: "Brustmuskel", catalog.muscle_ids[1]: "Triceps"}
    # The English names stay next to the translated ones, the apps recognize e.g. the barbell by them
    assert [e["english_name"] for e in user.client.get("/v1/exercises/equipment").json()] == ["Barbell"]
    assert [g["english_name"] for g in user.client.get("/v1/exercises/muscle-groups").json()] == ["Chest"]
    assert {m["english_name"] for m in user.client.get("/v1/exercises/muscles").json()} == {"Pectoralis", "Triceps"}

    response = user.client.get("/v1/exercises").json()
    assert response["language"] == "de"
    exercises = {exercise["id"]: exercise for exercise in response["exercises"]}
    # Without a translated description the English one, the English names are aliases for the search
    translated = exercises[exercise_id]
    assert (translated["name"], translated["description"]) == ("Bankdrücken", "Lie on a bench.")
    assert translated["aliases"] == ["Flachbank", "Bench Press", "Flat Bench"]
    assert translated["other_language_names"] == ["Bench Press"]
    assert exercises[untranslated_id]["name"] == "Deadlift"
    assert exercises[own_id]["name"] == "My Press"

    # A changed translation reaches the deltas as an update of its exercise (like the admin saves it)
    since = response["sync_time"]
    run_sql(
        "UPDATE exercise_translations SET description = 'Auf eine Bank legen.' WHERE exercise_id = :id;"
        "UPDATE exercise SET updated_at = now() WHERE id = :id", id=exercise_id,
    )
    delta = user.client.get("/v1/exercises/delta", params={"last_sync_time": since}).json()
    assert delta["language"] == "de"
    assert [(e["id"], e["action"], e["description"]) for e in delta["updates"]] == [(exercise_id, 1, "Auf eine Bank legen.")]
    assert delta["updates"][0]["other_language_names"] == ["Bench Press"]
