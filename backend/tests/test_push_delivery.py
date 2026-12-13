import base64
import json
import time
from collections.abc import Callable
from datetime import timedelta

import http_ece
import httpx
import jwt
import pytest
from conftest import login, make_friends, new_client, run_sql
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa

from app.core.config import settings
from app.db.queries import push as crud
from app.db.session import SessionLocal
from app.services import push_service
from app.services.push_clients import ApnsClient, Outcome, WebPushClient

APNS_TOKEN = "ab" * 32
ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc:def"
PAYLOAD = {"kind": "message", "title": "alice", "body": "Training at 6?", "badge": 2, "thread": "chat-5",
           "chat_id": 5, "message_id": 17, "user_id": 3}


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def p8_body(key) -> str:
    """The key like APNS_PRIVATE_KEY: the lines of the .p8 file without BEGIN and END, joined."""
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    return "".join(line for line in pem.decode().splitlines() if "-----" not in line)


def public_point(key) -> bytes:
    return key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


@pytest.fixture
def apns_key(monkeypatch):
    key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", p8_body(key))
    return key


@pytest.fixture
def vapid_key(monkeypatch):
    key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", b64url(key.private_numbers().private_value.to_bytes(32, "big")))
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", b64url(public_point(key)))
    return key


@pytest.fixture
def browser():
    """The keys of a browser's subscription: its private key decrypts what is sent to it."""
    key = ec.generate_private_key(ec.SECP256R1())
    auth = b"0123456789abcdef"
    return key, b64url(public_point(key)), b64url(auth), auth


class FakeService:
    """An HTTP transport that records the requests and answers with respond(request)."""

    def __init__(self):
        self.requests: list[httpx.Request] = []
        self.respond: Callable[[httpx.Request], httpx.Response] = lambda request: httpx.Response(200)

    def answer(self, status: int, body: dict | str | None = None) -> None:
        def respond(request):
            if isinstance(body, dict):
                return httpx.Response(status, json=body)
            return httpx.Response(status, text=body or "")
        self.respond = respond

    def client(self) -> httpx.Client:
        def handler(request: httpx.Request) -> httpx.Response:
            self.requests.append(request)
            return self.respond(request)
        return httpx.Client(transport=httpx.MockTransport(handler))


class Clock:
    def __init__(self):
        self.now = float(int(time.time()))

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def service():
    return FakeService()


# MARK: - APNs


def test_apns_request(apns_key, service):
    clock = Clock()
    client = ApnsClient(service.client(), clock=clock)

    assert client.send(APNS_TOKEN, sandbox=False, payload=PAYLOAD) is Outcome.DELIVERED

    request = service.requests[0]
    assert str(request.url) == f"https://api.push.apple.com/3/device/{APNS_TOKEN}"
    assert request.headers["apns-topic"] == "com.colinrueegg.Gym2.0"
    assert request.headers["apns-push-type"] == "alert"
    assert request.headers["apns-priority"] == "10"
    assert request.headers["apns-expiration"] == str(int(clock.now) + 24 * 60 * 60)
    token = request.headers["authorization"].removeprefix("bearer ")
    assert jwt.get_unverified_header(token)["kid"] == settings.APNS_KEY_ID
    assert jwt.decode(token, apns_key.public_key(), algorithms=["ES256"]) == {
        "iss": settings.APNS_TEAM_ID, "iat": int(clock.now)
    }
    assert json.loads(request.content) == {
        "aps": {"alert": {"title": "alice", "body": "Training at 6?"}, "badge": 2, "sound": "default",
                "thread-id": "chat-5"},
        "kind": "message", "chat_id": 5, "message_id": 17, "user_id": 3,
    }


def test_apns_sandbox_for_development_builds(apns_key, service):
    ApnsClient(service.client()).send(APNS_TOKEN, sandbox=True, payload=PAYLOAD)

    assert service.requests[0].url.host == "api.sandbox.push.apple.com"


def test_apns_key_with_line_breaks(apns_key, service, monkeypatch):
    body = settings.APNS_PRIVATE_KEY
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "\n".join(body[i:i + 64] for i in range(0, len(body), 64)))

    assert ApnsClient(service.client()).send(APNS_TOKEN, sandbox=False, payload=PAYLOAD) is Outcome.DELIVERED


def test_apns_refuses_a_key_that_isnt_p256(service, monkeypatch):
    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", p8_body(rsa.generate_private_key(65537, 2048)))

    with pytest.raises(ValueError):
        ApnsClient(service.client())


