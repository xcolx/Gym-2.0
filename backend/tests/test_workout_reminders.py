"""
The last change of a workout in progress (workout.last_change) and the reminder to end a workout without a change for
20 minutes (push_service.remind_inactive_workouts).
"""
from datetime import UTC, datetime, timedelta

import pytest
from conftest import run_sql
from test_push_notifications import clear_queue, queued, register_iphone

from app.core.config import settings
from app.db.session import SessionLocal
from app.services import push_service
from app.services.push_service import WORKOUT_REMINDER_DELAY, WORKOUT_REMINDER_TITLE


@pytest.fixture(autouse=True)
def push_keys(monkeypatch):
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "apns-test-key")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "vapid-test-key")


@pytest.fixture
def alice(make_user):
    alice = make_user("alice")
    register_iphone(alice)
    clear_queue()
    return alice


def ago(minutes: float) -> datetime:
    return datetime.now(UTC) - timedelta(minutes=minutes)


def parse(value: str) -> datetime:
    return datetime.fromisoformat(value)


def start_workout(user, last_change: datetime | None = None, in_progress: bool = True, **fields) -> dict:
    """A workout without exercises that started an hour ago, with the last change if one is given."""
    body = {"name": "Push Day", "date": ago(60).isoformat(), "duration": 0, "in_progress": in_progress, "exercises": []}
    if last_change is not None:
        body["last_change"] = last_change.isoformat()
    response = user.client.post("/v1/workouts", json={**body, **fields})
    assert response.status_code == 201, response.text
    return response.json()


def patch(user, workout: dict, **fields) -> dict:
    response = user.client.patch(f"/v1/workouts/{workout['id']}", json=fields)
    assert response.status_code == 200, response.text
    return response.json()


def remind() -> int:
    with SessionLocal() as db:
        taken = push_service.remind_inactive_workouts(db)
        db.commit()
    return taken


def is_reminded(workout: dict) -> bool:
    return run_sql("SELECT inactivity_reminded FROM workout WHERE id = :id", id=workout["id"])[0].inactivity_reminded


# MARK: - The last change

def test_the_last_change_is_stored_and_returned(alice):
    last_change = ago(3).replace(microsecond=0)
    workout = start_workout(alice, last_change=last_change)
    assert parse(workout["last_change"]) == last_change

    later = ago(1).replace(microsecond=0)
    assert parse(patch(alice, workout, last_change=later.isoformat())["last_change"]) == later
    listed = alice.client.get("/v1/workouts").json()["workouts"]
    assert parse(listed[0]["last_change"]) == later

    assert patch(alice, workout, last_change=None)["last_change"] is None


def test_the_delta_carries_the_last_change(alice):
    workout = start_workout(alice, last_change=ago(5))
    sync_time = alice.client.get("/v1/workouts").json()["sync_time"]

    later = ago(1).replace(microsecond=0)
    patch(alice, workout, last_change=later.isoformat())

    delta = alice.client.get("/v1/workouts/delta", params={"last_sync_time": sync_time}).json()
    assert [parse(update["last_change"]) for update in delta["updates"]] == [later]


def test_a_last_change_in_the_future_counts_as_now(alice):
    workout = start_workout(alice, last_change=datetime.now(UTC) + timedelta(hours=2))

    assert parse(workout["last_change"]) <= datetime.now(UTC)


def test_without_a_last_change_the_time_of_the_request_counts(alice):
    """The apps that don't send it (iOS up to 4.3.0)"""
    workout = start_workout(alice)
    assert workout["last_change"] is None

    assert ago(1) < parse(patch(alice, workout, name="Pull Day")["last_change"])

    # Not for finished workouts
    assert start_workout(alice, in_progress=False)["last_change"] is None
    finished = patch(alice, workout, in_progress=False, duration=60)
    assert finished["last_change"] == patch(alice, workout, notes="Good one")["last_change"]


def test_deleting_an_exercise_of_a_workout_in_progress_is_a_change(alice, make_exercise):
    workout = start_workout(alice, last_change=ago(30), exercises=[
        {"exercise_id": make_exercise(), "unilateral": False, "index": 0, "reps": [10], "weights": [50]}
    ])

    response = alice.client.delete(f"/v1/workout-exercises/{workout['exercises'][0]['id']}")
    assert response.status_code == 204, response.text

    last_change = alice.client.get("/v1/workouts").json()["workouts"][0]["last_change"]
    assert ago(1) < parse(last_change)


