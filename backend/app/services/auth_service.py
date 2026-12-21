from datetime import UTC, date, datetime, timedelta
from typing import Literal, NamedTuple, NoReturn

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import app.db.queries.session as crud_session
import app.db.queries.users as crud_users
from app.core import content_filter, security
from app.core.config import settings
from app.core.errors import (
    AuthenticationError,
    EmailBannedError,
    EmailVerificationError,
    ErrorReason,
    UserAlreadyExistsError,
)
from app.db.models import User
from app.schemas.auth import EmailLoginRequest, EmailSignUpRequest
from app.services import mail_service
from app.services.maintenance_service import RETENTION

USERNAME_TAKEN_MESSAGE = "This username is already taken."
USERNAME_UNIQUE_CONSTRAINT = "user_user_name_key"
BANNED_EMAIL_MESSAGE = "This email address can't be used for a Gym 2.0 account."


def check_email_not_banned(db: Session, email: str) -> None:
    """
    Refuses an email on the list of banned emails (BannedEmail): no signup, email change or login with it. That it is
    banned is told, unlike whether an email is registered.
    """
    if crud_users.is_email_banned(db, email):
        raise EmailBannedError(BANNED_EMAIL_MESSAGE, ErrorReason.EMAIL_BANNED)


def verification_address(user: User) -> str:
    """
    The address that has to be verified and that the verification link is sent to: the requested new email while
    an email change is pending, the account's email otherwise.
    """
    return user.email_change or user.email


class VerificationSecrets(NamedTuple):
    """
    What a verification email carries: the raw token of the link and the raw 6-digit code, which the apps take
    instead of the link. Only a signup's email has a code, an email change is confirmed with the link (code None).
    """
    token: str
    code: str | None


def _issue_email_verify_code(user: User) -> str | None:
    """
    Sets a new random verification code on the user (its hash) and returns the raw code. The code of an earlier email
    stops working, and so do the wrong codes entered for it. An email change gets no code.
    """
    code = None if user.email_change else security.generate_email_verify_code()
    user.email_verify_code = security.hash_email_verify_code(user.id, code) if code else None
    user.email_verify_code_attempts = 0
    return code


def clear_email_verification(user: User) -> None:
    """Removes the link and the code of the verification email, so neither of them works anymore."""
    user.email_verify_token = None
    user.email_verify_expire = None
    user.email_verify_code = None
    user.email_verify_code_attempts = 0


def issue_email_verification(user: User) -> VerificationSecrets:
    """
    Sets a fresh email verification token, code and expiry on the user and returns the raw token for the email link
    and the raw code. The expiry is truncated to whole seconds so the token can be derived again from the stored value.
    """
    expires_at = (datetime.now(UTC) + timedelta(hours=settings.EMAIL_VERIFY_EXPIRE_HOURS)).replace(microsecond=0)
    raw_token = security.derive_email_verify_token(user.id, verification_address(user), expires_at)

    user.email_verify_token = security.hash_session_token(raw_token)
    user.email_verify_expire = expires_at

    return VerificationSecrets(raw_token, _issue_email_verify_code(user))


def get_or_issue_email_verification(user: User) -> VerificationSecrets:
    """
    Returns the raw token of the user's current verification link if it is still valid, so a resent email
    carries the same link. Issues a new token if the current one expired or can't be derived anymore.
    The code is new either way: only its hash is stored, so the one of the earlier email can't be sent again.
    """
    if user.email_verify_token and user.email_verify_expire and user.email_verify_expire > datetime.now(UTC):
        raw_token = security.derive_email_verify_token(user.id, verification_address(user), user.email_verify_expire)
        if security.tokens_match(security.hash_session_token(raw_token), user.email_verify_token):
            return VerificationSecrets(raw_token, _issue_email_verify_code(user))

    return issue_email_verification(user)


def mark_email_verified(db: Session, user: User) -> None:
    """
    Marks the email of the user as verified. A pending email change replaces the email now, unless another account
    registered the new address in the meantime or it was banned. A password reset link sent to the old address stops
    working.
    """
    if user.email_change:
        check_email_not_banned(db, user.email_change)
        if crud_users.get_user_by_email(db, email=user.email_change, include_deleted=True):
            raise EmailVerificationError(
                "This email address is already used by another account. Please change your email to a different one.",
                ErrorReason.EMAIL_USED_BY_OTHER_ACCOUNT,
            )
        user.email = user.email_change
        user.email_change = None
        user.pw_reset_token = None
        user.pw_reset_expire = None

    user.active = True
    clear_email_verification(user)


