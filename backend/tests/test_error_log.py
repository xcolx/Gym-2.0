import logging
import threading
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import new_client, run_sql
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from app.core import deps, error_log
from app.core.error_log import ErrorLog
from app.main import app
from app.services import maintenance_service

IOS = {"user-agent": "Gym%202.0/1 CFNetwork/1 Darwin/1"}


@pytest.fixture
def errors(monkeypatch) -> ErrorLog:
    """An empty error log, flushed by the tests (no thread writes it, see new_client)."""
    log = ErrorLog()
    monkeypatch.setattr(error_log, "error_log", log)
    monkeypatch.setattr("app.main.error_log", log)
    return log


@pytest.fixture
def fail_requests(monkeypatch):
    """Lets every request with a session fail."""
    def set_failure(fail) -> None:
        monkeypatch.setattr(deps, "check_session_token", lambda db, raw_token: fail(db))
    return set_failure


def stored() -> list:
    return list(run_sql("SELECT * FROM app_errors ORDER BY last_seen"))


def raise_secret(db=None):
    raise ValueError("secret@example.com")


def test_unhandled_exceptions_are_counted_without_their_message(make_user, errors, fail_requests):
    user = make_user("alice")
    fail_requests(raise_secret)
    client = TestClient(app, base_url="http://testserver", client=("127.0.0.1", 50000), raise_server_exceptions=False)
    client.cookies = user.client.cookies

    assert client.delete("/v1/workouts/4711", headers=IOS).status_code == 500
    errors.flush()
    assert client.delete("/v1/workouts/4712", headers={"user-agent": "Mozilla/5.0"}).status_code == 500
    assert client.delete("/v1/workouts/4713", headers=IOS).status_code == 500
    errors.flush()

    [row] = stored()
    assert (row.source, row.message, row.error) == ("api", "Unhandled exception", "ValueError")
    assert (row.method, row.route, row.status) == ("DELETE", "/v1/workouts/{workout_id}", 500)
    assert (row.count, row.platforms) == (3, ["ios", "web"])
    assert row.first_seen < row.last_seen
    assert "app/core/deps.py" in row.traceback
    assert not any(secret in str(row) for secret in ("secret", "4711", "alice", "127.0.0.1"))


@pytest.mark.parametrize("fail, status, error", [
    (lambda db: db.execute(text("SELECT CAST(:v AS integer)"), {"v": "secret"}), 500, "DataError (InvalidTextRepresentation) sqlstate=22P02"),
    (lambda db: (_ for _ in ()).throw(OperationalError("SELECT 1", {}, Exception("connection refused"))), 503, "OperationalError (Exception) message=connection refused"),
])
def test_database_errors_are_recorded_once(make_user, errors, fail_requests, fail, status, error):
    user = make_user("alice")
    fail_requests(fail)

    with errors.collecting("api"):
        assert user.client.get("/v1/workouts").status_code == status

    [row] = stored()
    assert (row.message, row.error, row.status, row.route, row.count) == ("Database error", error, status, "/v1/workouts", 1)


def test_client_errors_are_not_recorded(client, errors):
    with errors.collecting("api"):
        assert client.get("/v1/users/me").status_code == 401
        assert client.get("/nope").status_code == 404

    assert stored() == []


def test_logged_errors_are_recorded_without_their_arguments(errors):
    logger = logging.getLogger("app.services.test")
    with errors.collecting("push-worker"):
        try:
            response = httpx.Response(500, request=httpx.Request("POST", "http://mailserver/secret"))
            response.raise_for_status()
        except httpx.HTTPStatusError:
            logger.exception("Failed to send the %s email for user %s", "secret", 4711)
        logger.error("Refused: %s %s", 400, "secret", extra={"detail": "status=400 reason=BadTopic"})
        logger.warning("Only a warning")

    rows = {row.message: row for row in stored()}
    assert set(rows) == {"Failed to send the … email for user …", "Refused: … …"}
    failed, refused = rows["Failed to send the … email for user …"], rows["Refused: … …"]
    assert failed.error == "HTTPStatusError status=500" and refused.error == "status=400 reason=BadTopic"
    assert (failed.source, failed.method, failed.route, failed.status, failed.platforms) == ("push-worker", "", "", None, [])
    assert "secret" not in str(rows) and "4711" not in str(rows)


