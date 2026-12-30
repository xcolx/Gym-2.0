"""The notifications that a friend is working out (push_service.announce_workouts) and the notification preferences."""
import time
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from conftest import make_friends, read_takeout, run_sql
from test_push_notifications import clear_queue, create_direct, create_group, queued, register_iphone

from app.core.config import settings
from app.db.session import SessionLocal
from app.jobs import push as job
from app.services import maintenance_service, push_service


@pytest.fixture(autouse=True)
def push_keys(monkeypatch):
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "apns-test-key")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "vapid-test-key")


@pytest.fixture
def friends(make_user):
    """alice is friends with bob and carol, all with an iPhone"""
    alice, bob, carol = make_user("alice"), make_user("bob"), make_user("carol")
    make_friends(alice, bob)
    make_friends(alice, carol)
    for user in (alice, bob, carol):
        register_iphone(user)
    clear_queue()
    return alice, bob, carol


def start_workout(user, started_at: datetime | None = None, in_progress: bool = True) -> dict:
    """A workout without exercises that started at started_at (6 minutes ago by default)."""
    started_at = started_at or datetime.now(UTC) - timedelta(minutes=6)
    response = user.client.post("/v1/workouts", json={
        "name": "Push Day", "date": started_at.isoformat(), "duration": 0, "in_progress": in_progress, "exercises": []
    })
    assert response.status_code == 201, response.text
    return response.json()


def announce() -> int:
    with SessionLocal() as db:
        taken = push_service.announce_workouts(db)
        db.commit()
    return taken


def is_announced(workout: dict) -> bool:
    return run_sql("SELECT announced FROM workout WHERE id = :id", id=workout["id"])[0].announced


def friend_workout_titles(user) -> list[str]:
    return [payload["title"] for payload in queued(user) if payload["kind"] == "friend_workout"]


def set_preferences(user, **preferences) -> None:
    response = user.client.patch("/v1/users/me", json=preferences)
    assert response.status_code == 200, response.text


def test_friends_are_told_after_five_minutes(friends):
    alice, bob, carol = friends
    workout = start_workout(alice)

    assert announce() == 1

    expected = {"kind": "friend_workout", "title": "alice is working out", "body": "Perfect timing to get your own workout in today. Let's go!", "badge": 0,
                "thread": "friends", "user_id": alice.id}
    assert queued(bob) == [expected]
    assert queued(carol) == [expected]
    assert queued(alice) == []
    assert is_announced(workout)
    # Only once
    clear_queue()
    assert announce() == 0
    assert queued() == []


def test_not_before_five_minutes(friends):
    alice, bob, _ = friends
    workout = start_workout(alice, started_at=datetime.now(UTC) - timedelta(minutes=2))

    assert announce() == 0

    assert queued(bob) == []
    assert not is_announced(workout)
    with SessionLocal() as db:
        seconds = push_service.crud.seconds_until_next_announcement(db, push_service.FRIEND_WORKOUT_DELAY)
    assert seconds is not None and 170 < seconds <= 180


def test_finished_and_deleted_workouts_are_not_announced(friends):
    alice, bob, _ = friends
    start_workout(alice, in_progress=False)
    deleted = start_workout(alice)
    assert alice.client.delete(f"/v1/workouts/{deleted['id']}").status_code == 204
    finished = start_workout(alice)
    response = alice.client.patch(f"/v1/workouts/{finished['id']}", json={"in_progress": False, "duration": 4})
    assert response.status_code == 200, response.text

    assert announce() == 0

    assert queued(bob) == []


def test_old_workouts_are_not_announced(friends):
    """E.g. a workout continued days later, or one that was only synced hours after it started"""
    alice, bob, _ = friends
    workout = start_workout(alice, started_at=datetime.now(UTC) - timedelta(hours=4))

    assert announce() == 1

    assert queued(bob) == []
    assert is_announced(workout)


def test_not_to_friends_who_already_started_a_workout_today(friends):
    alice, bob, carol = friends
    now = datetime.now(UTC)
    # Earlier today in bob's time zone, also right after midnight there
    _, start_of_day = push_service.local_day(now, push_service.DEFAULT_TIMEZONE)
    start_workout(bob, started_at=max(now - timedelta(minutes=50), start_of_day), in_progress=False)
    start_workout(alice)

    announce()

    assert queued(bob) == []
    assert friend_workout_titles(carol) == ["alice is working out"]


