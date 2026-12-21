from conftest import png_bytes, run_sql


def create_exercise(user, catalog, name: str, images: int = 0) -> dict:
    files = [("images", (f"{i}.png", png_bytes(), "image/png")) for i in range(images)] or None
    response = user.client.post("/v1/exercises", data={
        "name": name,
        "muscle_group_id": catalog.muscle_group_id,
        "equipment_id": catalog.equipment_id,
        "primary_muscle_ids": [catalog.muscle_ids[0]],
        "secondary_muscle_ids": [catalog.muscle_ids[1]],
        "aliases": ["Other Name"],
        "reps": "true", "weights": "true", "time": "false", "intensity": "false", "distance": "false",
    }, files=files)
    assert response.status_code == 201, response.text
    return response.json()


def verify(exercise_id: int) -> None:
    run_sql("UPDATE exercise SET verified = true WHERE id = :id", id=exercise_id)


def test_public_exercises_without_login(client, make_user, catalog, make_exercise):
    user = make_user()
    verified = create_exercise(user, catalog, "Squat")
    verify(verified["id"])
    create_exercise(user, catalog, "My Custom Squat")
    deleted = make_exercise("Deleted Press")
    run_sql("UPDATE exercise SET deleted_at = now() WHERE id = :id", id=deleted)
    admin_made = make_exercise("Bench Press")

    response = client.get("/v1/public/exercises")

    assert response.status_code == 200, response.text
    body = response.json()
    # Only the verified ones, sorted by name, without anything of a user
    assert [e["name"] for e in body["exercises"]] == ["Bench Press", "Squat"]
    squat = body["exercises"][1]
    assert squat["id"] == verified["id"]
    assert squat["aliases"] == ["Other Name"]
    assert squat["primary_muscle_ids"] == [catalog.muscle_ids[0]]
    assert squat["secondary_muscle_ids"] == [catalog.muscle_ids[1]]
    assert "client_uuid" not in squat and "verified" not in squat
    assert body["exercises"][0]["id"] == admin_made
    assert [g["id"] for g in body["muscle_groups"]] == [catalog.muscle_group_id]
    assert [e["id"] for e in body["equipment"]] == [catalog.equipment_id]
    # The images of the muscles need a login
    assert body["muscles"] == [
        {"id": catalog.muscle_ids[0], "name": "Pectoralis", "english_name": "Pectoralis"},
        {"id": catalog.muscle_ids[1], "name": "Triceps", "english_name": "Triceps"},
    ]


def test_public_images_only_of_verified_exercises(client, make_user, catalog):
    user = make_user()
    verified = create_exercise(user, catalog, "Squat", images=1)
    verify(verified["id"])
    custom = create_exercise(user, catalog, "My Custom Squat", images=1)
    [verified_image], [custom_image] = verified["image_urls"], custom["image_urls"]

    response = client.get(f"/v1/public/images/{verified_image}")
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "public, max-age=86400"

    # Images of custom exercises (and of chats, profiles...) stay behind the login
    assert client.get(f"/v1/public/images/{custom_image}").status_code == 404
    assert user.client.get(f"/v1/public/images/{custom_image}").status_code == 404
    assert client.get(f"/v1/public/images/{'0' * 64}").status_code == 404
    assert client.get("/v1/public/images/not-a-hash").status_code == 422

    # Not anymore once the exercise is deleted
    run_sql("UPDATE exercise SET deleted_at = now() WHERE id = :id", id=verified["id"])
    assert client.get(f"/v1/public/images/{verified_image}").status_code == 404


def test_public_library_in_a_language(client, make_exercise, catalog):
    squat = make_exercise("Squat")
    bench = make_exercise("Bench Press")
    run_sql(
        "INSERT INTO exercise_translations (exercise_id, language, name, aliases) VALUES (:id, 'de', 'Kniebeuge', '{}')",
        id=squat,
    )
    run_sql("INSERT INTO muscle_translations (muscle_id, language, name) VALUES (:id, 'de', 'Brustmuskel')", id=catalog.muscle_ids[0])

    german = client.get("/v1/public/exercises", params={"language": "de"}).json()
    english = client.get("/v1/public/exercises").json()
    unknown = client.get("/v1/public/exercises", params={"language": "xx"}).json()

    assert german["language"] == "de"
    # Sorted by the translated names, the untranslated ones in English
    assert [(e["id"], e["name"]) for e in german["exercises"]] == [(bench, "Bench Press"), (squat, "Kniebeuge")]
    assert german["exercises"][1]["aliases"] == ["Squat"]
    # The website finds its bundled image of the muscle by the English name
    assert (german["muscles"][0]["name"], german["muscles"][0]["english_name"]) == ("Brustmuskel", "Pectoralis")
    assert english["language"] == "en"
    assert [e["name"] for e in english["exercises"]] == ["Bench Press", "Squat"]
    assert unknown["language"] == "en"
    assert client.get("/v1/public/exercises", params={"language": "German"}).status_code == 422
