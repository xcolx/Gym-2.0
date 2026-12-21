from typing import Literal
from urllib.parse import urlencode

from fastapi import APIRouter, BackgroundTasks, Request, Response, status
from fastapi.responses import RedirectResponse
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.cookies import SESSION_COOKIE_NAME, clear_session_cookie, set_session_cookie
from app.core.deps import DbSession
from app.core.errors import ErrorReason, FeatureNotImplementedError
from app.core.rate_limit import limiter
from app.db.queries.session import check_session_token
from app.schemas import (
    AuthResponse,
    EmailLoginRequest,
    EmailSignUpRequest,
    ForgotPasswordRequest,
    OAuthAuthLoginRequest,
    OAuthAuthSignUpRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    VerifyEmailCodeRequest,
    VerifyEmailRequest,
    VerifyEmailResponse,
)
from app.services import auth_service, mail_service

router = APIRouter()

SIGNUP_MESSAGE = (
    "Registration received. Please check your inbox to verify your email. "
    "If no email arrives, you can request a new one."
)
RESEND_MESSAGE = "If an unverified account exists for this email, a verification email has been sent."
FORGOT_PASSWORD_MESSAGE = "If an account exists for this email, we sent you a link to reset your password."
VERIFIED_AND_LOGGED_IN_MESSAGE = "Your email is verified. Welcome to Gym 2.0!"


@router.post("/signup/email", status_code=status.HTTP_201_CREATED, response_model=AuthResponse)
@limiter.limit("3/minute", key_func=get_remote_address)
def signup_with_email(
    request: Request,
    payload: EmailSignUpRequest,
    background_tasks: BackgroundTasks,
    db: Session = DbSession
):
    """
    Sends the verification email. The response is the same whether or not the email is already registered. If it is,
    the address gets an email about the attempt instead: how to log in or reset the password, or how to reenable the
    account if it was deleted. An account that never verified the email is replaced by the new signup.
    """
    result = auth_service.signup_with_email(db, payload)

    # Sent after the response, so the response time doesn't reveal whether the email was already registered
    if result and result.outcome == "created":
        user, verification = result.user, result.verification
        assert verification is not None and user.email_verify_expire is not None  # Set with the token
        background_tasks.add_task(
            mail_service.send_verification_email, user.email, user.id, verification.token, user.email_verify_expire,
            "signup", verification.code, user.language
        )
    elif result and result.outcome == "registered":
        user = result.user
        background_tasks.add_task(
            mail_service.send_account_notice_email, user.email, user.id, "signup_registered",
            result.raw_token, user.pw_reset_expire if result.raw_token else None, language=user.language
        )
    elif result:
        user = result.user
        background_tasks.add_task(
            mail_service.send_account_notice_email, user.email, user.id, "signup_deleted",
            removal_date=auth_service.removal_date(user), language=user.language
        )

    return {"success": True, "message": SIGNUP_MESSAGE}


