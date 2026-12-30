"""The feed of the posted workouts (workout.post), the congrats and the comments on them."""
from datetime import UTC, datetime, timedelta

import pytest
from conftest import make_friends, new_uuid, read_takeout, run_sql

from app.core import content_filter
from app.db.models import ExerciseMuscle, ExerciseTranslation
from app.schemas.posts import MAX_COMMENT_LENGTH

MONDAY = datetime(2026, 12, 21, 18, tzinfo=UTC)


def add_workout(user, *exercise_ids: int, name: str = "Push", date: datetime = MONDAY, post: bool = True, **fields) -> int:
    response = user.client.post("/v1/workouts", json={
        "name": name, "date": date.isoformat(), "duration": 60, "in_progress": False, "post": post,
        "exercises": [
            {"exercise_id": exercise_id, "unilateral": False, "index": index, "reps": [10, 8], "weights": [50, 60]}
            for index, exercise_id in enumerate(exercise_ids)
        ],
        **fields
    })
    assert response.status_code == 201, response.text
    return response.json()["id"]


def feed(user, **params) -> list[dict]:
    response = user.client.get("/v1/posts", params=params)
    assert response.status_code == 200, response.text
    return response.json()["posts"]


def ids(posts: list[dict]) -> list[int]:
    return [post["workout_id"] for post in posts]


def comment(user, workout_id: int, content: str = "Strong!", **fields):
    return user.client.post(f"/v1/posts/{workout_id}/comments", json={"content": content, **fields})


