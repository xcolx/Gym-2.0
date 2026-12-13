import json
import select
import uuid

import pytest
from conftest import login, make_friends, new_client, png_bytes, run_sql

from app.core.config import settings
from app.db.session import engine
from app.services.chat_service import LOCATION_PREVIEW
from app.services.push_service import MAX_BODY_LENGTH

WEB_KEYS = {"p256dh": "BER7QANpY49ssu45Mmhob-4r1dz13z4EQO7raTRawZ_89v3Ht6Upr3PRO-ix3BE16-F2pSYjbQGTzAIJBrkMWs0",
            "auth": "tBHItJI5svbpez7KI4CCXg"}


@pytest.fixture(autouse=True)
def push_keys(monkeypatch):
    """Both platforms on, as in production. Tests turn one off by setting its key empty."""
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "apns-test-key")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "vapid-test-key")


def register_iphone(user) -> None:
    token = f"{user.id:064x}"
    response = user.client.put("/v1/users/me/push-subscription",
                               json={"platform": "apns", "token": token, "sandbox": False})
    assert response.status_code == 204, response.text


def register_browser(user, client=None) -> None:
    endpoint = f"https://fcm.googleapis.com/fcm/send/{uuid.uuid4()}"
    response = (client or user.client).put("/v1/users/me/push-subscription",
                                           json={"platform": "web", "endpoint": endpoint, "keys": WEB_KEYS})
    assert response.status_code == 204, response.text


def queued(user=None) -> list[dict]:
    """The payloads queued for the user (or anyone), oldest first."""
    rows = run_sql(
        "SELECT s.user_id, o.payload FROM push_outbox o JOIN push_subscription s ON s.id = o.subscription_id ORDER BY o.id"
    )
    return [payload for user_id, payload in rows if user is None or user_id == user.id]


def platforms_queued(user) -> list[str]:
    rows = run_sql(
        "SELECT s.platform FROM push_outbox o JOIN push_subscription s ON s.id = o.subscription_id"
        " WHERE s.user_id = :user_id ORDER BY s.platform", user_id=user.id
    )
    return [row.platform for row in rows]


def clear_queue() -> None:
    run_sql("DELETE FROM push_outbox")


def create_direct(a, b) -> dict:
    response = a.client.post("/v1/chats", json={"user_id": b.id})
    assert response.status_code == 201, response.text
    return response.json()


def create_group(creator, members, name="Gym Crew") -> dict:
    response = creator.client.post("/v1/chats/groups", data={"name": name, "user_ids": [m.id for m in members]})
    assert response.status_code == 201, response.text
    return response.json()


def send(user, chat_id, content="Hello", **data) -> dict:
    response = user.client.post(f"/v1/chats/{chat_id}/messages", data={"content": content, **data})
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def friends(make_user):
    """alice, bob and carol, alice is friends with both, all with an iPhone"""
    alice, bob, carol = make_user("alice"), make_user("bob"), make_user("carol")
    make_friends(alice, bob)
    make_friends(alice, carol)
    for user in (alice, bob, carol):
        register_iphone(user)
    clear_queue()
    return alice, bob, carol


def test_direct_message(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)

    message = send(alice, chat["id"], "Training at 6?")

    assert queued(bob) == [{
        "kind": "message", "title": "alice", "body": "Training at 6?", "badge": 1, "thread": f"chat-{chat['id']}",
        "chat_id": chat["id"], "message_id": message["id"], "user_id": alice.id
    }]
    assert queued(alice) == []


def test_group_message_skips_muted_and_blocked_members(friends, make_user):
    alice, bob, carol = friends
    dave = make_user("dave")
    make_friends(alice, dave)
    register_iphone(dave)
    group = create_group(alice, [bob, carol, dave], name="Gym Crew")
    assert carol.client.put(f"/v1/chats/{group['id']}/mute").status_code == 204
    assert dave.client.put(f"/v1/users/me/blocked-users/{bob.id}").status_code == 201
    clear_queue()

    send(bob, group["id"], "Leg day!")

    assert [(p["title"], p["body"]) for p in queued(alice)] == [("Gym Crew", "bob: Leg day!")]
    assert queued(carol) == []
    assert queued(dave) == []
    assert queued(bob) == []


