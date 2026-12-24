"""
Collects the errors of the backend and its jobs for the errors page of the admin (app/admin/errors.py): the errors the
app logs, the exceptions no handler caught and the database errors answered with 500 or 503. Equal errors are counted
together in memory and added to the app_errors table every few seconds by a thread, so an error never waits for the
database and the ones of a database outage are written once it is over.

Nothing that identifies a user is stored: neither the message of an exception (it may quote values) nor the arguments
of a log message, only what describe_error takes over.
"""
import hashlib
import logging
import re
import threading
from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import NamedTuple

import httpx
from sqlalchemy import func, literal_column
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.request_stats import STANDARD_METHODS, platform_of
from app.db.models import AppError
from app.db.session import SessionLocal
from app.util.logging import app_traceback, describe_database_error
from app.util.routing import route_template

logger = logging.getLogger(__name__)

FLUSH_INTERVAL_SECONDS = 10
# Different errors kept in memory while they can't be written, more are only in the logs
MAX_PENDING = 200

_PLACEHOLDER = re.compile(r"%[-#0 +]*\d*(?:\.\d+)?[a-z]")


class ErrorKey(NamedTuple):
    """What makes errors equal."""
    source: str
    message: str
    error: str
    method: str
    route: str
    status: int | None
    traceback: str

    @property
    def fingerprint(self) -> str:
        return hashlib.sha256(repr(tuple(self)).encode()).hexdigest()


@dataclass
class Occurrences:
    first_seen: datetime
    last_seen: datetime
    count: int = 0
    platforms: set[str] = field(default_factory=set)

    def merge(self, other: "Occurrences") -> None:
        self.first_seen = min(self.first_seen, other.first_seen)
        self.last_seen = max(self.last_seen, other.last_seen)
        self.count += other.count
        self.platforms |= other.platforms


def describe_error(error: BaseException | None) -> str:
    """The class of the error and what is known to contain no values."""
    if error is None:
        return ""
    if isinstance(error, SQLAlchemyError):
        return describe_database_error(error)
    if isinstance(error, httpx.HTTPStatusError):
        return f"{type(error).__name__} status={error.response.status_code}"
    return type(error).__name__


class ErrorLog:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._pending: dict[ErrorKey, Occurrences] = {}
        self._source = "api"

    def record(
        self, message: str, error: BaseException | None = None, *, detail: str = "", scope: Scope | None = None,
        status: int | None = None
    ) -> None:
        """
        Counts an error. message and detail are stored, so they must not contain data of the users. scope is the one
        of the request it happened in.
        """
        method = scope["method"] if scope else ""
        now = datetime.now(UTC)
        key = ErrorKey(
            source=self._source,
            message=message[:255],
            error=" ".join(filter(None, (describe_error(error), detail)))[:1000],
            method=method if not method or method in STANDARD_METHODS else "OTHER",
            route=route_template(scope)[:255] if scope else "",
            status=status,
            traceback=app_traceback(error) if error else "",
        )
        platforms = {platform_of(Headers(scope=scope).get("user-agent", ""))} if scope else set()
        self._add({key: Occurrences(now, now, 1, platforms)})

    def _add(self, errors: dict[ErrorKey, Occurrences]) -> None:
        with self._lock:
            for key, occurrences in errors.items():
                if key in self._pending:
                    self._pending[key].merge(occurrences)
                elif len(self._pending) < MAX_PENDING:
                    self._pending[key] = occurrences

    def flush(self) -> None:
        """Writes the pending errors. If that fails they are kept and written with the next flush."""
        with self._lock:
            errors, self._pending = self._pending, {}
        if not errors:
            return
        try:
            _write(errors)
        except Exception as error:
            # A warning, so it isn't collected itself
            logger.warning("Writing %d errors failed, trying again with the next flush: %s", len(errors), describe_error(error))
            self._add(errors)

    @contextmanager
    def collecting(self, source: str) -> Generator[None]:
        """Collects the errors the app logs in this process and writes all errors until the block ends."""
        self._source = source
        stopped = threading.Event()

        def flush_periodically() -> None:
            while not stopped.wait(FLUSH_INTERVAL_SECONDS):
                self.flush()

        handler = _ErrorLogHandler(self)
        thread = threading.Thread(target=flush_periodically, name="error-log", daemon=True)
        logging.getLogger("app").addHandler(handler)
        thread.start()
        try:
            yield
        finally:
            logging.getLogger("app").removeHandler(handler)
            stopped.set()
            thread.join()
            self.flush()


class _ErrorLogHandler(logging.Handler):
    """
    Records what the app logs as an error. The arguments of the message are left out, a log call passes what should be
    stored of them as extra={"detail": ...}, or extra={"recorded": True} if it recorded the error itself.
    """

    def __init__(self, errors: ErrorLog) -> None:
        super().__init__(logging.ERROR)
        self._errors = errors

    def emit(self, record: logging.LogRecord) -> None:
        if getattr(record, "recorded", False):
            return
        try:
            self._errors.record(
                _PLACEHOLDER.sub("…", str(record.msg)),
                record.exc_info[1] if record.exc_info else None,
                detail=getattr(record, "detail", ""),
            )
        except Exception:
            self.handleError(record)


def _write(errors: dict[ErrorKey, Occurrences]) -> None:
    """Adds the errors to their rows, creating the rows that don't exist yet."""
    rows = [
        {
            "fingerprint": key.fingerprint, **key._asdict(), "count": occurrences.count,
            "platforms": sorted(occurrences.platforms), "first_seen": occurrences.first_seen,
            "last_seen": occurrences.last_seen,
        }
        for key, occurrences in errors.items()
    ]
    # In the same order in every process, so that two of them can't wait for each other's rows
    statement = insert(AppError).values(sorted(rows, key=lambda row: str(row["fingerprint"])))
    excluded = statement.excluded
    statement = statement.on_conflict_do_update(
        index_elements=["fingerprint"],
        set_={
            "count": AppError.count + excluded["count"],
            "first_seen": func.least(AppError.first_seen, excluded.first_seen),
            "last_seen": func.greatest(AppError.last_seen, excluded.last_seen),
            "platforms": literal_column(
                "ARRAY(SELECT DISTINCT p FROM unnest(app_errors.platforms || excluded.platforms) AS t(p) ORDER BY p)"
            ),
        },
    )
    with SessionLocal() as session:
        session.execute(statement)
        session.commit()


error_log = ErrorLog()


class ErrorLogMiddleware:
    """Records the exceptions no handler caught, of the API and the admin. uvicorn logs them and they are answered with 500."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        try:
            await self.app(scope, receive, send)
        except Exception as error:
            if scope["type"] == "http":
                error_log.record("Unhandled exception", error, scope=scope, status=500)
            raise
