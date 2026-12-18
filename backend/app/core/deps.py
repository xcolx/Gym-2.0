from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.cookies import SESSION_COOKIE_NAME, clear_session_cookie_headers
from app.core.errors import EmailVerificationError, ErrorReason, UserNotFoundError
from app.db.models import Session as UserSession
from app.db.models import User
from app.db.queries.session import check_session_token
from app.db.queries.users import get_user_by_id
from app.db.session import get_db

# The database session of a request. Use this instead of Depends(get_db) everywhere:
# - scope="function" commits before the response is sent. With the default scope the commit would only run
#   after the client already received a success response, and row locks would be held while it is sent.
# - Dependencies with a different scope are not shared, so mixing both would give one request two sessions.
DbSession = Depends(get_db, scope="function")


class SessionError(HTTPException):
    """A 401 for a missing or invalid session cookie, with a reason for the apps (main.http_reason_handler)."""

    def __init__(self, detail: str, reason: ErrorReason, headers: dict[str, str] | None = None):
        super().__init__(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail, headers=headers)
        self.reason = reason


def get_current_session(request: Request, db: Session = DbSession) -> UserSession:
    """Returns the session of the cookie, or raises a 401. Shared by the dependencies of a request, so checked once."""
    token = request.cookies.get(SESSION_COOKIE_NAME)

    if not token:
        raise SessionError("Not authenticated. Session cookie missing.", ErrorReason.NOT_AUTHENTICATED)

    active_session = check_session_token(db, raw_token=token)

    if not active_session:
        raise SessionError(
            "Session expired or invalid token.", ErrorReason.SESSION_EXPIRED, headers=clear_session_cookie_headers()
        )

    # The rate limits of the endpoint are counted for this user (core.rate_limit.user_or_ip). FastAPI resolves the
    # dependencies before slowapi checks the limit, so it is set by then.
    request.state.user_id = active_session.user_id
    return active_session


def get_current_user_id(active_session: UserSession = Depends(get_current_session)) -> int:
    """Returns the user ID of the session in the cookie, or raises a 401."""
    return active_session.user_id


def get_current_user(
    db: Session = DbSession,
    user_id: int = Depends(get_current_user_id)
) -> User:
    user = get_user_by_id(db, user_id)

    if not user:
        raise UserNotFoundError("No user found for the given session token.", ErrorReason.ACCOUNT_NOT_FOUND)

    if user.deleted_at is not None:
        raise UserNotFoundError("Deleted user account.", ErrorReason.ACCOUNT_DELETED)

    if not user.active:
        raise EmailVerificationError("Email not verified. Please verify your email before logging in.", ErrorReason.EMAIL_NOT_VERIFIED)

    return user
