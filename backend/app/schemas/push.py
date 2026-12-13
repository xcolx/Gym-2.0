import base64
import binascii
from typing import Annotated, Literal
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import AfterValidator, BaseModel, Field, field_validator

# The hosts of the browsers' push services: Chrome, Edge (Chromium), Opera, Brave and Samsung Internet use FCM, Firefox
# Mozilla's autopush, Safari Apple's and the legacy Edge WNS (e.g. wns2-par02p.notify.windows.com). The push worker sends
# to the endpoint of a subscription, so other hosts are refused: an endpoint must never reach the internal network.
PUSH_SERVICE_HOSTS = ("fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com")
MAX_ENDPOINT_LENGTH = 2048


def _decode_base64url(value: str) -> bytes:
    try:
        return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    except (binascii.Error, ValueError) as error:
        raise ValueError("must be base64url") from error


def is_push_service_url(url: str) -> bool:
    """Whether the URL is an https URL of one of the PUSH_SERVICE_HOSTS on the default port, without credentials."""
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return False
    host = (parts.hostname or "").lower()
    return (
        parts.scheme == "https"
        and port in (None, 443)
        and parts.username is None
        and parts.password is None
        and any(host == allowed or host.endswith(f".{allowed}") for allowed in PUSH_SERVICE_HOSTS)
    )


def _check_timezone(name: str | None) -> str | None:
    if name is None:
        return None
    try:
        ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError) as error:
        raise ValueError("must be an IANA time zone, e.g. Europe/Zurich") from error
    return name


Timezone = Annotated[
    str | None,
    Field(
        max_length=64,
        description="The time zone of the device (IANA), for the user's \"today\" of the notifications that a friend "
                    "is working out. Left out by older apps, the stored one (first Europe/Zurich) stays.",
        examples=["Europe/Zurich"]
    ),
    AfterValidator(_check_timezone),
]


class ApnsSubscriptionRequest(BaseModel):
    platform: Literal["apns"] = Field(..., description="The iOS app, its notifications go through APNs")
    token: str = Field(
        ...,
        pattern=r"^[0-9a-fA-F]{64,200}$",
        description="The device token of didRegisterForRemoteNotificationsWithDeviceToken, as hex",
        examples=["5f2b9c0e7a3d4b1c8e6f0a2d9b7c3e1f5a4d8c6b2e0f9a7d3c1b5e8f6a2d4c07"]
    )
    sandbox: bool = Field(
        ...,
        description="Whether the app is a development build (run from Xcode), whose tokens only the APNs sandbox accepts",
        examples=[False]
    )
    timezone: Timezone = None

    @field_validator("token")
    @classmethod
    def lowercase_token(cls, token: str) -> str:
        return token.lower()


class WebPushKeys(BaseModel):
    p256dh: str = Field(
        ...,
        max_length=100,
        description="The browser's public key the payloads are encrypted with (base64url, uncompressed P-256 point)",
        examples=["BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM"]
    )
    auth: str = Field(
        ...,
        max_length=50,
        description="The authentication secret of the subscription (base64url, 16 bytes)",
        examples=["tBHItJI5svbpez7KI4CCXg"]
    )

    @field_validator("p256dh")
    @classmethod
    def check_p256dh(cls, value: str) -> str:
        key = _decode_base64url(value)
        if len(key) != 65 or key[0] != 0x04:
            raise ValueError("must be an uncompressed P-256 public key")
        return value.rstrip("=")

    @field_validator("auth")
    @classmethod
    def check_auth(cls, value: str) -> str:
        if len(_decode_base64url(value)) != 16:
            raise ValueError("must be 16 bytes")
        return value.rstrip("=")


class WebPushSubscriptionRequest(BaseModel):
    """The JSON of the browser's PushSubscription (subscription.toJSON()) with the platform added."""
    platform: Literal["web"] = Field(..., description="A browser, its notifications go through Web Push")
    endpoint: str = Field(
        ...,
        max_length=MAX_ENDPOINT_LENGTH,
        description="The URL of the browser's push service the notifications are sent to. Only the push services of "
                    "the browsers are accepted.",
        examples=["https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHqjZxM0VImWWqDRN7U0a3AycjUf4O-byuxb_wJsKRaKvV_iKw"]
    )
    keys: WebPushKeys
    timezone: Timezone = None

    @field_validator("endpoint")
    @classmethod
    def check_endpoint(cls, endpoint: str) -> str:
        if not is_push_service_url(endpoint):
            raise ValueError("must be an https URL of a browser's push service")
        return endpoint


PushSubscriptionRequest = Annotated[
    ApnsSubscriptionRequest | WebPushSubscriptionRequest, Field(discriminator="platform")
]


class VapidPublicKeyResponse(BaseModel):
    public_key: str = Field(
        ...,
        description="The VAPID public key (base64url), the applicationServerKey of pushManager.subscribe()",
        examples=["BER7QANpY49ssu45Mmhob-4r1dz13z4EQO7raTRawZ_89v3Ht6Upr3PRO-ix3BE16-F2pSYjbQGTzAIJBrkMWs0"]
    )
