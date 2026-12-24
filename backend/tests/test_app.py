import logging

import pytest
from sqlalchemy import text
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.exc import TimeoutError as PoolTimeoutError

from app.core import deps
from app.core.config import settings
from app.core.errors import DatabaseError, DatabaseTimeoutError
from app.db.session import get_db


def test_api_responses_have_security_headers(client):
    response = client.get("/v1/users/me")

    assert response.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"
    assert response.headers["x-frame-options"] == "DENY"


def test_errors_have_name_detail_and_reason(make_user):
    response = make_user().client.get("/v1/workouts/delta", params={"last_sync_time": "2000-01-01T00:00:00Z"})

    assert response.status_code == 400
    assert set(response.json()) == {"error", "detail", "reason", "params"}


def test_retired_api_version_answers_410(client, monkeypatch):
    monkeypatch.setattr(settings, "RETIRED_API_VERSIONS", ["v1"])

    response = client.get("/v1/health")

    assert response.status_code == 410
    assert response.json()["error"] == "ApiVersionRetiredError"
    # Unversioned paths keep working
    assert client.get("/health").status_code == 200


def test_deprecated_api_version_sends_header(client, monkeypatch):
    monkeypatch.setattr(settings, "DEPRECATED_API_VERSIONS", ["v1"])

    response = client.get("/v1/health")

    assert response.status_code == 200
    assert response.headers["deprecation"] == "true"
    assert "deprecation" not in client.get("/health").headers


def test_cors_allows_the_web_app_with_credentials(client):
    response = client.options("/v1/users/me", headers={
        "origin": "http://localhost:3000", "access-control-request-method": "GET"
    })
    foreign = client.options("/v1/users/me", headers={
        "origin": "https://evil.example", "access-control-request-method": "GET"
    })

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert response.headers["access-control-allow-credentials"] == "true"
    assert "access-control-allow-origin" not in foreign.headers


def test_admin_is_only_served_on_its_host(client):
    assert client.get("/", headers={"host": "admin.localhost"}).status_code in (200, 302, 307)
    assert client.get("/", headers={"host": "testserver"}).status_code == 404


@pytest.mark.parametrize("method, path", [
    ("get", "/v1/users/me"),
    ("get", "/v1/users/me/friends"),
    ("get", "/v1/chats"),
    ("get", "/v1/workouts"),
    ("get", "/v1/workout-schemes"),
    ("get", "/v1/ai/conversations"),
    ("post", "/v1/reports"),
    ("delete", "/v1/users/me/profile-image"),
    ("delete", "/v1/chats/1/image"),
])
def test_endpoints_require_a_session(client, method, path):
    assert getattr(client, method)(path).status_code == 401


@pytest.mark.parametrize("error", [
    PoolTimeoutError("QueuePool limit reached"),
    OperationalError("SELECT 1", {}, Exception("could not connect to server")),
])
def test_unavailable_database_is_answered_with_503(make_user, monkeypatch, error):
    user = make_user("alice")

    def unavailable(db, raw_token):
        raise error

    monkeypatch.setattr(deps, "check_session_token", unavailable)

    response = user.client.get("/v1/users/me")

    assert response.status_code == 503
    assert response.json()["error"] == "DatabaseTimeoutError"


def test_other_database_errors_stay_500():
    sessions = get_db()
    next(sessions)

    with pytest.raises(DatabaseError) as raised:
        sessions.throw(ProgrammingError("SELEC 1", {}, Exception("syntax error")))

    assert not isinstance(raised.value, DatabaseTimeoutError)


@pytest.fixture
def failing_request(make_user, monkeypatch, caplog):
    """Requests a workout of the user while the database fails, returns the status and the log entry of the app."""
    user = make_user("alice")

    def request(fail) -> tuple[int, str]:
        monkeypatch.setattr(deps, "check_session_token", lambda db, raw_token: fail(db))
        caplog.clear()
        with caplog.at_level(logging.ERROR, logger="app.main"):
            response = user.client.delete("/v1/workouts/4711")
        [record] = [record for record in caplog.records if record.name == "app.main"]
        return response.status_code, record.getMessage()

    return request


def test_database_errors_are_logged_without_values(failing_request):
    status, message = failing_request(lambda db: db.execute(
        text("INSERT INTO banned_email (email) VALUES (:email), (:email)"), {"email": "secret@example.com"}
    ))

    assert status == 500
    assert message.startswith("Database error in DELETE /v1/workouts/{workout_id}: IntegrityError (UniqueViolation) sqlstate=23505")
    assert "table=banned_email" in message and "message=duplicate key value violates unique constraint" in message
    # Where it happened, with the lines of the app only
    assert "app/core/deps.py" in message and "site-packages" not in message
    # Neither the parameters, the SQL nor the id in the path
    assert "secret" not in message and "INSERT" not in message and "4711" not in message


def test_database_errors_that_quote_the_value_are_logged_without_message(failing_request):
    status, message = failing_request(lambda db: db.execute(text("SELECT CAST(:value AS integer)"), {"value": "secret"}))

    assert status == 500
    assert "DataError (InvalidTextRepresentation) sqlstate=22P02" in message
    assert "secret" not in message


def test_an_unavailable_database_is_logged(failing_request):
    def refuse(db):
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    def time_out(db):
        raise PoolTimeoutError("QueuePool limit reached")

    status, message = failing_request(refuse)
    assert status == 503 and "OperationalError (Exception) message=connection refused" in message

    status, message = failing_request(time_out)
    assert status == 503 and "/v1/workouts/{workout_id}: TimeoutError" in message