def test_blocking_the_sender_also_skips_in_the_other_direction(friends):
    alice, bob, carol = friends
    group = create_group(alice, [bob, carol])
    assert bob.client.put(f"/v1/users/me/blocked-users/{carol.id}").status_code == 201
    clear_queue()

    send(bob, group["id"])

    assert queued(carol) == []
    assert len(queued(alice)) == 1


def test_previews_of_photos_and_locations(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)

    photo = alice.client.post(f"/v1/chats/{chat['id']}/messages", files={"image": ("p.png", png_bytes(), "image/png")})
    location = alice.client.post(f"/v1/chats/{chat['id']}/messages", data={"latitude": 47.3769, "longitude": 8.5417})

    assert photo.status_code == 201 and location.status_code == 201
    assert [p["body"] for p in queued(bob)] == ["📷 Photo", LOCATION_PREVIEW]


def test_long_messages_are_shortened(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)

    send(alice, chat["id"], "a" * 1000)

    body = queued(bob)[0]["body"]
    assert len(body) == MAX_BODY_LENGTH
    assert body.endswith("…")


def test_badge_counts_the_unread_messages_of_all_chats(friends):
    alice, bob, carol = friends
    direct = create_direct(alice, bob)
    group = create_group(alice, [bob, carol])
    first = send(alice, direct["id"])
    send(alice, direct["id"])
    send(carol, group["id"])
    send(bob, direct["id"])  # Bob's own message isn't unread for him
    deleted = send(alice, group["id"])
    assert alice.client.delete(f"/v1/chats/messages/{deleted['id']}").status_code == 204
    assert bob.client.put(f"/v1/chats/{direct['id']}/read-marker", json={"message_id": first["id"]}).status_code == 204
    clear_queue()

    send(alice, direct["id"])

    # The second message of the direct chat, the one of the group and the new one
    assert queued(bob)[0]["badge"] == 3


def test_retried_message_is_notified_once(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)
    client_uuid = str(uuid.uuid4())

    send(alice, chat["id"], client_uuid=client_uuid)
    send(alice, chat["id"], client_uuid=client_uuid)

    assert len(queued(bob)) == 1


def test_every_device_gets_the_notification(friends):
    alice, bob, _ = friends
    laptop = new_client()
    assert login(laptop, bob.email).status_code == 200
    register_browser(bob, laptop)
    chat = create_direct(alice, bob)

    send(alice, chat["id"])

    assert platforms_queued(bob) == ["apns", "web"]


@pytest.mark.parametrize(("apns_key", "vapid_key", "expected"), [
    ("", "vapid-test-key", ["web"]),
    ("apns-test-key", "", ["apns"]),
    ("", "", []),
])
def test_only_platforms_with_a_key_are_queued(friends, monkeypatch, apns_key, vapid_key, expected):
    alice, bob, _ = friends
    laptop = new_client()
    assert login(laptop, bob.email).status_code == 200
    register_browser(bob, laptop)
    chat = create_direct(alice, bob)
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", apns_key)
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", vapid_key)

    send(alice, chat["id"])

    assert platforms_queued(bob) == expected


def test_devices_of_expired_sessions_get_nothing(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)
    # Bob hasn't used the app for long, so he is logged out, but the nightly prune hasn't removed his session yet
    run_sql("UPDATE session SET created_at = now() - interval '800 days' WHERE user_id = :id", id=bob.id)

    send(alice, chat["id"])

    assert queued(bob) == []
    assert run_sql("SELECT count(*) FROM push_subscription WHERE user_id = :id", id=bob.id)[0][0] == 1