@router.post("/verify-email/resend", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("2/minute", key_func=get_remote_address)
def resend_verification_email(
    request: Request,
    payload: ResendVerificationRequest,
    background_tasks: BackgroundTasks,
    db: Session = DbSession
):
    """
    Sends the verification email again, e.g. if it didn't arrive. The link stays the same until it expires, the code
    is a new one (the one of the earlier email stops working).
    The response is the same whether or not an unverified account exists for the email.
    """
    result = auth_service.resend_verification_email(db, payload.email)

    if result:
        user, verification = result
        assert user.email_verify_expire is not None  # Set with the token
        background_tasks.add_task(
            mail_service.send_verification_email, auth_service.verification_address(user), user.id, verification.token,
            user.email_verify_expire, mail_service.verification_reason(user), verification.code, user.language
        )

    return {"success": True, "message": RESEND_MESSAGE}


@router.get("/verify-email", include_in_schema=False)
@limiter.limit("10/minute", key_func=get_remote_address)
def verify_email_link(request: Request, user_id: int, token: str):
    """
    The verification links of emails sent before the links opened the apps (VERIFY_URL of the mailserver) lead here.
    Redirects to the page of the web app, which the iOS app opens instead if it is installed. Can be removed once
    those links have expired (EMAIL_VERIFY_EXPIRE_HOURS after the release).
    """
    return _redirect_to_web_app("/verify-email", {"user_id": user_id, "token": token})


@router.post("/verify-email", status_code=status.HTTP_200_OK, response_model=VerifyEmailResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def verify_email(
    request: Request,
    payload: VerifyEmailRequest,
    response: Response,
    db: Session = DbSession
):
    """
    Sent by the apps for the link of the verification email (/verify-email of the web app). Validates the token and
    marks the email as verified. If the link has expired, a new verification email is sent automatically.
    The email of a new account is verified and the request has no valid session (e.g. not logged in as someone else
    on the device): the user is logged in right away, with an HTTP-only session cookie like the login sets.
    """
    verification = auth_service.verify_email(db, payload.user_id, payload.token)
    return _log_in_verified_signup(request, response, db, verification, payload.client)


@router.post("/verify-email/code", status_code=status.HTTP_200_OK, response_model=VerifyEmailResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def verify_email_code(
    request: Request,
    payload: VerifyEmailCodeRequest,
    response: Response,
    db: Session = DbSession
):
    """
    Sent by the apps for the 6-digit code of the verification email of a signup, which the hint to check the email
    takes instead of the link. Marks the email as verified and logs the new account in like the link does
    (POST /verify-email). 401 for a wrong code, the same for an email without an unverified signup. After 5 wrong codes
    the code stops working: the link still does, and a new email (POST /verify-email/resend) brings a new code.
    An expired code sends a new email automatically (403).
    """
    verification = auth_service.verify_email_code(db, payload.email, payload.code)
    return _log_in_verified_signup(request, response, db, verification, payload.client)


def _log_in_verified_signup(
    request: Request,
    response: Response,
    db: Session,
    verification: auth_service.EmailVerification,
    client: Literal["mobile", "web"]
) -> dict[str, bool | str]:
    """
    Logs in the new account whose email was just verified, with an HTTP-only session cookie like the login sets, unless
    the request has a valid session (e.g. of another account logged in on the device).
    """
    user = verification.signup_user

    if user is None or user.deleted_at is not None or _has_valid_session(request, db):
        return {"success": True, "message": verification.message, "logged_in": False}

    raw_token, max_age_seconds = auth_service.start_session(
        db, user, client, request.client.host if request.client else None
    )
    set_session_cookie(response, raw_token, max_age_seconds)

    return {"success": True, "message": VERIFIED_AND_LOGGED_IN_MESSAGE, "logged_in": True}


@router.post("/forgot-password", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("2/minute", key_func=get_remote_address)
def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = DbSession
):
    """
    Sends an email with a link to the password reset page (/reset-password of the web app), also for an account its user
    deleted: the email then explains that only logging in reenables the account.
    The response is the same whether or not an account exists for the email.
    """
    result = auth_service.request_password_reset(db, payload.email)

    # Sent after the response, so the response time doesn't reveal whether an account exists
    if result:
        user, raw_token = result
        assert user.pw_reset_expire is not None  # Set with the token
        background_tasks.add_task(
            mail_service.send_password_reset_email, user.email, user.id, raw_token, user.pw_reset_expire,
            auth_service.removal_date(user), user.language
        )

    return {"success": True, "message": FORGOT_PASSWORD_MESSAGE}


@router.get("/reset-password", include_in_schema=False)
@limiter.limit("10/minute", key_func=get_remote_address)
def reset_password_link(request: Request, token: str = ""):
    """
    The password reset links of emails sent before the links opened the apps (RESET_URL of the mailserver) lead here.
    Redirects to the page of the web app, which the iOS app opens instead if it is installed. Can be removed once
    those links have expired (PASSWORD_RESET_EXPIRE_MINUTES after the release).
    """
    return _redirect_to_web_app("/reset-password", {"token": token})


@router.post("/reset-password", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    db: Session = DbSession
):
    """
    Sent by the apps for the link of the password reset email (/reset-password of the web app). Sets the new password
    and logs the user out on all devices, the user logs in with the new password afterwards.
    """
    deleted = auth_service.reset_password(db, payload.token, payload.password)

    if deleted:
        return {"success": True, "message": (
            "Your password has been changed. Your account is still deleted: log in with your new password to "
            "reenable it."
        )}

    return {"success": True, "message": "Your password has been changed. You can now log in with your new password."}


@router.post("/signup/oauth", status_code=status.HTTP_201_CREATED, response_model=AuthResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def signup_with_oauth(
    request: Request,
    payload: OAuthAuthSignUpRequest,
    response: Response,
    db: Session = DbSession
):
    raise FeatureNotImplementedError(f"Signing up with {payload.provider} is not available yet.", ErrorReason.SIGNUP_PROVIDER_UNAVAILABLE, provider=payload.provider.capitalize())


@router.post("/login/email", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def login_with_email(
    request: Request,
    payload: EmailLoginRequest,
    response: Response,
    background_tasks: BackgroundTasks,
    db: Session = DbSession
):
    """
    Sets an HTTP-only session cookie on success. An account its user deleted is reenabled by the login, which the
    account's address is told by email.
    """
    raw_token, max_age_seconds, reenabled_user = auth_service.login_with_email(
        db, payload, request.client.host if request.client else None
    )

    set_session_cookie(response, raw_token, max_age_seconds)

    if reenabled_user:
        background_tasks.add_task(
            mail_service.send_account_notice_email, reenabled_user.email, reenabled_user.id, "reenabled",
            language=reenabled_user.language
        )
        return {"success": True, "message": "Welcome back! Your account has been reenabled."}

    return {
        "success": True,
        "message": "Authentication successful."
    }


@router.post("/login/oauth", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("5/minute", key_func=get_remote_address)
def login_with_oauth(
    request: Request,
    payload: OAuthAuthLoginRequest,
    response: Response,
    db: Session = DbSession
):
    raise FeatureNotImplementedError(f"Logging in with {payload.provider} is not available yet.", ErrorReason.LOGIN_PROVIDER_UNAVAILABLE, provider=payload.provider.capitalize())


@router.post("/logout", status_code=status.HTTP_200_OK, response_model=AuthResponse)
@limiter.limit("10/minute", key_func=get_remote_address)
def logout(
    request: Request,
    response: Response,
    db: Session = DbSession
):
    """
    Deletes the session and clears its cookie.
    """
    raw_token = request.cookies.get(SESSION_COOKIE_NAME)
    auth_service.logout_session(db, raw_token)

    clear_session_cookie(response)

    return {"success": True, "message": "Logout successful."}


def _has_valid_session(request: Request, db: Session) -> bool:
    """Whether the request carries the cookie of a valid session, e.g. of another account logged in on the device."""
    raw_token = request.cookies.get(SESSION_COOKIE_NAME)
    return raw_token is not None and check_session_token(db, raw_token=raw_token) is not None


def _redirect_to_web_app(path: str, params: dict[str, str | int]) -> RedirectResponse:
    """Redirects to the page of the web app. No referrer, so the token of the URL isn't passed on."""
    return RedirectResponse(
        f"{settings.WEB_URL}{path}?{urlencode(params)}",
        status_code=status.HTTP_302_FOUND,
        headers={"Referrer-Policy": "no-referrer", "Cache-Control": "no-store"},
    )