def test_today_is_the_day_in_the_recipients_time_zone(friends):
    alice, bob, carol = friends
    for user in (bob, carol):
        response = user.client.put("/v1/users/me/push-subscription", json={
            "platform": "apns", "token": f"{user.id:064x}", "sandbox": False, "timezone": "Pacific/Kiritimati"
        })
        assert response.status_code == 204, response.text
    # bob's workout was yesterday in his time zone (UTC+14), carol's today
    start_of_today = datetime.now(ZoneInfo("Pacific/Kiritimati")).replace(hour=0, minute=0, second=0, microsecond=0)
    start_workout(bob, started_at=start_of_today - timedelta(minutes=1), in_progress=False)
    start_workout(carol, started_at=start_of_today, in_progress=False)
    start_workout(alice)

    announce()

    assert friend_workout_titles(bob) == ["alice is working out"]
    assert friend_workout_titles(carol) == []
    assert run_sql("SELECT timezone FROM \"user\" WHERE id = :id", id=bob.id)[0].timezone == "Pacific/Kiritimati"


def test_users_who_dont_share_their_workouts(friends):
    alice, bob, _ = friends
    set_preferences(alice, share_workouts=False)
    workout = start_workout(alice)

    assert announce() == 1

    assert queued() == []
    assert is_announced(workout)


def test_users_who_dont_want_to_know(friends):
    alice, bob, carol = friends
    set_preferences(bob, notify_friend_workouts=False)
    start_workout(alice)

    announce()

    assert queued(bob) == []
    assert friend_workout_titles(carol) == ["alice is working out"]


def test_not_to_or_of_blocked_users(friends, make_user):
    alice, bob, carol = friends
    assert bob.client.put(f"/v1/users/me/blocked-users/{alice.id}").status_code == 201
    clear_queue()
    start_workout(alice)

    announce()

    assert queued(bob) == []
    assert friend_workout_titles(carol) == ["alice is working out"]


def test_only_to_friends(friends, make_user):
    alice, bob, _ = friends
    dave = make_user("dave")
    register_iphone(dave)
    clear_queue()
    start_workout(alice)

    announce()

    assert queued(dave) == []


def test_once_per_friend_and_three_friends_a_day(make_user):
    bob = make_user("bob")
    register_iphone(bob)
    others = [make_user(f"friend{number}") for number in range(5)]
    for other in others:
        make_friends(other, bob)
    clear_queue()
    # The first friend works out twice, then four others
    start_workout(others[0], started_at=datetime.now(UTC) - timedelta(minutes=20))
    start_workout(others[0], started_at=datetime.now(UTC) - timedelta(minutes=10))
    for other in others[1:]:
        start_workout(other)

    announce()

    assert friend_workout_titles(bob) == ["friend0 is working out", "friend1 is working out", "friend2 is working out"]
    assert run_sql("SELECT count(*) FROM push_friend_workout_notice WHERE recipient_id = :id", id=bob.id)[0][0] == 3


def test_recipients_without_devices_keep_their_limit(make_user):
    """A friend without a device isn't counted, so the notices of the day are left for when it registers"""
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    start_workout(alice)

    announce()

    assert run_sql("SELECT count(*) FROM push_friend_workout_notice")[0][0] == 0


def test_deleted_users_announce_nothing(friends):
    alice, bob, _ = friends
    start_workout(alice)
    run_sql("UPDATE \"user\" SET deleted_at = now() WHERE id = :id", id=alice.id)

    assert announce() == 1

    assert queued() == []


def test_nothing_is_queued_without_keys(friends, monkeypatch):
    alice, _, _ = friends
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "")
    workout = start_workout(alice)

    announce()

    assert queued() == []
    assert is_announced(workout)


def test_only_one_transaction_announces_at_a_time(friends):
    alice, bob, _ = friends
    start_workout(alice)

    with SessionLocal() as holder:
        assert push_service.crud.lock_announcements(holder)
        assert announce() == 0
        holder.rollback()

    assert announce() == 1


def test_worker_wakes_up_when_a_workout_is_due(friends, apns_key, vapid_key):
    alice, _, _ = friends
    start_workout(alice, started_at=datetime.now(UTC) - push_service.FRIEND_WORKOUT_DELAY + timedelta(seconds=0.5))
    worker = job.PushWorker(push_service.Senders(apns=None, web=None))
    try:
        worker.listen()
        started = time.monotonic()
        worker.wait()
        assert 0.2 < time.monotonic() - started < 3
    finally:
        worker.close()


def test_worker_announces_in_batches(friends, apns_key, vapid_key, monkeypatch):
    alice, bob, _ = friends
    start_workout(alice)
    worker = job.PushWorker(push_service.Senders(apns=None, web=None))
    monkeypatch.setattr(job, "BATCH_SIZE", 1)
    start_workout(bob, started_at=datetime.now(UTC) - timedelta(hours=5))

    worker.announce()

    assert run_sql("SELECT count(*) FROM workout WHERE NOT announced")[0][0] == 0