def test_users_without_devices_get_nothing(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    chat = create_direct(alice, bob)

    send(alice, chat["id"])

    assert queued() == []


def test_friend_request_and_acceptance(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    register_iphone(alice)
    register_iphone(bob)

    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201  # Already sent

    assert queued(bob) == [{
        "kind": "friend_request", "title": "Friend request", "body": "alice wants to be your friend.", "badge": 0,
        "thread": "friends", "user_id": alice.id
    }]

    assert bob.client.patch(f"/v1/users/me/friend-requests/{alice.id}", json={"status": True}).status_code == 200

    assert [(p["kind"], p["body"], p["user_id"]) for p in queued(alice)] == [
        ("friend_accepted", "bob accepted your friend request.", bob.id)
    ]


def test_declined_friend_request_tells_nobody(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    register_iphone(alice)
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201

    assert bob.client.patch(f"/v1/users/me/friend-requests/{alice.id}", json={"status": False}).status_code == 200

    assert queued(alice) == []


def test_sending_back_a_pending_request_accepts_it(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    register_iphone(alice)
    register_iphone(bob)
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
    clear_queue()

    assert bob.client.post(f"/v1/users/me/friend-requests/{alice.id}").status_code == 201

    assert [p["kind"] for p in queued(alice)] == ["friend_accepted"]
    assert queued(bob) == []


def friend_request_kinds(user) -> list[str]:
    return [p["kind"] for p in queued(user) if p["kind"] == "friend_request"]


def test_a_friend_request_sent_again_within_an_hour_notifies_once(make_user):
    alice, bob, carol = make_user("alice"), make_user("bob"), make_user("carol")
    register_iphone(bob)
    for _ in range(3):
        assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
        assert alice.client.delete(f"/v1/users/me/friend-requests/{bob.id}").status_code == 204
    # Declined and sent again
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
    assert bob.client.patch(f"/v1/users/me/friend-requests/{alice.id}", json={"status": False}).status_code == 200
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201

    assert friend_request_kinds(bob) == ["friend_request"]

    # Another sender isn't held back
    assert carol.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
    assert friend_request_kinds(bob) == ["friend_request", "friend_request"]


def test_a_friend_request_notifies_again_after_an_hour(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    register_iphone(bob)
    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201
    assert alice.client.delete(f"/v1/users/me/friend-requests/{bob.id}").status_code == 204
    run_sql("UPDATE push_friend_request_notice SET notified_at = now() - interval '61 minutes'")

    assert alice.client.post(f"/v1/users/me/friend-requests/{bob.id}").status_code == 201

    assert friend_request_kinds(bob) == ["friend_request", "friend_request"]


def test_added_to_a_group(friends, make_user):
    alice, bob, carol = friends

    group = create_group(alice, [bob], name="Gym Crew")

    assert [(p["kind"], p["title"], p["body"], p["chat_id"]) for p in queued(bob)] == [
        ("group_added", "Gym Crew", "alice added you to the group.", group["id"])
    ]
    assert queued(alice) == []
    clear_queue()

    response = alice.client.post(f"/v1/chats/{group['id']}/members", json={"user_ids": [bob.id, carol.id]})

    assert response.status_code == 200, response.text
    assert [p["kind"] for p in queued(carol)] == ["group_added"]
    assert queued(bob) == []


def test_the_worker_is_woken_after_the_commit(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)
    pooled = engine.raw_connection()
    connection = pooled.driver_connection  # The psycopg2 connection, which receives the notifications
    assert connection is not None
    try:
        connection.autocommit = True
        connection.cursor().execute("LISTEN push_outbox")

        send(alice, chat["id"])

        select.select([connection], [], [], 5)
        connection.poll()
        assert [n.channel for n in connection.notifies] == ["push_outbox"]
    finally:
        pooled.invalidate()  # Closed instead of returned to the pool, which doesn't expect autocommit


def test_payload_is_json(friends):
    alice, bob, _ = friends
    chat = create_direct(alice, bob)

    send(alice, chat["id"], 'Quote " and \\ backslash')

    stored = run_sql("SELECT payload::text FROM push_outbox")[0][0]
    assert json.loads(stored)["body"] == 'Quote " and \\ backslash'
