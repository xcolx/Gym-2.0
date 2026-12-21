from typing import Literal

from pydantic import BaseModel, Field

from app.core.security import EMAIL_VERIFY_CODE_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH
from app.schemas.fields import NormalizedEmail, StrongPassword, Username


class BaseAuthRequest(BaseModel):
    client: Literal["mobile", "web"] = Field(
        ...,
        description="The client type initiating the request: either 'mobile' or 'web'. Recorded on the session and the "
        "user (uses_ios, uses_web), every client gets the same session lifetime.",
        examples=["mobile", "web"]
    )


class EmailLoginRequest(BaseAuthRequest):
    email: NormalizedEmail = Field(
        ...,
        description="Registered email address of the user. Case-insensitive, surrounding whitespace is ignored.",
        examples=["john.smith@gym2.app"]
    )
    password: str = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The user's password.",
        examples=["Str0ngP@ssw0rd!"]
    )


class EmailSignUpRequest(EmailLoginRequest):
    password: StrongPassword = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The user's password. Must be between 8 and 50 characters and contain at least two of: lowercase letters, uppercase letters, digits, special characters.",
        examples=["Str0ngP@ssw0rd!"]
    )
    username: Username = Field(
        ...,
        description="Unique, case-sensitive username for the user, between 3 and 20 characters. Allowed characters: a-z, A-Z, 0-9, '_', '.', '-'.",
        examples=["marggus", "fit_guy123", "muscle_mommy123"]
    )
    # Optional, since iOS up to 4.1.0 doesn't send them
    accepted_tos: bool = Field(
        False,
        description="Whether the user accepted the current terms of use. If not, the apps ask after the login.",
        examples=[True]
    )
    accepted_privacy: bool = Field(
        False,
        description="Whether the user accepted the current privacy policy. If not, the apps ask after the login.",
        examples=[True]
    )
    # Optional, since older versions of the apps don't send it
    language: str = Field(
        "en",
        pattern=r"^[a-z]{2}$",
        description="The language of the app in ISO 639-1 format, the language of the verification email and of the "
        "user's push notifications and emails (user.language). The apps keep it up to date with PATCH /v1/users/me.",
        examples=["en", "de"]
    )


class ResendVerificationRequest(BaseModel):
    email: NormalizedEmail = Field(
        ...,
        description="Email address of the unverified account. Case-insensitive, surrounding whitespace is ignored.",
        examples=["john.smith@gym2.app"]
    )


class VerifyEmailRequest(BaseAuthRequest):
    user_id: int = Field(..., description="The user_id of the verification link.", examples=[42])
    token: str = Field(..., max_length=255, description="The token of the verification link.")


class VerifyEmailCodeRequest(BaseAuthRequest):
    email: NormalizedEmail = Field(
        ...,
        description="Email address of the unverified signup. Case-insensitive, surrounding whitespace is ignored.",
        examples=["john.smith@gym2.app"]
    )
    code: str = Field(
        ...,
        pattern=rf"^\d{{{EMAIL_VERIFY_CODE_LENGTH}}}$",
        description="The 6-digit code of the newest verification email, digits only.",
        examples=["042917"]
    )


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., max_length=255, description="The token of the password reset link.")
    password: StrongPassword = Field(
        ...,
        min_length=PASSWORD_MIN_LENGTH,
        max_length=PASSWORD_MAX_LENGTH,
        description="The new password. Must be between 8 and 50 characters and contain at least two of: lowercase letters, uppercase letters, digits, special characters.",
        examples=["Str0ngP@ssw0rd!"]
    )


class ForgotPasswordRequest(BaseModel):
    email: NormalizedEmail = Field(
        ...,
        description="Email address of the account whose password should be reset. Case-insensitive, surrounding whitespace is ignored.",
        examples=["john.smith@gym2.app"]
    )


class OAuthAuthLoginRequest(BaseAuthRequest):
    id_token: str = Field(
        ...,
        description="The ID token returned by the external identity provider (Google/Apple) frontend SDKs.",
        examples=["eyJhbGciOiJSUzI1NiJ9..."]
    )
    provider: Literal["google", "apple"] = Field(
        ...,
        description="The external identity provider used for authentication: either 'google' or 'apple'.",
        examples=["google", "apple"]
    )


class OAuthAuthSignUpRequest(OAuthAuthLoginRequest):
    username: Username = Field(
        ...,
        description="Unique, case-sensitive username for the user, between 3 and 20 characters. Allowed characters: a-z, A-Z, 0-9, '_', '.', '-'.",
        examples=["johnsmith", "fit_guy123", "muscle_mommy123"]
    )


class AuthResponse(BaseModel):
    success: bool = Field(
        ...,
        description="Indicates if the authentication operation completed successfully.",
        examples=[True]
    )
    message: str = Field(
        ...,
        description="A user-friendly message explaining the result of the action.",
        examples=["User registered successfully. Please check your emails.", "Successfully authenticated via Google.", "Logout successful."]
    )


class VerifyEmailResponse(AuthResponse):
    logged_in: bool = Field(
        ...,
        description="Whether the response set a session cookie: the email of a new account was verified and the "
        "request had no valid session. Not for a confirmed email change or an email that was already verified.",
        examples=[True]
    )
