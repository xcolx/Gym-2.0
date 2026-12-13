import base64
import os

import pytest
from conftest import login, new_client, run_sql

from app.core.config import settings
from app.core.security import hash_session_token
from app.schemas.push import is_push_service_url

APNS_TOKEN = "5f2b9c0e7a3d4b1c8e6f0a2d9b7c3e1f5a4d8c6b2e0f9a7d3c1b5e8f6a2d4c07"
FCM_ENDPOINT = "https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHqjZxM0VImWWqDRN7U0a3Ay"


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


P256DH = b64url(b"\x04" + os.urandom(64))
AUTH = b64url(os.urandom(16))


def apns(token: str = APNS_TOKEN, sandbox: bool = False) -> dict:
    return {"platform": "apns", "token": token, "sandbox": sandbox}


def web(endpoint: str = FCM_ENDPOINT, p256dh: str = P256DH, auth: str = AUTH) -> dict:
    # Like subscription.toJSON() of a browser, which also has expirationTime
    return {"platform": "web", "endpoint": endpoint, "expirationTime": None, "keys": {"p256dh": p256dh, "auth": auth}}


def register(user, payload: dict):
    return user.client.put("/v1/users/me/push-subscription", json=payload)


def subscriptions() -> list:
    return run_sql(
        "SELECT user_id, session_id, platform, apns_token, apns_sandbox, web_endpoint, web_p256dh, web_auth"
        " FROM push_subscription ORDER BY id"
    )


def session_id(user) -> int:
    return run_sql("SELECT id FROM session WHERE session_token_hash = :hash", hash=hash_session_token(user.session_token))[0][0]


def add_outbox_row() -> None:
    run_sql("INSERT INTO push_outbox (subscription_id, payload) SELECT id, '{}' FROM push_subscription")


def outbox_count() -> int:
    return run_sql("SELECT count(*) FROM push_outbox")[0][0]


def test_vapid_public_key_needs_no_login(client):
    response = client.get("/v1/push/vapid-public-key")

    assert response.status_code == 200
    assert response.json() == {"public_key": settings.VAPID_PUBLIC_KEY}


def test_register_apns_token(make_user):
    user = make_user()

    response = register(user, apns(APNS_TOKEN.upper(), sandbox=True))

    assert response.status_code == 204, response.text
    assert subscriptions() == [(user.id, session_id(user), "apns", APNS_TOKEN, True, None, None, None)]


def test_register_web_subscription(make_user):
    user = make_user()

    response = register(user, web(auth=AUTH + "=="))

    assert response.status_code == 204, response.text
    assert subscriptions() == [(user.id, session_id(user), "web", None, None, FCM_ENDPOINT, P256DH, AUTH)]


def test_registering_again_updates_the_subscription(make_user):
    user = make_user()
    assert register(user, apns(sandbox=True)).status_code == 204
    run_sql("UPDATE push_subscription SET last_seen_at = now() - interval '10 days'")
    add_outbox_row()

    assert register(user, apns(sandbox=False)).status_code == 204

    rows = run_sql("SELECT apns_sandbox, last_seen_at > now() - interval '1 minute' FROM push_subscription")
    assert rows == [(False, True)]
    assert outbox_count() == 1  # Same subscription, its pending notification stays


def test_new_subscription_replaces_the_previous_one_of_the_session(make_user):
    user = make_user()
    assert register(user, apns()).status_code == 204
    new_token = "a" * 64

    assert register(user, apns(new_token)).status_code == 204

    assert [row.apns_token for row in subscriptions()] == [new_token]


def test_each_session_has_its_own_subscription(make_user):
    user = make_user()
    other_device = new_client()
    assert login(other_device, user.email).status_code == 200

    assert register(user, apns()).status_code == 204
    assert other_device.put("/v1/users/me/push-subscription", json=web()).status_code == 204

    assert {row.platform for row in subscriptions()} == {"apns", "web"}
    assert {row.user_id for row in subscriptions()} == {user.id}


def test_token_of_another_user_moves_without_its_pending_notifications(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    assert register(alice, apns()).status_code == 204
    add_outbox_row()

    # Bob logs in on the device Alice used
    assert register(bob, apns()).status_code == 204

    assert [(row.user_id, row.session_id) for row in subscriptions()] == [(bob.id, session_id(bob))]
    assert outbox_count() == 0


@pytest.mark.parametrize("payload", [
    {"platform": "fcm", "token": APNS_TOKEN},
    {"platform": "apns", "token": APNS_TOKEN},
    {"platform": "apns", "token": "xyz" + APNS_TOKEN, "sandbox": False},
    {"platform": "apns", "token": "ab" * 20, "sandbox": False},
    {"platform": "apns", "token": "ab" * 101, "sandbox": False},
    {"platform": "web", "endpoint": FCM_ENDPOINT},
    web(p256dh=b64url(os.urandom(65))),
    web(p256dh=b64url(b"\x04" + os.urandom(32))),
    web(p256dh="not base64!"),
    web(auth=b64url(os.urandom(15))),
    web(endpoint="http://fcm.googleapis.com/fcm/send/x"),
    web(endpoint="https://mailserver:5003/api/send-verification"),
    web(endpoint="https://192.168.4.108:5000/api/generate"),
    web(endpoint="https://fcm.googleapis.com.evil.example/x"),
    web(endpoint="https://evilfcm.googleapis.com.example/x"),
    web(endpoint="https://fcm.googleapis.com:8443/x"),
    web(endpoint="https://fcm.googleapis.com:99999/x"),
    web(endpoint="https://user:pw@fcm.googleapis.com/x"),
    web(endpoint="https://fcm.googleapis.com/" + "x" * 2048),
])
def test_invalid_subscriptions_are_rejected(make_user, payload):
    user = make_user()

    assert register(user, payload).status_code == 422
    assert subscriptions() == []


@pytest.mark.parametrize("url", [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QGuQyavXutnMH",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
    "https://FCM.googleapis.com:443/fcm/send/abc",
])
def test_push_services_of_the_browsers_are_accepted(url):
    assert is_push_service_url(url)


def test_registering_needs_a_session(client):
    assert client.put("/v1/users/me/push-subscription", json=apns()).status_code == 401
    assert client.delete("/v1/users/me/push-subscription").status_code == 401


def test_remove_subscription_of_this_device_only(make_user):
    user = make_user()
    other_device = new_client()
    assert login(other_device, user.email).status_code == 200
    assert register(user, apns()).status_code == 204
    assert other_device.put("/v1/users/me/push-subscription", json=web()).status_code == 204

    assert user.client.delete("/v1/users/me/push-subscription").status_code == 204
    assert user.client.delete("/v1/users/me/push-subscription").status_code == 204

    assert [row.platform for row in subscriptions()] == ["web"]


def test_logout_removes_the_subscription(make_user):
    user = make_user()
    assert register(user, apns()).status_code == 204
    add_outbox_row()

    assert user.client.post("/v1/auth/logout").status_code == 200

    assert subscriptions() == []
    assert outbox_count() == 0


def test_account_deletion_removes_the_subscriptions(make_user):
    user = make_user()
    assert register(user, web()).status_code == 204

    assert user.client.request("DELETE", "/v1/users/me", json={"password": user.password}).status_code == 204

    assert subscriptions() == []
