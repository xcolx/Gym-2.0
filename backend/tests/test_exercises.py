import pytest
from conftest import image_file_exists, new_uuid, png_bytes, run_sql


def exercise_form(catalog, **overrides) -> dict:
    return {
        "name": "Cable Fly",
        "muscle_group_id": catalog.muscle_group_id,
        "equipment_id": catalog.equipment_id,
        "primary_muscle_ids": [catalog.muscle_ids[0]],
        "secondary_muscle_ids": [catalog.muscle_ids[1]],
        "aliases": ["Fly", "cable fly", "Fly"],
        "reps": "true", "weights": "true", "time": "false", "intensity": "false", "distance": "false",
        **overrides,
    }


def create_exercise(user, catalog, images: int = 0, **overrides):
    files = [("images", (f"{i}.png", png_bytes(), "image/png")) for i in range(images)] or None
    return user.client.post("/v1/exercises", data=exercise_form(catalog, **overrides), files=files)


def test_create_exercise(make_user, catalog):
    user = make_user()

    response = create_exercise(user, catalog, images=2)

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["verified"] is False
    # Duplicates and the name itself are removed from the aliases
    assert body["aliases"] == ["Fly"]
    assert body["primary_muscle_ids"] == [catalog.muscle_ids[0]]
    assert body["secondary_muscle_ids"] == [catalog.muscle_ids[1]]
    assert len(body["image_urls"]) == 2 and all(image_file_exists(h) for h in body["image_urls"])


def test_create_exercise_validation(make_user, catalog):
    user = make_user()

    assert create_exercise(user, catalog, reps="false", weights="false").status_code == 422
    assert create_exercise(user, catalog, muscle_group_id=9999).status_code == 400
    assert create_exercise(user, catalog, secondary_muscle_ids=[catalog.muscle_ids[0]]).status_code == 400
    assert create_exercise(user, catalog, primary_muscle_ids=[9999]).status_code == 400
    assert create_exercise(user, catalog, images=11).status_code == 400


def test_create_exercise_with_client_uuid_is_idempotent(make_user, catalog):
    user = make_user()
    client_uuid = new_uuid()

    first = create_exercise(user, catalog, client_uuid=client_uuid).json()
    retry = create_exercise(user, catalog, client_uuid=client_uuid).json()

    assert first["id"] == retry["id"]