# MARK: - The reminder

def test_reminded_after_20_minutes_without_a_change(alice):
    workout = start_workout(alice, last_change=ago(21))

    assert remind() == 1

    assert queued(alice) == [{
        "kind": "workout_reminder", "title": WORKOUT_REMINDER_TITLE,
        "body": "You haven't changed “Push Day” for 21 minutes. Tap to open it.", "badge": 0,
        "thread": f"workout-{workout['id']}", "workout_id": workout["id"],
    }]
    assert is_reminded(workout)
    # Only once
    clear_queue()
    assert remind() == 0
    assert queued() == []


def test_not_before_20_minutes(alice):
    workout = start_workout(alice, last_change=ago(17))

    assert remind() == 0

    assert queued(alice) == []
    assert not is_reminded(workout)
    with SessionLocal() as db:
        seconds = push_service.crud.seconds_until_next_reminder(db, WORKOUT_REMINDER_DELAY)
    assert seconds is not None and 170 < seconds <= 180


def test_a_new_change_reminds_again(alice):
    workout = start_workout(alice, last_change=ago(25))
    assert remind() == 1
    clear_queue()

    patch(alice, workout, last_change=ago(2).isoformat())
    assert not is_reminded(workout)
    assert remind() == 0

    patch(alice, workout, last_change=ago(22).isoformat())
    assert remind() == 1
    assert [payload["kind"] for payload in queued(alice)] == ["workout_reminder"]


def test_the_same_last_change_doesnt_remind_again(alice):
    last_change = ago(25)
    workout = start_workout(alice, last_change=last_change)
    assert remind() == 1

    patch(alice, workout, name="Pull Day", last_change=last_change.isoformat())

    assert is_reminded(workout)


def test_without_a_last_change_the_start_counts(alice):
    workout = start_workout(alice)

    assert remind() == 1

    assert [payload["workout_id"] for payload in queued(alice)] == [workout["id"]]


def test_finished_and_deleted_workouts_are_not_reminded(alice):
    start_workout(alice, last_change=ago(30), in_progress=False)
    deleted = start_workout(alice, last_change=ago(30))
    assert alice.client.delete(f"/v1/workouts/{deleted['id']}").status_code == 204
    finished = start_workout(alice, last_change=ago(30))
    patch(alice, finished, in_progress=False, duration=30)

    assert remind() == 0

    assert queued(alice) == []


def test_long_inactive_workouts_are_not_reminded(alice):
    """E.g. a last change that was only synced hours later"""
    workout = start_workout(alice, last_change=ago(7 * 60))

    assert remind() == 1

    assert queued(alice) == []
    assert is_reminded(workout)


def test_a_continued_workout_is_reminded_again(alice):
    workout = start_workout(alice, last_change=ago(30))
    patch(alice, workout, in_progress=False, duration=30)
    run_sql("UPDATE workout SET inactivity_reminded = true WHERE id = :id", id=workout["id"])

    patch(alice, workout, in_progress=True, last_change=ago(21).isoformat())

    assert not is_reminded(workout)
    assert remind() == 1


def test_turned_off_by_its_preference_only(alice, make_user):
    response = alice.client.patch("/v1/users/me", json={
        "notify_friend_requests": False, "notify_messages": False, "notify_friend_workouts": False
    })
    assert response.status_code == 200, response.text
    start_workout(alice, last_change=ago(21))
    assert remind() == 1
    assert len(queued(alice)) == 1
    clear_queue()

    bob = make_user("bob")
    register_iphone(bob)
    response = bob.client.patch("/v1/users/me", json={"notify_workout_reminders": False})
    assert response.status_code == 200, response.text
    assert bob.client.get("/v1/users/me").json()["notify_workout_reminders"] is False
    workout = start_workout(bob, last_change=ago(21))

    assert remind() == 1

    assert queued() == []
    # Not again once it's turned on, the next reminder needs a new change
    assert is_reminded(workout)
