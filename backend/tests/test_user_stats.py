"""Who can see the stats of a user (privacy_preferences.share_stats) and the points of their graphs."""
import pytest
from conftest import make_friends, read_takeout, run_sql

EMPTY: dict[str, list] = {"workouts": [], "trained": [], "sets": [], "reps": [], "volume": [], "distance": []}


def share_stats(user, value: str) -> None:
    response = user.client.patch("/v1/users/me", json={"share_stats": value})
    assert response.status_code == 200, response.text


def add_workout(user, date: str, duration: int = 60, in_progress: bool = False, exercises: list | None = None) -> dict:
    response = user.client.post("/v1/workouts", json={
        "name": "Secret name", "date": date, "duration": duration, "in_progress": in_progress, "exercises": exercises or []
    })
    assert response.status_code == 201, response.text
    return response.json()


def exercise(exercise_id: int, unilateral: bool = False, **sets) -> dict:
    values = {"reps": None, "weights": None, "time": None, "intensity": None, "distance": None, **sets}
    return {"exercise_id": exercise_id, "unilateral": unilateral, "index": 0, **values}


def points(*values: tuple[str, float]) -> list[dict]:
    return [{"date": date, "value": value} for date, value in values]


# The setting


def test_friends_can_see_the_stats_by_default(make_user):
    user = make_user()

    assert user.client.get("/v1/users/me").json()["share_stats"] == "friends"
    # Also once another privacy preference created the row
    user.client.patch("/v1/users/me", json={"share_workouts": False})
    assert user.client.get("/v1/users/me").json()["share_stats"] == "friends"


@pytest.mark.parametrize("value", ["no_one", "friends", "everyone"])
def test_set_share_stats(make_user, value):
    user = make_user()

    share_stats(user, value)

    body = user.client.get("/v1/users/me").json()
    assert body["share_stats"] == value
    # The other preference keeps its default
    assert body["share_workouts"] is True


def test_invalid_share_stats(make_user):
    user = make_user()

    assert user.client.patch("/v1/users/me", json={"share_stats": None}).status_code == 400
    assert user.client.patch("/v1/users/me", json={"share_stats": "enemies"}).status_code == 422


def test_takeout_contains_share_stats(make_user):
    user = make_user()
    share_stats(user, "no_one")

    takeout, _ = read_takeout(user.client.get("/v1/users/me/takeout"))

    assert takeout["account"]["privacy_preferences"]["share_stats_with"] == "no_one"


# Who can see the stats


@pytest.mark.parametrize(("value", "as_friend", "visible"), [
    ("no_one", True, False),
    ("no_one", False, False),
    ("friends", True, True),
    ("friends", False, False),
    ("everyone", True, True),
    ("everyone", False, True),
])
def test_visibility(make_user, value, as_friend, visible):
    alice, bob = make_user("alice"), make_user("bob")
    if as_friend:
        make_friends(alice, bob)
    share_stats(alice, value)

    profile = bob.client.get(f"/v1/users/{alice.id}").json()
    found = bob.client.get("/v1/users", params={"username": "alice"}).json()
    response = bob.client.get(f"/v1/users/{alice.id}/stats")

    assert profile["stats_visibility"] is visible and found["stats_visibility"] is visible
    # The setting itself is only for alice
    assert profile["share_stats"] is None
    if as_friend:
        assert bob.client.get("/v1/users/me/friends").json()[0]["stats_visibility"] is visible
    if visible:
        assert response.status_code == 200 and response.json() == EMPTY
    else:
        assert response.status_code == 403 and response.json()["reason"] == "stats_not_visible"