def test_exercise_list_contains_verified_and_own_exercises(make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    verified = make_exercise("Squat")
    own = create_exercise(alice, catalog, name="Mine").json()
    create_exercise(bob, catalog, name="Bob's", client_uuid=new_uuid())

    body = alice.client.get("/v1/exercises").json()

    assert sorted(e["id"] for e in body["exercises"]) == sorted([verified, own["id"]])
    # The client UUID is only included for the user's own exercises
    assert all(e["client_uuid"] is None for e in body["exercises"])


def test_exercise_delta(make_user, catalog):
    alice, bob = make_user(), make_user()
    since = alice.client.get("/v1/exercises").json()["sync_time"]

    exercise = create_exercise(alice, catalog).json()
    created = alice.client.get("/v1/exercises/delta", params={"last_sync_time": since}).json()
    alice.client.delete(f"/v1/exercises/{exercise['id']}")
    deleted = alice.client.get("/v1/exercises/delta", params={"last_sync_time": created["sync_time"]}).json()
    others = bob.client.get("/v1/exercises/delta", params={"last_sync_time": since}).json()

    assert [(u["id"], u["action"]) for u in created["updates"]] == [(exercise["id"], 0)]
    assert [(u["id"], u["action"]) for u in deleted["updates"]] == [(exercise["id"], 2)]
    assert others["updates"] == []


def test_update_exercise_images(make_user, catalog):
    user = make_user()
    exercise = create_exercise(user, catalog, images=2).json()
    kept, removed = exercise["image_urls"]

    response = user.client.put(
        f"/v1/exercises/{exercise['id']}",
        data={**exercise_form(catalog, name="Renamed"), "image_urls": [kept, "f" * 64]},
        files=[("images", ("new.png", png_bytes(), "image/png"))]
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["name"] == "Renamed"
    assert body["image_urls"][0] == kept and len(body["image_urls"]) == 2
    assert not image_file_exists(removed)


def test_only_creator_can_change_unverified_exercises(make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    exercise = create_exercise(alice, catalog).json()
    verified = make_exercise()

    assert bob.client.delete(f"/v1/exercises/{exercise['id']}").status_code == 404
    assert bob.client.put(f"/v1/exercises/{exercise['id']}", data=exercise_form(catalog)).status_code == 404
    assert alice.client.delete(f"/v1/exercises/{verified}").status_code == 403


def test_exercise_in_use_cannot_be_deleted_or_change_metrics(make_user, catalog):
    user = make_user()
    exercise = create_exercise(user, catalog).json()
    user.client.post("/v1/workouts", json={
        "name": "W", "date": "2024-06-01T18:30:00Z", "duration": 10, "in_progress": False,
        "exercises": [{"exercise_id": exercise["id"], "unilateral": False, "index": 0, "reps": [1], "weights": [1]}]
    })

    deleted = user.client.delete(f"/v1/exercises/{exercise['id']}")
    metrics = user.client.put(f"/v1/exercises/{exercise['id']}", data=exercise_form(catalog, time="true"))
    renamed = user.client.put(f"/v1/exercises/{exercise['id']}", data=exercise_form(catalog, name="Renamed"))

    assert deleted.status_code == metrics.status_code == 409
    assert renamed.status_code == 200


def set_like(user, exercise_id, like):
    return user.client.put(f"/v1/exercises/{exercise_id}/like", json={"like": like})


def get_likes(user) -> dict[int, bool]:
    return {like["exercise_id"]: like["like"] for like in user.client.get("/v1/exercises").json()["likes"]}


def test_like_and_dislike_exercises(make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    squat, bench = make_exercise("Squat"), make_exercise("Bench Press")
    own = create_exercise(alice, catalog).json()["id"]
    assert get_likes(alice) == {}

    assert set_like(alice, squat, True).status_code == 204
    assert set_like(alice, bench, True).status_code == 204
    assert set_like(alice, bench, False).status_code == 204
    assert set_like(alice, own, True).status_code == 204
    assert set_like(bob, squat, False).status_code == 204

    assert get_likes(alice) == {squat: True, bench: False, own: True}
    assert get_likes(bob) == {squat: False}


def test_take_a_like_back(make_user, make_exercise):
    alice, bob = make_user(), make_user()
    squat, bench = make_exercise("Squat"), make_exercise("Bench Press")
    set_like(alice, squat, True)
    set_like(alice, bench, False)
    set_like(bob, squat, True)

    # The second time there is nothing to delete anymore
    for _ in range(2):
        assert alice.client.delete(f"/v1/exercises/{squat}/like").status_code == 204

    assert get_likes(alice) == {bench: False}
    assert get_likes(bob) == {squat: True}
    assert run_sql("SELECT count(*) FROM exercise_like")[0][0] == 2


def test_exercise_delta_contains_all_likes(make_user, make_exercise):
    user = make_user()
    squat, bench = make_exercise("Squat"), make_exercise("Bench Press")
    set_like(user, squat, True)
    since = user.client.get("/v1/exercises").json()["sync_time"]
    set_like(user, bench, False)

    delta = user.client.get("/v1/exercises/delta", params={"last_sync_time": since}).json()

    assert delta["updates"] == []
    assert delta["likes"] == sorted(
        [{"exercise_id": squat, "like": True}, {"exercise_id": bench, "like": False}],
        key=lambda like: like["exercise_id"]
    )


def test_like_validation(client, make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    exercise_id = make_exercise()
    others = create_exercise(bob, catalog).json()["id"]
    deleted = create_exercise(alice, catalog).json()["id"]
    alice.client.delete(f"/v1/exercises/{deleted}")

    for invalid in ("love", None, 2):
        assert set_like(alice, exercise_id, invalid).status_code == 422
    for not_found in (others, deleted, 999999):
        response = set_like(alice, not_found, True)
        assert response.status_code == 404
        assert response.json()["error"] == "ExerciseNotFoundError"
    assert client.put(f"/v1/exercises/{exercise_id}/like", json={"like": True}).status_code == 401
    assert client.delete(f"/v1/exercises/{exercise_id}/like").status_code == 401
    assert get_likes(alice) == {}


def set_note(user, exercise_id, note):
    return user.client.put(f"/v1/exercises/{exercise_id}/note", json={"note": note})


def get_notes(user) -> dict[int, str]:
    return {note["exercise_id"]: note["note"] for note in user.client.get("/v1/exercises").json()["notes"]}


def test_write_and_change_exercise_notes(make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    squat, bench = make_exercise("Squat"), make_exercise("Bench Press")
    own = create_exercise(alice, catalog).json()["id"]
    assert get_notes(alice) == {}

    assert set_note(alice, squat, "  Seat 4\nMore weight next time  ").status_code == 204
    assert set_note(alice, bench, "Bar at 5").status_code == 204
    assert set_note(alice, bench, "Bar at 6").status_code == 204
    assert set_note(alice, own, "x" * 256).status_code == 204
    assert set_note(bob, squat, "Wide stance").status_code == 204

    assert get_notes(alice) == {squat: "Seat 4\nMore weight next time", bench: "Bar at 6", own: "x" * 256}
    assert get_notes(bob) == {squat: "Wide stance"}


def test_delete_exercise_notes(make_user, make_exercise):
    alice, bob = make_user(), make_user()
    squat, bench, deadlift = make_exercise("Squat"), make_exercise("Bench Press"), make_exercise("Deadlift")
    for exercise_id in (squat, bench, deadlift):
        set_note(alice, exercise_id, "Note")
    set_note(bob, squat, "Note of Bob")

    # The second time there is nothing to delete anymore
    for _ in range(2):
        assert alice.client.delete(f"/v1/exercises/{squat}/note").status_code == 204
    # An empty note deletes it as well
    assert set_note(alice, bench, " \n ").status_code == 204

    assert get_notes(alice) == {deadlift: "Note"}
    assert get_notes(bob) == {squat: "Note of Bob"}
    assert run_sql("SELECT count(*) FROM exercise_note")[0][0] == 2


def test_exercise_delta_contains_all_notes(make_user, make_exercise):
    user = make_user()
    squat, bench = make_exercise("Squat"), make_exercise("Bench Press")
    set_note(user, squat, "Seat 4")
    since = user.client.get("/v1/exercises").json()["sync_time"]
    set_note(user, bench, "Bar at 6")

    delta = user.client.get("/v1/exercises/delta", params={"last_sync_time": since}).json()

    assert delta["updates"] == []
    assert delta["notes"] == sorted(
        [{"exercise_id": squat, "note": "Seat 4"}, {"exercise_id": bench, "note": "Bar at 6"}],
        key=lambda note: note["exercise_id"]
    )


def test_note_validation(client, make_user, catalog, make_exercise):
    alice, bob = make_user(), make_user()
    exercise_id = make_exercise()
    others = create_exercise(bob, catalog).json()["id"]
    deleted = create_exercise(alice, catalog).json()["id"]
    alice.client.delete(f"/v1/exercises/{deleted}")

    for invalid in ("x" * 257, None, 2):
        assert set_note(alice, exercise_id, invalid).status_code == 422
    for not_found in (others, deleted, 999999):
        response = set_note(alice, not_found, "Note")
        assert response.status_code == 404
        assert response.json()["error"] == "ExerciseNotFoundError"
    assert client.put(f"/v1/exercises/{exercise_id}/note", json={"note": "Note"}).status_code == 401
    assert client.delete(f"/v1/exercises/{exercise_id}/note").status_code == 401
    assert get_notes(alice) == {}


def test_catalog_endpoints(make_user, catalog):
    user = make_user()

    assert [e["id"] for e in user.client.get("/v1/exercises/equipment").json()] == [catalog.equipment_id]
    assert [g["id"] for g in user.client.get("/v1/exercises/muscle-groups").json()] == [catalog.muscle_group_id]
    assert sorted(m["id"] for m in user.client.get("/v1/exercises/muscles").json()) == sorted(catalog.muscle_ids)


@pytest.mark.parametrize("path", ["/v1/exercises", "/v1/exercises/equipment", "/v1/exercises/muscle-groups", "/v1/exercises/muscles"])
def test_exercise_endpoints_require_a_session(client, path):
    assert client.get(path).status_code == 401
