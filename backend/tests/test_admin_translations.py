"""The translations of the exercise catalog in the admin (app/admin/translations.py)."""

import csv
import io

import pytest
from conftest import run_sql
from fastapi.testclient import TestClient
from test_admin import exercise_edit_form

from app.main import app


@pytest.fixture
def admin() -> TestClient:
    return TestClient(
        app, base_url="http://admin.localhost",
        headers={"origin": "http://admin.localhost", "sec-fetch-site": "same-origin"},
    )


def translations(table: str) -> list[tuple]:
    key = {"equipment_translations": "equipment_id", "muscle_group_translations": "muscle_group_id",
           "muscle_translations": "muscle_id"}[table]
    return run_sql(f"SELECT {key}, language, name FROM {table} ORDER BY {key}")


def exercise_translation(exercise_id: int) -> tuple | None:
    rows = run_sql(
        "SELECT name, description, aliases FROM exercise_translations WHERE exercise_id = :id AND language = 'de'",
        id=exercise_id,
    )
    return rows[0] if rows else None


def is_outdated(exercise_id: int) -> bool:
    return run_sql(
        "SELECT e.updated_at > t.updated_at FROM exercise e JOIN exercise_translations t ON t.exercise_id = e.id "
        "WHERE e.id = :id", id=exercise_id,
    )[0][0]


def save(admin: TestClient, kind: str, rows: dict[int, dict[str, str]], **extra: str):
    data: dict = {"language": "de", "kind": kind, "show": "all", "id": [str(row_id) for row_id in rows]}
    for row_id, values in rows.items():
        data |= {f"{key}-{row_id}": value for key, value in values.items()}
    return admin.post("/translations", data=data | extra, follow_redirects=False)


def upload(admin: TestClient, lines: list[list], keep_english: bool = False, delimiter: str = ","):
    output = io.StringIO()
    csv.writer(output, delimiter=delimiter).writerows([["type", "id", "name", "description", "aliases"], *lines])
    data = {"action": "upload", "language": "de", "kind": "equipment"} | ({"keep_english": "on"} if keep_english else {})
    files = {"file": ("translations.csv", output.getvalue().encode("utf-8-sig"), "text/csv")}
    return admin.post("/translations", data=data, files=files, follow_redirects=False)


def test_the_dashboard_lists_only_the_languages_with_missing_translations(admin, catalog, make_exercise):
    make_exercise()
    # Equipment, muscle group, two muscles and the exercise; unverified exercises aren't translated
    make_exercise("Own Exercise", verified=False)
    assert "Missing German translations" in admin.get("/").text

    run_sql("INSERT INTO equipment_translations VALUES (:id, 'de', 'Langhantel')", id=catalog.equipment_id)
    response = admin.get("/translations", params={"language": "de", "kind": "equipment"})
    assert "1 / 1" in response.text and "4 missing" not in response.text

    run_sql("INSERT INTO muscle_group_translations VALUES (:id, 'de', 'Brust')", id=catalog.muscle_group_id)
    for muscle_id, name in zip(catalog.muscle_ids, ["Brustmuskel", "Trizeps"], strict=True):
        run_sql("INSERT INTO muscle_translations VALUES (:id, 'de', :name)", id=muscle_id, name=name)
    run_sql("INSERT INTO exercise_translations (exercise_id, language, name) SELECT id, 'de', 'Bankdrücken' FROM exercise WHERE verified")
    assert "Missing German translations" not in admin.get("/").text


def test_the_page_saves_only_changed_rows_and_removes_emptied_ones(admin, catalog):
    page = admin.get("/translations", params={"language": "de", "kind": "equipment"})
    assert page.status_code == 200 and "Barbell" in page.text and "0 / 1" in page.text

    response = save(admin, "equipment", {catalog.equipment_id: {"name": " Langhantel "}})
    assert response.status_code == 303, response.text
    assert "1+saved" in response.headers["location"]
    assert translations("equipment_translations") == [(catalog.equipment_id, "de", "Langhantel")]

    assert "Nothing+changed" in save(admin, "equipment", {catalog.equipment_id: {"name": "Langhantel"}}).headers["location"]
    assert "1+removed" in save(admin, "equipment", {catalog.equipment_id: {"name": ""}}).headers["location"]
    assert translations("equipment_translations") == []


def test_a_name_used_twice_saves_nothing(admin, catalog):
    first, second = catalog.muscle_ids
    response = save(admin, "muscle", {first: {"name": "Trizeps"}, second: {"name": "Trizeps"}})
    assert response.status_code == 400
    assert "Nothing was saved" in response.text and "already the German name of muscles" in response.text
    # The sent texts are shown again
    assert response.text.count('value="Trizeps"') == 2
    assert translations("muscle_translations") == []

    long = save(admin, "muscle", {first: {"name": "x" * 26}})
    assert long.status_code == 400 and "at most 25 characters" in long.text


