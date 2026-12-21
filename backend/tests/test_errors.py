import ast
import inspect
from pathlib import Path

from conftest import TEST_EMAIL_DOMAIN, signup

from app.core import errors
from app.core.errors import ErrorReason
from app.db.queries.sync import DELTA_MAX_AGE

APP = Path(__file__).parent.parent / "app"
ERROR_CLASSES = {
    name for name, value in inspect.getmembers(errors, inspect.isclass) if issubclass(value, errors.AppException)
}


def _raised_error_name(node: ast.Raise) -> str | None:
    if not isinstance(node.exc, ast.Call):
        return None
    function = node.exc.func
    name = function.attr if isinstance(function, ast.Attribute) else getattr(function, "id", None)
    return name if name in ERROR_CLASSES else None


def test_every_raised_error_has_a_reason():
    missing = []
    for path in APP.rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.Raise) and (name := _raised_error_name(node)):
                assert isinstance(node.exc, ast.Call)
                if len(node.exc.args) < 2 and not any(keyword.arg == "reason" for keyword in node.exc.keywords):
                    missing.append(f"{path.relative_to(APP)}:{node.lineno} {name}")

    assert missing == []


def test_reasons_are_unique_snake_case():
    values = [reason.value for reason in ErrorReason]

    assert len(values) == len(set(values))
    assert all(value.isascii() and value == value.lower() and " " not in value for value in values)


def test_errors_send_their_reason_and_params(make_user):
    response = make_user().client.get("/v1/workouts/delta", params={"last_sync_time": "2000-01-01T00:00:00Z"})

    assert response.status_code == 400
    assert response.json() == {
        "error": "SyncTimeExpiredError",
        "detail": response.json()["detail"],
        "reason": "sync_time_expired",
        "params": {"days": DELTA_MAX_AGE.days},
    }


def test_errors_without_params_leave_them_out(make_user):
    response = make_user().client.get("/v1/users/999999")

    assert response.status_code == 404
    assert response.json()["reason"] == "user_not_found"
    assert "params" not in response.json()


def test_missing_and_expired_sessions_have_reasons(client):
    missing = client.get("/v1/users/me")
    client.cookies.set("session_token", "invalid")
    expired = client.get("/v1/users/me")

    assert (missing.status_code, missing.json()["reason"]) == (401, "not_authenticated")
    assert (expired.status_code, expired.json()["reason"]) == (401, "session_expired")
    # The apps of before read the message from detail
    assert isinstance(expired.json()["detail"], str)


def test_validation_errors_keep_the_detail_and_add_the_reason_of_the_first(client):
    response = signup(client, "alice", f"alice@{TEST_EMAIL_DOMAIN}", password="alllowercase")

    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "RequestValidationError"
    assert body["reason"] == "password_characters"
    assert body["params"] == {"count": 2}
    assert body["detail"][0]["msg"].startswith("Password must contain at least two of the following")


def test_validators_send_their_reason(make_user):
    response = make_user().client.patch("/v1/users/me", json={"bodyweight": 0})

    assert response.status_code == 422
    assert response.json()["reason"] == "bodyweight_out_of_range"


def test_texts_too_long_send_the_limit(make_user):
    response = make_user().client.post(
        "/v1/plate-sets", json={"name": "x" * 26, "deadweight": 10, "plates": [{"color": "#FFFFFF", "weight": 5}]}
    )

    assert response.status_code == 422
    assert response.json()["reason"] == "text_too_long"
    assert response.json()["params"] == {"max": 25}


def test_other_validation_errors_are_invalid_requests(make_user):
    response = make_user().client.patch("/v1/users/me", json={"weight_unit": 2})

    assert response.status_code == 422
    assert response.json()["reason"] == "invalid_request"


def test_rate_limits_have_a_reason(client, rate_limits):
    for _ in range(3):
        response = client.post("/v1/auth/forgot-password", json={"email": f"nobody@{TEST_EMAIL_DOMAIN}"})

    assert response.status_code == 429
    assert response.json()["reason"] == "too_many_requests"
    # The apps of before read the message from error
    assert response.json()["error"].startswith("Rate limit exceeded")