def test_apns_token_is_reused_and_renewed(apns_key, service):
    clock = Clock()
    client = ApnsClient(service.client(), clock=clock)

    def token_of_send() -> str:
        client.send(APNS_TOKEN, sandbox=False, payload=PAYLOAD)
        return service.requests[-1].headers["authorization"]

    first = token_of_send()
    clock.now += 44 * 60
    assert token_of_send() == first
    clock.now += 2 * 60
    renewed = token_of_send()
    assert renewed != first

    # Apple says the token expired: signed anew for the retry, although its lifetime isn't over
    service.answer(403, {"reason": "ExpiredProviderToken"})
    clock.now += 1
    assert client.send(APNS_TOKEN, sandbox=False, payload=PAYLOAD) is Outcome.RETRY
    service.answer(200)
    assert token_of_send() != renewed


@pytest.mark.parametrize(("status", "body", "outcome"), [
    (410, {"reason": "Unregistered"}, Outcome.GONE),
    (410, {"reason": "ExpiredToken"}, Outcome.GONE),
    (400, {"reason": "BadDeviceToken"}, Outcome.GONE),
    (400, {"reason": "DeviceTokenNotForTopic"}, Outcome.GONE),
    (400, {"reason": "PayloadTooLarge"}, Outcome.FAILED),
    (403, {"reason": "InvalidProviderToken"}, Outcome.FAILED),
    (429, {"reason": "TooManyRequests"}, Outcome.RETRY),
    (500, {"reason": "InternalServerError"}, Outcome.RETRY),
    (503, {"reason": "ServiceUnavailable"}, Outcome.RETRY),
    (502, "<html>Bad Gateway</html>", Outcome.RETRY),
    (400, {"reason": 42}, Outcome.FAILED),
])
def test_apns_outcomes(apns_key, service, status, body, outcome):
    service.answer(status, body)

    assert ApnsClient(service.client()).send(APNS_TOKEN, sandbox=False, payload=PAYLOAD) is outcome


def test_apns_network_error_is_retried(apns_key, service):
    def fail(request):
        raise httpx.ConnectError("no route to host")
    service.respond = fail

    assert ApnsClient(service.client()).send(APNS_TOKEN, sandbox=False, payload=PAYLOAD) is Outcome.RETRY


def test_apns_client_speaks_http2(apns_key):
    client = ApnsClient()

    assert client._http._transport._pool._http2  # type: ignore[attr-defined]


# MARK: - Web Push


def test_web_push_request(vapid_key, browser, service):
    browser_key, p256dh, auth, auth_bytes = browser
    clock = Clock()
    client = WebPushClient(service.client(), clock=clock)

    assert client.send(ENDPOINT, p256dh, auth, PAYLOAD) is Outcome.DELIVERED

    request = service.requests[0]
    assert str(request.url) == ENDPOINT
    assert request.headers["content-encoding"] == "aes128gcm"
    assert request.headers["ttl"] == str(24 * 60 * 60)
    assert request.headers["urgency"] == "high"
    scheme, parameters = request.headers["authorization"].split(" ", 1)
    assert scheme == "vapid"
    values = dict(part.split("=", 1) for part in parameters.split(", "))
    assert values["k"] == settings.VAPID_PUBLIC_KEY
    claims = jwt.decode(values["t"], vapid_key.public_key(), algorithms=["ES256"], audience="https://fcm.googleapis.com")
    assert claims["sub"] == settings.VAPID_SUBJECT
    assert claims["exp"] == int(clock.now) + 12 * 60 * 60
    # The browser decrypts it with its own key
    decrypted = http_ece.decrypt(request.content, private_key=browser_key, auth_secret=auth_bytes, version="aes128gcm")
    assert json.loads(decrypted) == PAYLOAD


def test_web_push_payload_keeps_non_ascii(vapid_key, browser, service):
    browser_key, p256dh, auth, auth_bytes = browser
    payload = {**PAYLOAD, "body": "📷 Photo, Grüße"}

    WebPushClient(service.client()).send(ENDPOINT, p256dh, auth, payload)

    decrypted = http_ece.decrypt(service.requests[0].content, private_key=browser_key, auth_secret=auth_bytes,
                                 version="aes128gcm")
    assert "📷 Photo, Grüße".encode() in decrypted


def test_vapid_token_per_push_service_reused_for_an_hour(vapid_key, browser, service):
    _, p256dh, auth, _ = browser
    clock = Clock()
    client = WebPushClient(service.client(), clock=clock)

    def token_for(endpoint: str) -> str:
        client.send(endpoint, p256dh, auth, PAYLOAD)
        return service.requests[-1].headers["authorization"]

    fcm = token_for(ENDPOINT)
    assert token_for(ENDPOINT + "x") == fcm
    mozilla = token_for("https://updates.push.services.mozilla.com/wpush/v2/abc")
    assert mozilla != fcm
    assert jwt.decode(mozilla.split("t=")[1].split(",")[0], options={"verify_signature": False})["aud"] == \
        "https://updates.push.services.mozilla.com"
    clock.now += 60 * 60
    assert token_for(ENDPOINT) != fcm