def test_exercises_get_a_description_and_aliases_and_saving_marks_them_as_current(admin, make_exercise):
    exercise_id = make_exercise()
    response = save(admin, "exercise", {exercise_id: {"name": "Bankdrücken", "description": "", "aliases": "Bank, bank, Flachbank"}})
    assert response.status_code == 303, response.text
    assert exercise_translation(exercise_id) == ("Bankdrücken", None, ["Bank", "Flachbank"])
    # The apps receive the exercise again
    assert run_sql("SELECT updated_at IS NOT NULL FROM exercise WHERE id = :id", id=exercise_id) == [(True,)]
    assert not is_outdated(exercise_id)

    # The exercise changes afterwards
    run_sql("UPDATE exercise SET updated_at = now() + interval '1 minute' WHERE id = :id", id=exercise_id)
    assert is_outdated(exercise_id)
    page = admin.get("/translations", params={"language": "de", "kind": "exercise", "show": "outdated"})
    assert "Bankdrücken" in page.text and "Still correct" in page.text
    assert "Bankdrücken" in admin.get("/exercise-translation/list", params={"outdated": "yes"}).text

    # Confirming it without changes marks it as current
    unchanged = {"name": "Bankdrücken", "description": "", "aliases": "Bank, Flachbank"}
    response = save(admin, "exercise", {exercise_id: unchanged | {"confirm": "on"}})
    assert "1+confirmed" in response.headers["location"]
    run_sql("UPDATE exercise SET updated_at = updated_at - interval '1 minute' WHERE id = :id", id=exercise_id)
    assert not is_outdated(exercise_id)
    assert "Bankdrücken" not in admin.get("/translations", params={"language": "de", "kind": "exercise", "show": "outdated"}).text


def test_the_download_has_the_missing_translations_with_the_english_texts(admin, catalog, make_exercise):
    exercise_id = make_exercise()
    run_sql("UPDATE exercise SET description = 'Lie on a bench.', aliases = '{Flat Bench}' WHERE id = :id", id=exercise_id)
    run_sql("INSERT INTO muscle_group_translations VALUES (:id, 'de', 'Brust')", id=catalog.muscle_group_id)

    response = admin.get("/translations", params={"language": "de", "download": "missing"})
    assert response.status_code == 200
    assert response.headers["content-disposition"] == 'attachment; filename="translations-de-missing.csv"'
    assert response.content.startswith("﻿".encode())
    lines = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))
    assert lines == [
        ["type", "id", "name", "description", "aliases"],
        ["equipment", str(catalog.equipment_id), "Barbell", "", ""],
        ["muscle", str(catalog.muscle_ids[0]), "Pectoralis", "", ""],
        ["muscle", str(catalog.muscle_ids[1]), "Triceps", "", ""],
        ["exercise", str(exercise_id), "Bench Press", "Lie on a bench.", "Flat Bench"],
    ]


def test_the_upload_saves_the_replaced_texts_and_skips_the_english_ones(admin, catalog, make_exercise):
    exercise_id = make_exercise()
    run_sql("UPDATE exercise SET description = 'Lie on a bench.', aliases = '{Flat Bench}' WHERE id = :id", id=exercise_id)
    first, second = catalog.muscle_ids
    lines = [
        ["equipment", catalog.equipment_id, "Langhantel", "", ""],
        ["muscle", first, "Pectoralis", "", ""],  # left as in English
        ["muscle", second, "", "", ""],  # emptied
        # The description is translated, the aliases are left as in English
        ["exercise", exercise_id, "Bankdrücken", "Auf eine Bank legen.", "Flat Bench"],
    ]
    response = upload(admin, lines, delimiter=";")
    assert response.status_code == 303, response.text
    assert "2+saved" in response.headers["location"] and "2+skipped" in response.headers["location"]
    assert translations("equipment_translations") == [(catalog.equipment_id, "de", "Langhantel")]
    assert translations("muscle_translations") == []
    assert exercise_translation(exercise_id) == ("Bankdrücken", "Auf eine Bank legen.", [])

    # Names that are the same in German
    assert upload(admin, [["muscle", first, "Pectoralis", "", ""]], keep_english=True).status_code == 303
    assert translations("muscle_translations") == [(first, "de", "Pectoralis")]