class Signup(NamedTuple):
    """
    What a signup led to and which email its address gets:
    - "created": a new unverified account, verification has the token and code of its verification email
    - "registered": the email already has an account, raw_token is a password reset token (None without a password)
    - "deleted": the email has an account its user deleted, which a login reenables
    """
    outcome: Literal["created", "registered", "deleted"]
    user: User
    raw_token: str | None = None
    verification: VerificationSecrets | None = None


def removal_date(user: User) -> date | None:
    """The day a deleted account is removed permanently by the prune job, which the emails state."""
    if user.deleted_at is None:
        return None
    return (user.deleted_at + RETENTION).date()


def _is_unverified_signup(user: User) -> bool:
    """
    A signup whose email was never verified, like the ones the prune job removes after a few days. Accounts that have
    logged in before aren't, e.g. one that was marked unverified in the admin.
    """
    return not user.active and user.last_login is None and user.deleted_at is None


def _issue_password_reset(user: User) -> str:
    """Sets a new password reset token and expiry on the user, which replaces the previous one, and returns the raw token."""
    raw_token = security.generate_password_reset_token()
    user.pw_reset_token = security.hash_session_token(raw_token)
    user.pw_reset_expire = datetime.now(UTC) + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)
    return raw_token


def _signup_with_registered_email(db: Session, user: User) -> Signup | None:
    """
    The email of a signup already belongs to an account, which is told about the attempt instead: how to log in or
    reset the password, or how to reenable the account if it was deleted. Returns None for a deleted account without
    a password, which can't be reenabled by a login and gets no email.
    """
    if user.deleted_at is not None:
        if not user.pw_hash:
            return None
        return Signup("deleted", user)

    if not user.pw_hash:
        return Signup("registered", user)

    raw_token = _issue_password_reset(user)
    # Committed before the email is sent, so the link never carries a token that isn't stored yet
    db.commit()
    return Signup("registered", user, raw_token)


def signup_with_email(db: Session, payload: EmailSignUpRequest) -> Signup | None:
    """
    Creates an unverified account. If the email already belongs to one, nothing is created and the response stays
    the same, but the address is told about it (see Signup), so the email the response promises does arrive. An
    account of this email that never verified it is replaced by the new signup: whoever owns the address may have
    mistyped the password or never received the link, and its old verification link stops working.
    Returns None if no email has to be sent. A banned email is refused (check_email_not_banned).
    The password is hashed before any lookup to keep the response time the same in all cases.
    """
    security.validate_password_strength(payload.password)
    hashed_password = security.get_password_hash(payload.password)

    check_email_not_banned(db, payload.email)
    content_filter.check_username(payload.username)
    email_owner = crud_users.get_user_by_email(db, email=payload.email, include_deleted=True)
    replaced_id = email_owner.id if email_owner and _is_unverified_signup(email_owner) else None

    # The username of the replaced account is free again
    username_owner = crud_users.get_user_by_username(db, username=payload.username)
    if username_owner and username_owner.id != replaced_id:
        raise UserAlreadyExistsError(USERNAME_TAKEN_MESSAGE, ErrorReason.USERNAME_TAKEN)

    if email_owner and replaced_id is None:
        return _signup_with_registered_email(db, email_owner)

    now = datetime.now(UTC)
    try:
        # Savepoint, so a concurrent signup with the same email/username only rolls back this replacement and insert
        with db.begin_nested():
            if replaced_id is not None:
                crud_users.delete_user_permanently(db, replaced_id)
            new_user = crud_users.create_user_with_email(
                db=db,
                username=payload.username,
                email=payload.email,
                hashed_password=hashed_password,
                uses_ios=payload.client == "mobile",
                uses_web=payload.client == "web",
                accepted_tos=now if payload.accepted_tos else None,
                accepted_privacy=now if payload.accepted_privacy else None,
                language=payload.language
            )
    except IntegrityError as error:
        if getattr(getattr(error.orig, "diag", None), "constraint_name", None) == USERNAME_UNIQUE_CONSTRAINT:
            raise UserAlreadyExistsError(USERNAME_TAKEN_MESSAGE, ErrorReason.USERNAME_TAKEN) from error
        return None

    verification = issue_email_verification(new_user)

    # Committed before the email is sent, so the link never points to a user that doesn't exist yet
    db.commit()

    return Signup("created", new_user, verification=verification)


def resend_verification_email(db: Session, email: str) -> tuple[User, VerificationSecrets] | None:
    """
    Returns the user and the raw token and code to resend the verification email with. The token stays the same
    as long as the current link hasn't expired, the code is a new one.
    Returns None if there is no unverified account for the email, which is not reported to the caller.
    """
    user = crud_users.get_user_by_email(db, email=email)

    if not user or user.active or not user.email_verify_token:
        return None

    verification = get_or_issue_email_verification(user)
    db.commit()

    return user, verification