@pytest.fixture
def friends(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    return alice, bob


# The settings


def test_workouts_are_not_posted_by_default(make_user):
    user = make_user()
    created = user.client.post("/v1/workouts", json={
        "name": "Push", "date": MONDAY.isoformat(), "duration": 60, "in_progress": False, "exercises": []
    }).json()

    assert created["post"] is False
    assert feed(user, by="me") == []


def test_post_a_workout_later_and_take_it_back(friends):
    alice, bob = friends
    workout_id = add_workout(alice, post=False)
    sync_time = alice.client.get("/v1/workouts").json()["sync_time"]

    response = alice.client.patch(f"/v1/workouts/{workout_id}", json={"post": True})

    assert response.status_code == 200 and response.json()["post"] is True
    # The other devices of the user learn about it
    [update] = alice.client.get("/v1/workouts/delta", params={"last_sync_time": sync_time}).json()["updates"]
    assert update["post"] is True
    assert ids(feed(bob)) == [workout_id]
    # An app that doesn't know posts leaves it as it is
    assert alice.client.patch(f"/v1/workouts/{workout_id}", json={"name": "Pull"}).json()["post"] is True

    alice.client.patch(f"/v1/workouts/{workout_id}", json={"post": False})
    assert feed(bob) == []


def test_post_cannot_be_null(make_user):
    user = make_user()

    assert user.client.patch(f"/v1/workouts/{add_workout(user)}", json={"post": None}).status_code == 422


def test_auto_post(make_user):
    user = make_user()
    assert user.client.get("/v1/users/me").json()["auto_post"] is False

    assert user.client.patch("/v1/users/me", json={"auto_post": True}).status_code == 200

    body = user.client.get("/v1/users/me").json()
    # The other preferences keep their defaults
    assert (body["auto_post"], body["share_workouts"], body["share_stats"]) == (True, True, "friends")
    assert user.client.patch("/v1/users/me", json={"auto_post": None}).status_code == 400


def test_auto_post_is_only_for_the_user(friends):
    alice, bob = friends

    assert bob.client.get(f"/v1/users/{alice.id}").json()["auto_post"] is None


# The feed


def test_a_post(friends, make_exercise, catalog, db):
    alice, bob = friends
    chest, triceps = catalog.muscle_ids
    bench, dips = make_exercise("Bench Press"), make_exercise("Dips", verified=False, user_id=alice.id)
    db.add_all([
        ExerciseMuscle(exercise_id=bench, muscle_id=chest, is_primary=True),
        ExerciseMuscle(exercise_id=bench, muscle_id=triceps, is_primary=False),
        ExerciseMuscle(exercise_id=dips, muscle_id=chest, is_primary=False),
    ])
    db.commit()
    workout_id = add_workout(alice, bench, dips, notes="With bob")

    [post] = feed(bob)

    assert post == {
        "workout_id": workout_id,
        "user": {"id": alice.id, "username": "alice", "profile_image_url": "", "profile_icon_url": "", "scheme_color": None},
        "name": "Push",
        "date": "2026-12-21T18:00:00+00:00",
        "duration": 60,
        "notes": "With bob",
        "exercises": [
            {"exercise_id": bench, "name": "Bench Press", "sets": 2}, {"exercise_id": dips, "name": "Dips", "sets": 2}
        ],
        # Primary in one exercise and secondary in the other: only primary
        "primary_muscle_ids": [chest],
        "secondary_muscle_ids": [triceps],
        "congrats": 0,
        "congratulated": False,
        "comments": 0,
    }


def test_exercise_names_are_in_the_language_of_the_reader(friends, make_exercise, db):
    alice, bob = friends
    bench = make_exercise("Bench Press")
    db.add(ExerciseTranslation(exercise_id=bench, language="de", name="Bankdrücken"))
    db.commit()
    add_workout(alice, bench)
    bob.client.patch("/v1/users/me", json={"data_language": "de"})

    assert feed(bob)[0]["exercises"][0]["name"] == "Bankdrücken"
    assert feed(alice, by="me")[0]["exercises"][0]["name"] == "Bench Press"


def test_own_posts_are_separate(friends):
    alice, bob = friends
    of_alice, of_bob = add_workout(alice), add_workout(bob)

    assert ids(feed(alice)) == ids(feed(alice, by="friends")) == [of_bob]
    assert ids(feed(alice, by="me")) == [of_alice]


def test_only_friends_see_posts(make_user):
    alice, stranger = make_user(), make_user()
    workout_id = add_workout(alice)

    assert feed(stranger) == []
    for response in (
        stranger.client.get(f"/v1/posts/{workout_id}/comments"),
        comment(stranger, workout_id),
        stranger.client.put(f"/v1/posts/{workout_id}/congrats"),
    ):
        assert response.status_code == 404 and response.json()["reason"] == "post_not_found"

    make_friends(alice, stranger)
    assert ids(feed(stranger)) == [workout_id]

    alice.client.delete(f"/v1/users/me/friends/{stranger.id}")
    assert feed(stranger) == []


@pytest.mark.parametrize("blocks", ["alice", "bob"])
def test_blocked_users_see_no_posts(friends, blocks):
    alice, bob = friends
    workout_id = add_workout(alice)
    blocker, blocked = (alice, bob) if blocks == "alice" else (bob, alice)
    # Without the friendship that blocking ends, so only the block counts
    run_sql('INSERT INTO blocked_users (user_id, blocked_id, since) VALUES (:a, :b, now())', a=blocker.id, b=blocked.id)

    assert feed(bob) == []
    assert bob.client.get(f"/v1/posts/{workout_id}/comments").status_code == 404


def test_posts_that_are_not_shown(friends):
    alice, bob = friends
    in_progress = add_workout(alice, in_progress=True)
    deleted = add_workout(alice)
    private = add_workout(alice, post=False)
    alice.client.delete(f"/v1/workouts/{deleted}")

    assert feed(bob) == feed(alice, by="me") == []
    for workout_id in (in_progress, deleted, private):
        assert bob.client.put(f"/v1/posts/{workout_id}/congrats").status_code == 404


def test_posts_of_deleted_users_are_not_shown(friends):
    alice, bob = friends
    add_workout(alice)
    run_sql('UPDATE "user" SET deleted_at = now() WHERE id = :id', id=alice.id)

    assert feed(bob) == []


def test_pages(friends):
    alice, bob = friends
    # Two at the same time, which only their IDs order
    dates = [MONDAY, MONDAY + timedelta(days=2), MONDAY + timedelta(days=1), MONDAY + timedelta(days=1), MONDAY - timedelta(days=1)]
    created = [add_workout(alice, date=date) for date in dates]

    pages, cursor = [], None
    while True:
        body = bob.client.get("/v1/posts", params={"limit": 2, **({"cursor": cursor} if cursor else {})}).json()
        pages.append(ids(body["posts"]))
        cursor = body["next_cursor"]
        if cursor is None:
            break

    assert pages == [[created[1], created[3]], [created[2], created[0]], [created[4]]]


def test_a_full_last_page_has_no_cursor(friends):
    alice, bob = friends
    add_workout(alice)

    assert bob.client.get("/v1/posts", params={"limit": 1}).json()["next_cursor"] is None


@pytest.mark.parametrize("cursor", ["x", "_1", "2026-12-21T18:00:00+00:00_x", "2026-12-21T18:00:00+00:00_99999999999"])
def test_invalid_cursor(make_user, cursor):
    assert make_user().client.get("/v1/posts", params={"cursor": cursor}).status_code == 400


def test_the_feed_needs_a_session(client):
    assert client.get("/v1/posts").status_code == 401


# Congrats


def test_congratulate_and_take_it_back(friends):
    alice, bob = friends
    workout_id = add_workout(alice)

    for _ in range(2):  # The second time changes nothing
        assert bob.client.put(f"/v1/posts/{workout_id}/congrats").status_code == 204

    assert [(p["congrats"], p["congratulated"]) for p in feed(bob)] == [(1, True)]
    assert [(p["congrats"], p["congratulated"]) for p in feed(alice, by="me")] == [(1, False)]

    for _ in range(2):
        assert bob.client.delete(f"/v1/posts/{workout_id}/congrats").status_code == 204
    assert [(p["congrats"], p["congratulated"]) for p in feed(bob)] == [(0, False)]


# Comments


def test_comment_on_a_post(friends):
    alice, bob = friends
    workout_id = add_workout(alice)

    response = comment(bob, workout_id, "  Strong!  ")
    comment(alice, workout_id, "Thanks")

    assert response.status_code == 201
    assert response.json()["content"] == "Strong!" and response.json()["user"]["username"] == "bob"
    comments = bob.client.get(f"/v1/posts/{workout_id}/comments").json()
    assert [(c["user"]["id"], c["content"]) for c in comments] == [(bob.id, "Strong!"), (alice.id, "Thanks")]
    assert comments[0] == response.json()
    assert feed(bob)[0]["comments"] == 2


@pytest.mark.parametrize("content", ["", "   ", "a" * (MAX_COMMENT_LENGTH + 1)])
def test_invalid_comments(friends, content):
    alice, bob = friends

    assert comment(bob, add_workout(alice), content).status_code == 422


def test_a_comment_sent_twice_is_created_once(friends):
    alice, bob = friends
    workout_id, client_uuid = add_workout(alice), new_uuid()

    first, second = (comment(bob, workout_id, client_uuid=client_uuid) for _ in range(2))

    assert first.json() == second.json()
    assert feed(bob)[0]["comments"] == 1


def test_who_can_delete_a_comment(make_user):
    alice, bob, carol = make_user(), make_user(), make_user()
    make_friends(alice, bob)
    make_friends(alice, carol)
    workout_id = add_workout(alice)
    first, second = (comment(bob, workout_id).json()["id"] for _ in range(2))

    # Neither the author nor the user of the post
    response = carol.client.delete(f"/v1/posts/{workout_id}/comments/{first}")
    assert response.status_code == 404 and response.json()["reason"] == "comment_not_found"
    # Only below its own post
    assert bob.client.delete(f"/v1/posts/{add_workout(alice)}/comments/{first}").status_code == 404

    assert alice.client.delete(f"/v1/posts/{workout_id}/comments/{first}").status_code == 204
    # The author also once they aren't friends anymore
    alice.client.delete(f"/v1/users/me/friends/{bob.id}")
    assert bob.client.delete(f"/v1/posts/{workout_id}/comments/{second}").status_code == 204
    assert alice.client.get(f"/v1/posts/{workout_id}/comments").json() == []


def test_comments_of_blocked_and_deleted_users_are_hidden(make_user):
    alice, bob, carol, dave = make_user(), make_user(), make_user(), make_user()
    for friend in (bob, carol, dave):
        make_friends(alice, friend)
    workout_id = add_workout(alice)
    for friend in (bob, carol, dave):
        comment(friend, workout_id)
        friend.client.put(f"/v1/posts/{workout_id}/congrats")
    bob.client.put(f"/v1/users/me/blocked-users/{carol.id}")
    run_sql('UPDATE "user" SET deleted_at = now() WHERE id = :id', id=dave.id)

    def authors(user) -> set[int]:
        return {c["user"]["id"] for c in user.client.get(f"/v1/posts/{workout_id}/comments").json()}

    assert authors(bob) == {bob.id} and authors(carol) == {carol.id}
    assert authors(alice) == {bob.id, carol.id}
    assert feed(bob)[0]["comments"] == 1
    [post] = feed(alice, by="me")
    assert (post["comments"], post["congrats"]) == (2, 2)


def test_the_word_filter_rejects_and_reports_comments(friends):
    alice, bob = friends
    workout_id = add_workout(alice)

    response = comment(bob, workout_id, "kys")

    assert response.status_code == 400 and response.json()["reason"] == "message_objectionable"
    assert alice.client.get(f"/v1/posts/{workout_id}/comments").json() == []
    [[reason, user_id, text]] = run_sql("SELECT reason, reported_user_id, message_text FROM report")
    assert reason == f"{content_filter.REJECTED_MESSAGE_REASON} to post {workout_id}"
    assert (user_id, text) == (bob.id, "kys")


# The data of the user


def test_takeout(friends):
    alice, bob = friends
    workout_id = add_workout(alice)
    comment(bob, workout_id)
    bob.client.put(f"/v1/posts/{workout_id}/congrats")
    alice.client.patch("/v1/users/me", json={"auto_post": True})

    of_alice, _ = read_takeout(alice.client.get("/v1/users/me/takeout"))
    of_bob, _ = read_takeout(bob.client.get("/v1/users/me/takeout"))

    assert of_alice["workouts"][0]["posted"] is True
    assert of_alice["account"]["privacy_preferences"]["post_workouts_automatically"] is True
    # Only what the user wrote
    assert of_alice["post_comments"] == of_alice["post_congrats"] == []
    assert of_bob["post_congrats"] == [{"workout_id": workout_id}]
    assert [(c["workout_id"], c["content"]) for c in of_bob["post_comments"]] == [(workout_id, "Strong!")]


def test_removing_a_workout_removes_its_congrats_and_comments(friends):
    alice, bob = friends
    workout_id = add_workout(alice)
    comment(bob, workout_id)
    bob.client.put(f"/v1/posts/{workout_id}/congrats")

    run_sql("DELETE FROM workout WHERE id = :id", id=workout_id)

    assert run_sql("SELECT (SELECT count(*) FROM post_congrats) + (SELECT count(*) FROM post_comments)") == [(0,)]