def test_errors_are_kept_until_they_can_be_written(errors, monkeypatch, caplog):
    write = error_log._write
    monkeypatch.setattr(error_log, "_write", raise_secret)
    with errors.collecting("api"):
        errors.record("Broken")
        errors.flush()
        assert stored() == []
        errors.record("Broken")
        monkeypatch.setattr(error_log, "_write", write)

    [row] = stored()
    assert (row.message, row.count) == ("Broken", 2)
    assert "Writing 1 errors failed" in caplog.text and "secret" not in caplog.text


def test_the_pending_errors_are_limited(errors, monkeypatch):
    monkeypatch.setattr(error_log, "MAX_PENDING", 2)
    for message in ("a", "b", "c", "a"):
        errors.record(message)
    errors.flush()

    assert {(row.message, row.count) for row in stored()} == {("a", 2), ("b", 1)}


def test_the_thread_writes_while_collecting(errors, monkeypatch):
    monkeypatch.setattr(error_log, "FLUSH_INTERVAL_SECONDS", 0.01)
    written = threading.Event()
    monkeypatch.setattr(error_log, "_write", lambda errors: written.set())

    with errors.collecting("api"):
        errors.record("Broken")
        assert written.wait(5)


def test_the_app_still_prints_its_errors(errors, capfd):
    """The handler of the error log would otherwise replace the output Python falls back to without one."""
    root = logging.getLogger()
    handlers, level = root.handlers[:], root.level
    root.handlers.clear()
    try:
        with TestClient(app):
            logging.getLogger("app.services.test").error("Visible in the logs")
    finally:
        root.handlers[:] = handlers
        root.setLevel(level)

    assert "ERROR app.services.test: Visible in the logs" in capfd.readouterr().err


def test_the_page_lists_the_most_recent_errors_first(errors):
    admin = new_client()
    admin.headers["host"] = "admin.localhost"
    assert "No errors in the last 14 days." in admin.get("/errors").text

    try:
        raise_secret()
    except ValueError as error:
        errors.record("<b>Older</b>", error)
    errors.flush()
    errors.record("Newer", scope={"type": "http", "method": "GET", "headers": []}, status=500)
    errors.flush()

    response = admin.get("/errors")
    assert response.status_code == 200
    page = response.text
    assert page.index("Newer") < page.index("&lt;b&gt;Older&lt;/b&gt;") and "<b>Older</b>" not in page
    assert "GET (no route)" in page and "500 · other" in page and "No errors" not in page


def test_the_table_lists_the_errors_with_their_details(errors):
    admin = new_client()
    admin.headers["host"] = "admin.localhost"
    errors.record("Broken", ValueError())
    errors.flush()
    [row] = stored()

    listed = admin.get("/app-error/list", params={"search": "Broken"})
    details = admin.get(f"/app-error/details/{row.fingerprint}")

    assert listed.status_code == 200 and "Broken" in listed.text and "ValueError" in listed.text
    assert details.status_code == 200 and row.fingerprint in details.text


def test_errors_that_stopped_are_removed_after_14_days(errors, db):
    errors.record("Old")
    errors.record("Recent")
    errors.flush()
    for message, days in (("Old", 15), ("Recent", 13)):
        run_sql(
            "UPDATE app_errors SET last_seen = :seen WHERE message = :message",
            seen=datetime.now(UTC) - timedelta(days=days), message=message
        )

    removed, _ = maintenance_service.remove_old_data(db)
    db.commit()

    assert removed["old errors"] == 1
    assert [row.message for row in stored()] == ["Recent"]
