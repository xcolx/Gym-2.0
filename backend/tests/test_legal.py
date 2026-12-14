from datetime import UTC, datetime, timedelta

import pytest
from conftest import DEFAULT_PASSWORD, TEST_EMAIL_DOMAIN, read_takeout, run_sql

from app.core import legal


def stored_acceptance(user_id: int) -> tuple[datetime | None, datetime | None]:
    return tuple(run_sql('SELECT accepted_tos, accepted_privacy FROM "user" WHERE id = :id', id=user_id)[0])


def is_now(value: datetime | None) -> bool:
    return value is not None and abs(datetime.now(UTC) - value) < timedelta(minutes=1)


def signup(client, outbox, **acceptance) -> int:
    email = f"alice@{TEST_EMAIL_DOMAIN}"
    response = client.post("/v1/auth/signup/email", json={
        "client": "web", "email": email, "password": DEFAULT_PASSWORD, "username": "alice", **acceptance
    })
    assert response.status_code == 201, response.text
    return outbox.last("verification", email).user_id


def test_the_documents_in_effect_are_public(client):
    response = client.get("/v1/legal")

    assert response.status_code == 200
    assert response.json() == {
        "tos_updated_at": legal.in_effect(legal.TOS_UPDATED_AT).isoformat(),
        "privacy_updated_at": legal.in_effect(legal.PRIVACY_UPDATED_AT).isoformat(),
    }


@pytest.mark.parametrize("updated_at", [legal.TOS_UPDATED_AT, legal.PRIVACY_UPDATED_AT])
def test_the_documents_are_updated_on_the_hour(updated_at):
    assert updated_at.tzinfo == UTC
    assert updated_at == updated_at.replace(minute=0, second=0, microsecond=0)


def test_an_update_takes_effect_on_its_hour():
    updated_at = datetime(2026, 12, 14, 11, tzinfo=UTC)

    assert legal.in_effect(updated_at, now=updated_at - timedelta(microseconds=1)) == legal.NOT_IN_EFFECT
    assert legal.in_effect(updated_at, now=updated_at) == updated_at
    assert legal.in_effect(updated_at, now=updated_at + timedelta(days=30)) == updated_at


def test_signup_stores_the_acceptance(client, outbox):
    user_id = signup(client, outbox, accepted_tos=True, accepted_privacy=True)

    tos, privacy = stored_acceptance(user_id)
    assert is_now(tos) and is_now(privacy)


@pytest.mark.parametrize("acceptance", [{}, {"accepted_tos": False, "accepted_privacy": False}])
def test_signup_without_the_acceptance_stores_none(client, outbox, acceptance):
    # iOS up to 4.1.0 doesn't send it
    assert stored_acceptance(signup(client, outbox, **acceptance)) == (None, None)


def test_accepting_the_documents_updates_the_profile(make_user):
    alice, bob = make_user("alice"), make_user("bob")
    before = alice.client.get("/v1/users/me").json()
    assert before["accepted_tos"] is None and before["accepted_privacy"] is None

    response = alice.client.put("/v1/users/me/legal-acceptance", json={"accepted_tos": True, "accepted_privacy": True})

    assert response.status_code == 200
    profile = response.json()
    assert datetime.fromisoformat(profile["accepted_tos"]) >= legal.in_effect(legal.TOS_UPDATED_AT)
    assert datetime.fromisoformat(profile["accepted_privacy"]) >= legal.in_effect(legal.PRIVACY_UPDATED_AT)
    assert alice.client.get("/v1/users/me").json() == profile
    tos, privacy = stored_acceptance(alice.id)
    assert is_now(tos) and is_now(privacy)
    assert stored_acceptance(bob.id) == (None, None)
    # Nobody else sees it
    assert bob.client.get(f"/v1/users/{alice.id}").json()["accepted_tos"] is None


def test_accepting_one_document_keeps_the_other(make_user):
    user = make_user()
    earlier = datetime(2026, 11, 1, 12, tzinfo=UTC)
    run_sql('UPDATE "user" SET accepted_tos = :at, accepted_privacy = :at WHERE id = :id', at=earlier, id=user.id)

    response = user.client.put("/v1/users/me/legal-acceptance", json={"accepted_privacy": True})

    assert response.status_code == 200
    tos, privacy = stored_acceptance(user.id)
    assert tos == earlier
    assert is_now(privacy)


def test_accepting_nothing_is_rejected(make_user):
    user = make_user()

    response = user.client.put("/v1/users/me/legal-acceptance", json={"accepted_tos": False})

    assert response.status_code == 400
    assert stored_acceptance(user.id) == (None, None)


def test_accepting_needs_a_session(client):
    assert client.put("/v1/users/me/legal-acceptance", json={"accepted_tos": True}).status_code == 401


def test_takeout_contains_the_acceptance(make_user):
    user = make_user()
    user.client.put("/v1/users/me/legal-acceptance", json={"accepted_tos": True})

    account = read_takeout(user.client.get("/v1/users/me/takeout"))[0]["account"]

    assert is_now(datetime.fromisoformat(account["terms_of_use_accepted_at"]))
    assert account["privacy_policy_accepted_at"] is None