ALREADY_VERIFIED_MESSAGE = "Email is already verified. You can log in."
EMAIL_CHANGED_MESSAGE = "Your new email is confirmed. Use it to log in from now on."
EMAIL_VERIFIED_MESSAGE = "Email verified successfully! You can now log in."


class EmailVerification(NamedTuple):
    """
    The message to show and the account of a signup whose email was just verified, which the link may log in.
    signup_user is None for a confirmed email change and for an email that was already verified.
    """
    message: str
    signup_user: User | None = None


def _renew_expired_verification(db: Session, user: User, expired: Literal["link", "code"]) -> NoReturn:
    """Sends a new verification email for an expired link or code and raises the error that tells the user so."""
    verification = issue_email_verification(user)
    assert user.email_verify_expire is not None  # Set with the token
    # Committed explicitly, because the raised error rolls back the request transaction
    db.commit()

    what = "verification link" if expired == "link" else "code"
    if mail_service.send_verification_email(
        verification_address(user), user.id, verification.token, user.email_verify_expire,
        mail_service.verification_reason(user), verification.code, user.language
    ):
        reason = ErrorReason.VERIFICATION_LINK_EXPIRED_RESENT if expired == "link" else ErrorReason.VERIFICATION_CODE_EXPIRED_RESENT
        raise EmailVerificationError(f"This {what} has expired. A new one has been sent to your email.", reason)
    reason = ErrorReason.VERIFICATION_LINK_EXPIRED if expired == "link" else ErrorReason.VERIFICATION_CODE_EXPIRED
    raise EmailVerificationError(f"This {what} has expired. Please request a new verification email.", reason)


def verify_email(db: Session, user_id: int, token: str) -> EmailVerification:
    user = crud_users.get_user_by_id(db, user_id)

    if user and user.active and not user.email_verify_token:
        return EmailVerification(ALREADY_VERIFIED_MESSAGE)

    if (
        not user
        or not user.email_verify_token
        or not security.tokens_match(security.hash_session_token(token), user.email_verify_token)
    ):
        raise AuthenticationError("Invalid email verification link.", ErrorReason.INVALID_VERIFICATION_LINK)

    if not user.email_verify_expire or user.email_verify_expire < datetime.now(UTC):
        _renew_expired_verification(db, user, "link")

    is_email_change = user.email_change is not None
    mark_email_verified(db, user)
    db.flush()

    if is_email_change:
        return EmailVerification(EMAIL_CHANGED_MESSAGE)
    return EmailVerification(EMAIL_VERIFIED_MESSAGE, user)


# The wrong codes after which the code of a verification email stops working. A new email (resent or after the expiry)
# brings a new code with new tries, the link keeps working.
MAX_EMAIL_VERIFY_CODE_ATTEMPTS = 5
INVALID_CODE_MESSAGE = "This code is invalid. Please enter the code of the newest verification email."
TOO_MANY_CODES_MESSAGE = (
    "Too many wrong codes. Please open the link of the email or request a new email with a new code."
)


def verify_email_code(db: Session, email: str, code: str) -> EmailVerification:
    """
    Verifies the email of a signup with the 6-digit code of its verification email, which the apps show next to the
    hint to check the email. Only works for unverified signups: an email change is confirmed with the link. Every wrong
    code counts, after MAX_EMAIL_VERIFY_CODE_ATTEMPTS the code stops working. An unknown email or one without a code
    gets the same error as a wrong code. An expired code sends a new email like an expired link.
    """
    # Locked, so concurrent requests can't try more codes than allowed
    user = crud_users.get_user_by_email(db, email=email, for_update=True)

    if not user or user.active or user.email_change or not user.email_verify_code:
        raise AuthenticationError(INVALID_CODE_MESSAGE, ErrorReason.INVALID_VERIFICATION_CODE)

    if user.email_verify_code_attempts >= MAX_EMAIL_VERIFY_CODE_ATTEMPTS:
        raise AuthenticationError(TOO_MANY_CODES_MESSAGE, ErrorReason.TOO_MANY_VERIFICATION_CODES)

    if not security.tokens_match(security.hash_email_verify_code(user.id, code), user.email_verify_code):
        user.email_verify_code_attempts += 1
        # Committed explicitly, because the raised error rolls back the request transaction
        db.commit()
        if user.email_verify_code_attempts >= MAX_EMAIL_VERIFY_CODE_ATTEMPTS:
            raise AuthenticationError(TOO_MANY_CODES_MESSAGE, ErrorReason.TOO_MANY_VERIFICATION_CODES)
        raise AuthenticationError(INVALID_CODE_MESSAGE, ErrorReason.INVALID_VERIFICATION_CODE)

    if not user.email_verify_expire or user.email_verify_expire < datetime.now(UTC):
        _renew_expired_verification(db, user, "code")

    mark_email_verified(db, user)
    db.flush()

    return EmailVerification(EMAIL_VERIFIED_MESSAGE, user)