def test_visibility_follows_the_friendship(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    assert bob.client.get(f"/v1/users/{alice.id}/stats").status_code == 200

    alice.client.delete(f"/v1/users/me/friends/{bob.id}")

    assert bob.client.get(f"/v1/users/{alice.id}/stats").status_code == 403


def test_visibility_in_friend_requests(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    share_stats(alice, "everyone")
    alice.client.post(f"/v1/users/me/friend-requests/{bob.id}")

    assert bob.client.get("/v1/users/me/friend-requests").json()[0]["sender"]["stats_visibility"] is True
    assert alice.client.get("/v1/users/me/friend-requests/sent").json()[0]["receiver"]["stats_visibility"] is False
    accepted = bob.client.patch(f"/v1/users/me/friend-requests/{alice.id}", json={"status": True}).json()
    assert accepted["new_friend"]["stats_visibility"] is True


@pytest.mark.parametrize("alice_blocks", [True, False])
def test_not_between_blocked_users(make_user, alice_blocks):
    alice, bob = make_user("alice"), make_user("bob")
    share_stats(alice, "everyone")
    blocker, blocked = (alice, bob) if alice_blocks else (bob, alice)
    assert blocker.client.put(f"/v1/users/me/blocked-users/{blocked.id}").status_code == 201

    response = bob.client.get(f"/v1/users/{alice.id}/stats")

    assert response.status_code == 403 and response.json()["reason"] == "profile_not_accessible"
    assert blocker.client.get("/v1/users/me/blocked-users").json()[0]["stats_visibility"] is False


def test_own_stats_are_always_visible(make_user):
    user = make_user()
    share_stats(user, "no_one")

    assert user.client.get(f"/v1/users/{user.id}/stats").status_code == 200
    assert user.client.get("/v1/users/me").json()["stats_visibility"] is None


def test_stats_of_missing_users(make_user, client):
    user = make_user()

    assert user.client.get("/v1/users/999999/stats").status_code == 404
    assert client.get(f"/v1/users/{user.id}/stats").status_code == 401


# The points


def test_points_are_running_totals_per_day(make_user, make_exercise):
    user = make_user()
    bench = make_exercise("Bench Press")
    run = make_exercise("Run", reps=False, weights=False, distance=True)
    curl = make_exercise("Curl")
    # Two on the same day in Zurich, the first one late in the evening of the day before in UTC
    add_workout(user, "2026-03-01T23:30:00+00:00", 30, exercises=[exercise(bench, reps=[10, None, 5], weights=[50.5, 60, None])])
    add_workout(user, "2026-03-02T10:00:00+00:00", 45, exercises=[exercise(run, distance=[1000.5, None])])
    # Added later, but older. A unilateral set has two entries.
    add_workout(user, "2026-02-01T10:00:00+00:00", 20, exercises=[exercise(curl, unilateral=True, reps=[8, 8, 6, 6], weights=[10, 10, 10, 10])])

    body = user.client.get(f"/v1/users/{user.id}/stats").json()

    assert body == {
        "workouts": points(("2026-02-01", 1), ("2026-03-02", 3)),
        "trained": points(("2026-02-01", 20), ("2026-03-02", 95)),
        "sets": points(("2026-02-01", 2), ("2026-03-02", 7)),
        "reps": points(("2026-02-01", 28), ("2026-03-02", 43)),
        "volume": points(("2026-02-01", 280), ("2026-03-02", 785)),
        "distance": points(("2026-03-02", 1000.5)),
    }


def test_only_finished_workouts_that_are_not_deleted_count(make_user):
    user = make_user()
    add_workout(user, "2026-03-01T10:00:00+00:00", in_progress=True)
    deleted = add_workout(user, "2026-03-02T10:00:00+00:00")
    assert user.client.delete(f"/v1/workouts/{deleted['id']}").status_code == 204

    assert user.client.get(f"/v1/users/{user.id}/stats").json() == EMPTY


def test_days_are_in_the_time_zone_of_the_user(make_user):
    user = make_user()
    run_sql("UPDATE \"user\" SET timezone = 'America/New_York' WHERE id = :id", id=user.id)
    add_workout(user, "2026-03-02T03:00:00+00:00")

    assert user.client.get(f"/v1/users/{user.id}/stats").json()["workouts"] == points(("2026-03-01", 1))