def test_prune_removes_the_notices_of_past_days(friends):
    alice, bob, _ = friends
    run_sql(
        "INSERT INTO push_friend_workout_notice (recipient_id, day, friend_id) VALUES"
        " (:bob, current_date - 3, :alice), (:bob, current_date, :alice)", bob=bob.id, alice=alice.id
    )

    with SessionLocal() as db:
        removed, _ = maintenance_service.remove_old_data(db)
        db.commit()

    assert removed["friend workout notification times"] == 1
    assert [row.day for row in run_sql("SELECT day FROM push_friend_workout_notice")] == [
        datetime.now(UTC).date()
    ]


# Preferences


def test_preferences_are_on_by_default(make_user):
    body = make_user().client.get("/v1/users/me").json()

    assert body["notify_friend_requests"] is True
    assert body["notify_messages"] is True
    assert body["notify_friend_workouts"] is True
    assert body["notify_workout_reminders"] is True
    assert body["share_workouts"] is True


def test_update_preferences(make_user):
    user = make_user()

    set_preferences(user, notify_messages=False, share_workouts=False)
    set_preferences(user, notify_friend_requests=False)

    body = user.client.get("/v1/users/me").json()
    assert (body["notify_friend_requests"], body["notify_messages"], body["notify_friend_workouts"],
            body["share_workouts"]) == (False, False, True, False)


def test_privacy_preferences_have_their_own_table(make_user):
    user = make_user()

    set_preferences(user, share_workouts=False)

    assert run_sql("SELECT share_workouts FROM privacy_preferences WHERE user_id = :id", id=user.id)[0][0] is False
    # The notification preferences keep no row, they are still all on
    assert run_sql("SELECT count(*) FROM notification_preferences WHERE user_id = :id", id=user.id)[0][0] == 0
    body = user.client.get("/v1/users/me").json()
    assert body["share_workouts"] is False and body["notify_friend_workouts"] is True


def test_preferences_cannot_be_empty(make_user):
    user = make_user()

    assert user.client.patch("/v1/users/me", json={"notify_messages": None}).status_code == 400
    assert user.client.patch("/v1/users/me", json={"share_workouts": None}).status_code == 400
    assert user.client.patch("/v1/users/me", json={"share_workouts": "maybe"}).status_code == 422


def test_preferences_are_only_returned_to_the_user(make_user):
    alice, bob = make_user(), make_user()
    make_friends(alice, bob)

    body = bob.client.get(f"/v1/users/{alice.id}").json()

    assert body.get("share_workouts") is None and body.get("notify_messages") is None


def test_messages_off_skips_messages_and_groups(friends):
    alice, bob, carol = friends
    set_preferences(bob, notify_messages=False)
    chat = create_direct(alice, bob)
    alice.client.post(f"/v1/chats/{chat['id']}/messages", data={"content": "Hi"})
    create_group(alice, [bob, carol])

    assert queued(bob) == []
    assert [payload["kind"] for payload in queued(carol)] == ["group_added"]


def test_friend_requests_off_skips_requests_and_acceptances(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    register_iphone(alice)
    register_iphone(bob)
    set_preferences(alice, notify_friend_requests=False)
    set_preferences(bob, notify_friend_requests=False)

    make_friends(alice, bob)

    assert queued() == []


def test_timezone_must_be_known(make_user):
    user = make_user()

    for timezone in ("Mars/Olympus", "../etc/passwd", "", "x" * 65):
        response = user.client.put("/v1/users/me/push-subscription", json={
            "platform": "apns", "token": f"{user.id:064x}", "sandbox": False, "timezone": timezone
        })
        assert response.status_code == 422, timezone
    # Older apps leave it out
    register_iphone(user)
    assert run_sql("SELECT timezone FROM \"user\" WHERE id = :id", id=user.id)[0].timezone == "Europe/Zurich"


def test_local_day_falls_back_for_unknown_time_zones():
    now = datetime(2026, 12, 13, 23, 30, tzinfo=UTC)

    assert push_service.local_day(now, "Europe/Zurich")[0].isoformat() == "2026-12-14"
    assert push_service.local_day(now, "America/New_York")[0].isoformat() == "2026-12-13"
    assert push_service.local_day(now, "Nowhere/Unknown") == push_service.local_day(now, "Europe/Zurich")


def test_takeout_contains_the_preferences_timezone_and_notices(friends):
    alice, bob, _ = friends
    set_preferences(alice, notify_messages=False)
    start_workout(alice)
    announce()

    takeout, _ = read_takeout(alice.client.get("/v1/users/me/takeout"))

    assert takeout["account"]["timezone"] == "Europe/Zurich"
    assert takeout["account"]["notification_preferences"] == {
        "friend_requests": True, "chat_messages": False, "friend_workouts": True, "workout_reminders": True
    }
    assert takeout["account"]["privacy_preferences"] == {
        "share_workouts_with_friends": True, "share_stats_with": "friends", "post_workouts_automatically": False
    }
    sent = takeout["friend_workout_notifications"]
    assert sorted(notice["username"] for notice in sent) == ["bob", "carol"]
    assert {notice["direction"] for notice in sent} == {"sent"}
