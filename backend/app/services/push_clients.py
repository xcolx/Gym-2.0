"""
The senders of the push notifications: APNs for the iOS app and Web Push for browsers. Each turns the payload of
push_outbox (push_service._queue) into its platform's request and tells the caller what came of it (Outcome). They keep
an HTTP client and their signed tokens, so the push worker creates them once.
"""
import base64
import enum
import json
import logging
import os
import textwrap
import time
from collections.abc import Callable
from typing import Any
from urllib.parse import urlsplit

import http_ece
import httpx
import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

from app.core.config import settings
from app.schemas.push import is_push_service_url

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 10
# How long APNs and the push services keep a notification for a device that is offline
EXPIRATION_SECONDS = 24 * 60 * 60


class Outcome(enum.Enum):
    DELIVERED = "delivered"  # Accepted by APNs or the push service
    GONE = "gone"            # The token or subscription doesn't exist anymore, remove it
    RETRY = "retry"          # A temporary error (rate limit, server error, network), try again later
    FAILED = "failed"        # Refused for good (e.g. a malformed payload), drop the notification


def _base64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _from_base64url(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _status_outcome(response: httpx.Response) -> Outcome:
    if response.status_code == 429 or response.status_code >= 500:
        return Outcome.RETRY
    return Outcome.FAILED


class ApnsClient:
    """
    Sends to the iOS app through APNs, over HTTP/2 with token-based authentication: an ES256 token signed with the key
    APNS_PRIVATE_KEY, valid for an hour. Apple refuses tokens renewed more often than every 20 minutes, so it is reused
    for TOKEN_LIFETIME_SECONDS.
    """
    PRODUCTION_URL = "https://api.push.apple.com"
    SANDBOX_URL = "https://api.sandbox.push.apple.com"
    TOKEN_LIFETIME_SECONDS = 45 * 60
    # The reasons of a 400 or 410 that mean the token can't receive notifications anymore
    GONE_REASONS = {"BadDeviceToken", "DeviceTokenNotForTopic", "Unregistered", "ExpiredToken"}

    def __init__(self, http: httpx.Client | None = None, clock: Callable[[], float] = time.time):
        self._http = http or httpx.Client(http2=True, timeout=TIMEOUT_SECONDS)
        self._clock = clock
        # APNS_PRIVATE_KEY is the .p8 file without its BEGIN and END lines (see .env.example)
        body = "\n".join(textwrap.wrap(settings.APNS_PRIVATE_KEY.replace("\n", "").strip(), 64))
        key = serialization.load_pem_private_key(
            f"-----BEGIN PRIVATE KEY-----\n{body}\n-----END PRIVATE KEY-----\n".encode(), password=None
        )
        if not isinstance(key, ec.EllipticCurvePrivateKey):
            raise ValueError("APNS_PRIVATE_KEY isn't an APNs authentication key (P-256).")
        self._key = key
        self._token: str | None = None
        self._token_issued_at = 0.0

    def _authentication_token(self) -> str:
        now = self._clock()
        if self._token is None or now - self._token_issued_at >= self.TOKEN_LIFETIME_SECONDS:
            self._token = jwt.encode(
                {"iss": settings.APNS_TEAM_ID, "iat": int(now)}, self._key, algorithm="ES256",
                headers={"kid": settings.APNS_KEY_ID}
            )
            self._token_issued_at = now
        return self._token

    @staticmethod
    def build_payload(payload: dict[str, Any]) -> dict[str, Any]:
        """The aps dictionary shows the notification, the other keys tell the app what to open."""
        return {
            "aps": {
                "alert": {"title": payload["title"], "body": payload["body"]},
                "badge": payload["badge"],
                "sound": "default",
                "thread-id": payload["thread"],
            },
            **{key: payload[key] for key in ("kind", "chat_id", "message_id", "user_id") if key in payload},
        }

    def send(self, token: str, sandbox: bool, payload: dict[str, Any]) -> Outcome:
        url = f"{self.SANDBOX_URL if sandbox else self.PRODUCTION_URL}/3/device/{token}"
        headers = {
            "authorization": f"bearer {self._authentication_token()}",
            "apns-topic": settings.APNS_BUNDLE_ID,
            "apns-push-type": "alert",
            "apns-priority": "10",
            "apns-expiration": str(int(self._clock()) + EXPIRATION_SECONDS),
        }
        try:
            response = self._http.post(url, headers=headers, json=self.build_payload(payload))
        except httpx.HTTPError as error:
            logger.warning("APNs request failed: %r", error)
            return Outcome.RETRY

        if response.status_code == 200:
            return Outcome.DELIVERED
        reason = self._reason(response)
        if response.status_code in (400, 410) and reason in self.GONE_REASONS:
            return Outcome.GONE
        if response.status_code == 403 and reason == "ExpiredProviderToken":
            self._token = None  # Signed anew for the retry
            return Outcome.RETRY
        logger.error(
            "APNs refused a notification: %s %s", response.status_code, reason,
            extra={"detail": f"status={response.status_code} reason={reason}"}
        )
        return _status_outcome(response)

    @staticmethod
    def _reason(response: httpx.Response) -> str | None:
        try:
            reason = response.json().get("reason")
        except ValueError:
            return None
        return reason if isinstance(reason, str) else None


class WebPushClient:
    """
    Sends to browsers through their push services (RFC 8030): the payload encrypted for the subscription (aes128gcm,
    RFC 8291) and a VAPID token (RFC 8292) signed with VAPID_PRIVATE_KEY for the origin of the endpoint, reused for
    TOKEN_LIFETIME_SECONDS. Only sends to the hosts of PUSH_SERVICE_HOSTS and never follows redirects.
    """
    TOKEN_LIFETIME_SECONDS = 60 * 60
    # A token may be valid for at most 24 hours, this leaves room for clocks that are behind
    TOKEN_VALIDITY_SECONDS = 12 * 60 * 60

    def __init__(self, http: httpx.Client | None = None, clock: Callable[[], float] = time.time):
        self._http = http or httpx.Client(timeout=TIMEOUT_SECONDS, follow_redirects=False)
        self._clock = clock
        self._key = ec.derive_private_key(int.from_bytes(_from_base64url(settings.VAPID_PRIVATE_KEY), "big"), ec.SECP256R1())
        public_key = _base64url(self._key.public_key().public_bytes(
            serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
        ))
        if public_key != settings.VAPID_PUBLIC_KEY:
            # The browsers subscribed with VAPID_PUBLIC_KEY, a push service refuses tokens of any other key
            raise ValueError("VAPID_PRIVATE_KEY doesn't belong to VAPID_PUBLIC_KEY.")
        self._tokens: dict[str, tuple[str, float]] = {}

    def _vapid_token(self, audience: str) -> str:
        now = self._clock()
        cached = self._tokens.get(audience)
        if cached is None or now - cached[1] >= self.TOKEN_LIFETIME_SECONDS:
            token = jwt.encode(
                {"aud": audience, "exp": int(now) + self.TOKEN_VALIDITY_SECONDS, "sub": settings.VAPID_SUBJECT},
                self._key, algorithm="ES256"
            )
            cached = (token, now)
            self._tokens[audience] = cached
        return cached[0]

    @staticmethod
    def encrypt(payload: dict[str, Any], p256dh: str, auth: str) -> bytes:
        """The payload as JSON, encrypted for the subscription with a new key and salt for every notification."""
        return http_ece.encrypt(
            json.dumps(payload, ensure_ascii=False).encode(),
            salt=os.urandom(16),
            private_key=ec.generate_private_key(ec.SECP256R1()),
            dh=_from_base64url(p256dh),
            auth_secret=_from_base64url(auth),
            version="aes128gcm",
        )

    def send(self, endpoint: str, p256dh: str, auth: str, payload: dict[str, Any]) -> Outcome:
        if not is_push_service_url(endpoint):
            logger.error("Refused to send a notification to a host that isn't a push service")
            return Outcome.GONE
        parts = urlsplit(endpoint)
        headers = {
            "Authorization": f"vapid t={self._vapid_token(f'{parts.scheme}://{parts.netloc}')}, "
                             f"k={settings.VAPID_PUBLIC_KEY}",
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            "TTL": str(EXPIRATION_SECONDS),
            "Urgency": "high",
        }
        try:
            response = self._http.post(endpoint, headers=headers, content=self.encrypt(payload, p256dh, auth))
        except httpx.HTTPError as error:
            logger.warning("Web Push request failed: %r", error)
            return Outcome.RETRY

        if response.status_code in (200, 201, 202):
            return Outcome.DELIVERED
        if response.status_code in (404, 410):
            return Outcome.GONE
        logger.error(
            "A push service refused a notification: %s %s", response.status_code, response.text[:200],
            extra={"detail": f"status={response.status_code}"}
        )
        return _status_outcome(response)