@pytest.mark.parametrize(("status", "outcome"), [
    (201, Outcome.DELIVERED),
    (202, Outcome.DELIVERED),
    (404, Outcome.GONE),
    (410, Outcome.GONE),
    (400, Outcome.FAILED),
    (403, Outcome.FAILED),
    (413, Outcome.FAILED),
    (301, Outcome.FAILED),
    (429, Outcome.RETRY),
    (500, Outcome.RETRY),
    (503, Outcome.RETRY),
])
def test_web_push_outcomes(vapid_key, browser, service, status, outcome):
    _, p256dh, auth, _ = browser
    service.answer(status)

    assert WebPushClient(service.client()).send(ENDPOINT, p256dh, auth, PAYLOAD) is outcome


def test_web_push_network_error_is_retried(vapid_key, browser, service):
    _, p256dh, auth, _ = browser

    def fail(request):
        raise httpx.ReadTimeout("timed out")
    service.respond = fail

    assert WebPushClient(service.client()).send(ENDPOINT, p256dh, auth, PAYLOAD) is Outcome.RETRY


def test_web_push_never_sends_to_other_hosts(vapid_key, browser, service):
    _, p256dh, auth, _ = browser

    outcome = WebPushClient(service.client()).send("https://192.168.4.108:5000/api", p256dh, auth, PAYLOAD)

    assert outcome is Outcome.GONE
    assert service.requests == []


def test_web_push_follows_no_redirects(vapid_key):
    assert WebPushClient()._http.follow_redirects is False


def test_vapid_keys_must_belong_together(vapid_key, monkeypatch):
    other = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", b64url(public_point(other)))

    with pytest.raises(ValueError):
        WebPushClient()


# MARK: - Delivery


@pytest.fixture
def queued(make_user, apns_key, vapid_key, browser):
    """alice sent bob a message, bob has an iPhone and a browser: two notifications are waiting"""
    _, p256dh, auth, _ = browser
    alice, bob = make_user("alice"), make_user("bob")
    make_friends(alice, bob)
    run_sql("DELETE FROM push_outbox")
    assert bob.client.put("/v1/users/me/push-subscription",
                          json={"platform": "apns", "token": APNS_TOKEN, "sandbox": False}).status_code == 204
    laptop = new_client()
    assert login(laptop, bob.email).status_code == 200
    assert laptop.put("/v1/users/me/push-subscription",
                      json={"platform": "web", "endpoint": ENDPOINT, "keys": {"p256dh": p256dh, "auth": auth}}
                      ).status_code == 204
    chat = alice.client.post("/v1/chats", json={"user_id": bob.id}).json()
    assert alice.client.post(f"/v1/chats/{chat['id']}/messages", data={"content": "Training at 6?"}).status_code == 201
    assert outbox() == [("apns", 0), ("web", 0)]
    return alice, bob


def outbox() -> list[tuple[str, int]]:
    rows = run_sql(
        "SELECT s.platform, o.attempts FROM push_outbox o JOIN push_subscription s ON s.id = o.subscription_id"
        " ORDER BY s.platform"
    )
    return [(row.platform, row.attempts) for row in rows]


def platforms() -> list[str]:
    return [row.platform for row in run_sql("SELECT platform FROM push_subscription ORDER BY platform")]


def deliver(apns: FakeService, web: FakeService, limit: int = 50) -> int:
    senders = push_service.Senders(apns=ApnsClient(apns.client()), web=WebPushClient(web.client()))
    with SessionLocal() as db:
        return push_service.deliver_due(db, senders, limit)


@pytest.fixture
def apple():
    return FakeService()


@pytest.fixture
def push_service_of_browser():
    return FakeService()


def test_delivered_notifications_are_removed(queued, apple, push_service_of_browser):
    push_service_of_browser.answer(201)

    assert deliver(apple, push_service_of_browser) == 2

    assert outbox() == []
    assert len(apple.requests) == 1 and len(push_service_of_browser.requests) == 1
    assert json.loads(apple.requests[0].content)["aps"]["alert"] == {"title": "alice", "body": "Training at 6?"}
    assert deliver(apple, push_service_of_browser) == 0


def test_gone_token_removes_the_subscription(queued, apple, push_service_of_browser):
    apple.answer(410, {"reason": "Unregistered"})
    push_service_of_browser.answer(201)

    deliver(apple, push_service_of_browser)

    assert platforms() == ["web"]
    assert outbox() == []