def login_with_email(db: Session, payload: EmailLoginRequest, ip_address: str | None) -> tuple[str, int, User | None]:
    """
    Logging in to a deleted account reenables it, as long as the prune job hasn't removed it yet. An account whose
    email was banned can't log in, so a banned user can't reenable their deleted account either.
    Returns the raw session token, its maximum lifetime in seconds and the user if the account was reenabled (None otherwise).
    """
    user = crud_users.get_user_by_email(db, email=payload.email, include_deleted=True)

    # Always runs bcrypt, also for unknown emails and OAuth-only accounts, so timing doesn't reveal accounts
    password_valid = security.verify_password(payload.password, user.pw_hash if user else None)

    if not user or not password_valid:
        if user:
            crud_users.update_on_failed_login(db, user.id)
            # Committed explicitly, because the raised error rolls back the request transaction
            db.commit()
        raise AuthenticationError("Invalid email or password.", ErrorReason.INVALID_CREDENTIALS)

    check_email_not_banned(db, user.email)

    if not user.active:
        raise EmailVerificationError("Email not verified. Please verify your email before logging in.", ErrorReason.EMAIL_NOT_VERIFIED)

    reenabled = user.deleted_at is not None
    if reenabled:
        crud_users.restore_deleted_user(user)

    raw_token, max_age_seconds = start_session(db, user, payload.client, ip_address)
    return raw_token, max_age_seconds, user if reenabled else None


def start_session(db: Session, user: User, client: Literal["mobile", "web"], ip_address: str | None) -> tuple[str, int]:
    """
    Logs the user in: creates a session for the client and records the login.
    Returns the raw session token and its maximum lifetime in seconds.
    """
    crud_users.update_on_successful_login(db, user.id)

    if client == "mobile":
        user.uses_ios = True
    else:
        user.uses_web = True

    raw_token = security.generate_session_token()
    crud_session.create_session(db, user_id=user.id, raw_token=raw_token, agent=client, ip_address=ip_address)

    db.commit()

    # The cookie lives as long as the session can at most, the database decides whether it is still valid
    max_lifetime = crud_session.get_session_lifetime().max
    return raw_token, int(max_lifetime.total_seconds())


INVALID_RESET_LINK_MESSAGE = "This password reset link is invalid or has expired. Please request a new one."


def request_password_reset(db: Session, email: str) -> tuple[User, str] | None:
    """
    Stores the hash and expiry of a new password reset token on the user and returns the user and the raw token
    for the email link. A new request replaces the token, so only the newest link works.
    A deleted account gets the link too: the new password doesn't reenable the account, logging in with it does.
    Returns None if there is no account with a password for the email, which is not reported to the caller.
    """
    user = crud_users.get_user_by_email(db, email=email, include_deleted=True)

    if not user or not user.pw_hash:
        return None

    raw_token = _issue_password_reset(user)

    # Committed before the email is sent, so the link never carries a token that isn't stored yet
    db.commit()

    return user, raw_token


def get_user_for_password_reset(db: Session, token: str) -> User:
    """Returns the user of a valid, unexpired password reset token. Raises an AuthenticationError otherwise."""
    user = crud_users.get_user_by_reset_token(db, security.hash_session_token(token)) if token else None

    if not user:
        raise AuthenticationError(INVALID_RESET_LINK_MESSAGE, ErrorReason.INVALID_RESET_LINK)

    return user


def reset_password(db: Session, token: str, new_password: str) -> bool:
    """
    Sets the new password of the user of a valid password reset token, invalidates the token and logs the user out
    on all devices. Since the link proves the user owns the email, an account whose email wasn't verified yet is
    activated as well. A deleted account stays deleted until its user logs in.
    Returns whether the account is deleted.
    """
    user = get_user_for_password_reset(db, token)

    security.validate_password_strength(new_password)

    user.pw_hash = security.get_password_hash(new_password)
    user.updated_pw_at = datetime.now(UTC)
    user.pw_reset_token = None
    user.pw_reset_expire = None
    user.failed_login_attempts = 0

    if not user.active:
        user.active = True
        clear_email_verification(user)

    crud_session.delete_all_sessions_for_user(db, user.id)
    db.flush()

    return user.deleted_at is not None


def logout_session(db: Session, raw_token: str | None) -> None:
    """
    Does nothing without a token.
    """
    if not raw_token:
        return

    crud_session.delete_session_by_token(db, raw_token)