@pytest.mark.parametrize("delimiter", [",", ";"])
def test_the_upload_keeps_quotes_separators_and_line_breaks_in_a_text(admin, catalog, make_exercise, delimiter):
    exercise_id = make_exercise()
    description = 'Form a "V", then hold; breathe out.\nLower the bar, slowly.\n"V", again; done.'
    lines = [
        ["exercise", exercise_id, "Bankdrücken", description, "Bank, Flachbank"],
        ["equipment", catalog.equipment_id, "Langhantel", "", ""],
    ]
    response = upload(admin, lines, delimiter=delimiter)
    assert response.status_code == 303, response.text
    assert exercise_translation(exercise_id) == ("Bankdrücken", description, ["Bank", "Flachbank"])
    assert translations("equipment_translations") == [(catalog.equipment_id, "de", "Langhantel")]


def test_an_invalid_upload_saves_nothing(admin, catalog):
    response = upload(admin, [
        ["equipment", catalog.equipment_id, "Langhantel", "", ""],
        ["muscle", 999999, "Bizeps", "", ""],
        ["machine", 1, "Maschine", "", ""],
    ])
    assert response.status_code == 400
    assert "Muscles 999999: doesn&#39;t exist." in response.text and "the type must be one of" in response.text
    assert translations("equipment_translations") == []

    files = {"file": ("translations.csv", b"name\nBarbell\n", "text/csv")}
    response = admin.post("/translations", data={"action": "upload", "language": "de"}, files=files)
    assert "The file needs the columns" in response.text


def test_the_edit_forms_have_the_translations(admin, catalog, make_exercise):
    equipment_id = catalog.equipment_id
    form = {"name": "Barbell", "translation_de_name": "Langhantel"}
    assert admin.post(f"/equipment/edit/{equipment_id}", data=form, follow_redirects=False).status_code == 302
    assert translations("equipment_translations") == [(equipment_id, "de", "Langhantel")]
    assert 'value="Langhantel"' in admin.get(f"/equipment/edit/{equipment_id}").text
    assert "de: Langhantel" in admin.get(f"/equipment/details/{equipment_id}").text

    # Another equipment can't have the same German name
    response = admin.post("/equipment/create", data={"name": "Dumbbell", "translation_de_name": "Langhantel"})
    assert "already the German name of equipment" in response.text
    response = admin.post("/equipment/create", data={"name": "Dumbbell", "translation_de_name": "Kurzhantel"}, follow_redirects=False)
    assert response.status_code == 302, response.text
    assert [name for _, _, name in translations("equipment_translations")] == ["Langhantel", "Kurzhantel"]

    exercise_id = make_exercise()
    files = {"image_urls": ("", b"", "application/octet-stream")}
    data = exercise_edit_form(
        catalog, translation_de_name="Bankdrücken", translation_de_description="Auf eine Bank legen.",
        translation_de_aliases="Bank, Flachbank",
    )
    response = admin.post(f"/exercise/edit/{exercise_id}", data=data, files=files, follow_redirects=False)
    assert response.status_code == 302, response.text
    assert exercise_translation(exercise_id) == ("Bankdrücken", "Auf eine Bank legen.", ["Bank", "Flachbank"])
    assert not is_outdated(exercise_id)

    # Changing only the English text makes the translation outdated, an empty name removes it
    response = admin.post(f"/exercise/edit/{exercise_id}", data=exercise_edit_form(catalog, name="Barbell Bench Press") | {
        "translation_de_name": "Bankdrücken", "translation_de_description": "Auf eine Bank legen.",
        "translation_de_aliases": "Bank, Flachbank",
    }, files=files, follow_redirects=False)
    assert response.status_code == 302, response.text
    assert is_outdated(exercise_id)
    admin.post(f"/exercise/edit/{exercise_id}", data=exercise_edit_form(catalog), files=files)
    assert exercise_translation(exercise_id) is None


def test_the_translation_tables_are_in_the_menu(admin, catalog):
    run_sql("INSERT INTO equipment_translations VALUES (:id, 'de', 'Langhantel')", id=catalog.equipment_id)
    response = admin.get("/equipment-translation/list", params={"language": "de"})
    assert response.status_code == 200 and "Langhantel" in response.text
    for identity in ("muscle-group-translation", "muscle-translation", "exercise-translation"):
        assert admin.get(f"/{identity}/list").status_code == 200
    menu = admin.get("/").text
    # The raw tables come first, the monitoring last of them, then the pages with their own UI
    positions = [
        menu.index(text) for text in (
            'data-sqladmin-menu-category="Push Notifications"', 'data-sqladmin-menu-category="Translations"',
            "/equipment-translation/list", "/exercise-translation/list",
            'data-sqladmin-menu-category="Monitoring"', "/request-stat/list", "/app-error/list",
            'href="http://admin.localhost/images"',
            'href="http://admin.localhost/translations"', 'href="http://admin.localhost/traffic"',
            'href="http://admin.localhost/errors"',
        )
    ]
    assert positions == sorted(positions)