def test_gone_subscription_removes_its_other_notifications(queued, apple, push_service_of_browser):
    push_service_of_browser.answer(410)
    # Another notification to the browser, not due yet
    run_sql("INSERT INTO push_outbox (subscription_id, payload, next_attempt_at)"
            " SELECT id, '{}', now() + interval '1 hour' FROM push_subscription WHERE platform = 'web'")

    deliver(apple, push_service_of_browser)

    assert platforms() == ["apns"]
    assert outbox() == []


def test_temporary_errors_are_retried_later(queued, apple, push_service_of_browser):
    apple.answer(503, {"reason": "ServiceUnavailable"})
    push_service_of_browser.answer(201)

    deliver(apple, push_service_of_browser)

    assert outbox() == [("apns", 1)]
    waits = run_sql("SELECT next_attempt_at - now() FROM push_outbox")[0][0]
    assert timedelta(seconds=25) < waits <= timedelta(seconds=30)
    assert deliver(apple, push_service_of_browser) == 0  # Not due yet

    run_sql("UPDATE push_outbox SET next_attempt_at = now()")
    apple.answer(200)
    assert deliver(apple, push_service_of_browser) == 1
    assert outbox() == []


def test_retries_stop_after_the_last_attempt(queued, apple, push_service_of_browser):
    apple.answer(500)
    push_service_of_browser.answer(500)
    run_sql("UPDATE push_outbox SET attempts = :attempts", attempts=push_service.MAX_ATTEMPTS - 2)

    deliver(apple, push_service_of_browser)
    assert outbox() == [("apns", push_service.MAX_ATTEMPTS - 1), ("web", push_service.MAX_ATTEMPTS - 1)]

    run_sql("UPDATE push_outbox SET next_attempt_at = now()")
    deliver(apple, push_service_of_browser)
    assert outbox() == []
    assert platforms() == ["apns", "web"]  # The devices stay


def test_old_notifications_are_not_retried(queued, apple, push_service_of_browser):
    apple.answer(429, {"reason": "TooManyRequests"})
    push_service_of_browser.answer(201)
    run_sql("UPDATE push_outbox SET created_at = now() - interval '25 hours'")

    deliver(apple, push_service_of_browser)

    assert outbox() == []


def test_refused_notifications_are_dropped(queued, apple, push_service_of_browser):
    apple.answer(400, {"reason": "PayloadTooLarge"})
    push_service_of_browser.answer(413)

    deliver(apple, push_service_of_browser)

    assert outbox() == []
    assert platforms() == ["apns", "web"]


def test_notifications_of_a_platform_without_key_are_dropped(queued, push_service_of_browser):
    push_service_of_browser.answer(201)
    senders = push_service.Senders(apns=None, web=WebPushClient(push_service_of_browser.client()))

    with SessionLocal() as db:
        assert push_service.deliver_due(db, senders) == 2

    assert outbox() == []
    assert len(push_service_of_browser.requests) == 1


def test_claimed_notifications_wait_for_the_lease(queued):
    with SessionLocal() as db:
        first = crud.claim_due(db, 10, push_service.CLAIM_LEASE)
        claimed = sorted((subscription.platform, notification.attempts) for notification, subscription in first)
        db.commit()
        again = crud.claim_due(db, 10, push_service.CLAIM_LEASE)
        db.commit()

    assert claimed == [("apns", 1), ("web", 1)]
    assert again == []
    leases = run_sql("SELECT next_attempt_at - now() FROM push_outbox")
    assert all(timedelta(minutes=4) < lease <= timedelta(minutes=5) for (lease,) in leases)


def test_logout_while_sending(queued, apple, push_service_of_browser):
    _, bob = queued

    def logout_then_answer(request):
        run_sql("DELETE FROM session WHERE user_id = :user_id", user_id=bob.id)
        return httpx.Response(200)
    apple.respond = logout_then_answer

    assert deliver(apple, push_service_of_browser) == 2

    assert outbox() == []
    assert platforms() == []


def test_retry_delays():
    assert [push_service.retry_delay(n).total_seconds() for n in range(1, 10)] == [
        30, 60, 120, 240, 480, 960, 1920, 3600, 3600
    ]


def test_senders_from_settings(apns_key, vapid_key, monkeypatch):
    senders = push_service.Senders.from_settings()
    assert isinstance(senders.apns, ApnsClient) and isinstance(senders.web, WebPushClient)

    monkeypatch.setattr(settings, "APNS_PRIVATE_KEY", "")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "")
    assert push_service.Senders.from_settings() == push_service.Senders(apns=None, web=None)
