import hashlib
from datetime import timedelta

from conftest import DEFAULT_PASSWORD, TEST_EMAIL_DOMAIN, login, new_client, run_sql, signup
from fastapi.testclient import TestClient

from app.main import app


def email_of(username: str) -> str:
    return f"{username}@{TEST_EMAIL_DOMAIN}"


def verify(client, mail, platform="web"):
    return client.post("/v1/auth/verify-email", json={"client": platform, "user_id": mail.user_id, "token": mail.token})


def test_signup_creates_unverified_user_and_sends_verification(client, outbox):
    response = signup(client, "alice", email_of("alice"), platform="mobile")

    assert response.status_code == 201
    assert response.json()["success"] is True
    mail = outbox.last("verification")
    assert mail.email == email_of("alice")
    assert mail.reason == "signup"

    rows = run_sql('SELECT active, uses_ios, uses_web, pw_hash FROM "user" WHERE id = :id', id=mail.user_id)
    active, uses_ios, uses_web, pw_hash = rows[0]
    assert active is False
    assert (uses_ios, uses_web) == (True, False)
    assert pw_hash.startswith("$2b$") and DEFAULT_PASSWORD not in pw_hash


def test_signup_normalizes_email(client, outbox):
    response = signup(client, "alice", f"  ALICE@{TEST_EMAIL_DOMAIN.upper()} ")

    assert response.status_code == 201
    assert outbox.last("verification").email == email_of("alice")


def delete_account(user):
    assert user.client.request("DELETE", "/v1/users/me", json={"password": user.password}).status_code == 204


def delete_in_admin(user_id):
    from app.admin.views import UserAdmin
    from app.db.models import User
    from app.db.session import SessionLocal

    with SessionLocal() as session:
        UserAdmin().soft_delete(session, session.get_one(User, user_id))
        session.commit()


def test_signup_with_registered_email_gives_same_response_and_tells_the_account(make_user, client, outbox):
    alice = make_user("alice")
    first = signup(client, "bob", email_of("bob"))
    outbox.mails.clear()

    second = signup(client, "alice2", alice.email, password="Other-Passw0rd")

    assert second.status_code == first.status_code == 201
    assert second.json() == first.json()
    [mail] = outbox.mails
    assert (mail.kind, mail.reason, mail.email, mail.user_id) == ("account_notice", "signup_registered", alice.email, alice.id)
    assert run_sql('SELECT count(*) FROM "user"')[0][0] == 2
    # The account is untouched and the email carries a working password reset link
    assert login(new_client(), alice.email).status_code == 200
    assert _reset(new_client(), mail.token, "New-Passw0rd").status_code == 200


def test_signup_with_unverified_email_replaces_the_unverified_account(client, outbox):
    signup(client, "alice", email_of("alice"))
    old_mail = outbox.last("verification")

    # The same username is free again, since its account is replaced
    response = signup(client, "alice", email_of("alice"), password="Other-Passw0rd")

    assert response.status_code == 201
    new_mail = outbox.last("verification")
    assert len(outbox.mails) == 2 and new_mail.user_id != old_mail.user_id
    assert [row[0] for row in run_sql('SELECT id FROM "user"')] == [new_mail.user_id]
    assert verify(client, old_mail).status_code == 401
    assert verify(client, new_mail).status_code == 200
    assert login(client, email_of("alice")).status_code == 401
    assert login(client, email_of("alice"), "Other-Passw0rd").status_code == 200


def test_signup_replacing_an_unverified_account_still_rejects_a_taken_username(make_user, client, outbox):
    make_user("bob")
    signup(client, "alice", email_of("alice"))
    old_mail = outbox.last("verification")

    assert signup(client, "bob", email_of("alice")).status_code == 400
    assert verify(client, old_mail).status_code == 200


def test_signup_does_not_replace_an_unverified_account_that_logged_in_before(make_user, client, outbox):
    alice = make_user("alice")
    run_sql('UPDATE "user" SET active = false WHERE id = :id', id=alice.id)
    outbox.mails.clear()

    assert signup(client, "alice2", alice.email).status_code == 201

    assert outbox.last().reason == "signup_registered"
    assert [row[0] for row in run_sql('SELECT id FROM "user"')] == [alice.id]


def test_signup_with_email_of_deleted_account_tells_how_to_reenable_it(make_user, client, outbox):
    alice = make_user("alice")
    delete_account(alice)
    outbox.mails.clear()

    assert signup(client, "alice2", alice.email).status_code == 201

    [mail] = outbox.mails
    assert (mail.kind, mail.reason, mail.email, mail.token) == ("account_notice", "signup_deleted", alice.email, None)
    assert mail.removal_date
    assert run_sql('SELECT count(*) FROM "user"')[0][0] == 1


def test_login_reenables_a_deleted_account(make_user, outbox):
    alice = make_user("alice")
    profile = alice.client.get("/v1/users/me").json()
    delete_account(alice)
    outbox.mails.clear()

    assert login(alice.client, alice.email, "Wrong-Passw0rd").status_code == 401
    assert run_sql('SELECT deleted_at IS NOT NULL FROM "user" WHERE id = :id', id=alice.id)[0][0] is True

    response = login(alice.client, alice.email)

    assert response.status_code == 200
    assert "reenabled" in response.json()["message"]
    assert alice.client.get("/v1/users/me").json()["id"] == profile["id"]
    assert run_sql('SELECT deleted_at FROM "user" WHERE id = :id', id=alice.id)[0][0] is None
    [mail] = outbox.mails
    assert (mail.kind, mail.reason, mail.email) == ("account_notice", "reenabled", alice.email)
    # Only the login that reenabled the account sends the email
    assert login(new_client(), alice.email).status_code == 200
    assert len(outbox.mails) == 1


def test_account_deleted_in_the_admin_is_reenabled_like_a_self_deleted_one(make_user, client, outbox):
    alice = make_user("alice")
    delete_in_admin(alice.id)
    outbox.mails.clear()

    assert signup(client, "alice2", alice.email).status_code == 201
    assert outbox.last().reason == "signup_deleted"

    assert login(new_client(), alice.email).status_code == 200
    assert outbox.last().reason == "reenabled"
    assert run_sql('SELECT deleted_at FROM "user" WHERE id = :id', id=alice.id)[0][0] is None

def test_signup_with_taken_username_is_rejected(client):
    signup(client, "alice", email_of("alice"))

    response = signup(client, "alice", email_of("other"))

    assert response.status_code == 400
    assert response.json()["error"] == "UserAlreadyExistsError"


def test_usernames_are_case_sensitive(client):
    signup(client, "alice", email_of("alice"))

    assert signup(client, "Alice", email_of("alice-upper")).status_code == 201


def test_signup_rejects_objectionable_username(client):
    response = signup(client, "fuckface", email_of("rude"))

    assert response.status_code == 400
    assert response.json()["error"] == "ObjectionableContentError"


def test_signup_validates_password_policy(client):
    for password in ["short1A", "alllowercase", "x" * 51, "12345678"]:
        response = signup(client, "alice", email_of("alice"), password=password)
        assert response.status_code == 422, password


def test_signup_validates_username_format(client):
    for username in ["ab", "a" * 21, "has space", "umlaut_ä"]:
        response = signup(client, username, email_of("alice"))
        assert response.status_code == 422, username


def test_login_requires_verified_email(client, outbox):
    signup(client, "alice", email_of("alice"))

    response = login(client, email_of("alice"))

    assert response.status_code == 403
    assert response.json()["error"] == "EmailVerificationError"
    assert "session_token" not in response.cookies


def test_verify_email_activates_account(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    response = verify(client, mail)

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert run_sql('SELECT active, email_verify_token FROM "user" WHERE id = :id', id=mail.user_id)[0] == (True, None)
    assert login(client, email_of("alice")).status_code == 200


def test_verify_email_twice_reports_already_verified(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    verify(client, mail)

    response = verify(client, mail)

    assert response.status_code == 200
    assert "already verified" in response.json()["message"]


def test_verify_email_with_wrong_token_is_rejected(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    response = client.post("/v1/auth/verify-email", json={"client": "web", "user_id": mail.user_id, "token": "wrong"})

    assert response.status_code == 401
    assert run_sql('SELECT active FROM "user" WHERE id = :id', id=mail.user_id)[0][0] is False


def test_verify_email_of_unknown_user_is_rejected(client):
    response = client.post("/v1/auth/verify-email", json={"client": "web", "user_id": 999, "token": "x"})

    assert response.status_code == 401


def test_old_verify_email_link_redirects_to_the_web_app_without_verifying(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    response = client.get(
        "/v1/auth/verify-email", params={"user_id": mail.user_id, "token": mail.token}, follow_redirects=False
    )

    assert response.status_code == 302
    assert response.headers["location"] == f"http://localhost:3000/verify-email?user_id={mail.user_id}&token={mail.token}"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert login(client, email_of("alice")).status_code == 403


def test_verify_email_logs_the_new_account_in(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    response = verify(client, mail, platform="mobile")

    assert response.status_code == 200
    assert response.json()["logged_in"] is True
    assert client.get("/v1/users/me").json()["id"] == mail.user_id
    rows = run_sql('SELECT agent FROM session WHERE user_id = :id', id=mail.user_id)
    assert rows == [("mobile",)]
    assert run_sql('SELECT uses_ios, last_login IS NOT NULL FROM "user" WHERE id = :id', id=mail.user_id)[0] == (True, True)


def test_verify_email_keeps_the_session_of_another_account(make_user, outbox):
    bob = make_user("bob")
    signup(new_client(), "alice", email_of("alice"))
    mail = outbox.last("verification", email_of("alice"))

    response = verify(bob.client, mail)

    assert response.status_code == 200
    assert response.json()["logged_in"] is False
    assert "can now log in" in response.json()["message"]
    assert bob.client.get("/v1/users/me").json()["id"] == bob.id
    assert run_sql("SELECT count(*) FROM session WHERE user_id = :id", id=mail.user_id)[0][0] == 0


def test_verify_email_link_logs_in_only_once(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    assert verify(client, mail).json()["logged_in"] is True

    again = verify(new_client(), mail)

    assert again.status_code == 200
    assert again.json()["logged_in"] is False
    assert "already verified" in again.json()["message"]


def test_expired_verification_link_sends_new_one(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    run_sql('UPDATE "user" SET email_verify_expire = now() - interval \'1 minute\' WHERE id = :id', id=mail.user_id)

    response = verify(client, mail)

    assert response.status_code == 403
    assert "new one has been sent" in response.json()["detail"]
    assert len(outbox.mails) == 2
    new_mail = outbox.last("verification")
    # The new expiry was committed although the request failed, so the new link works
    assert verify(client, new_mail).status_code == 200


def test_expired_verification_link_reports_failed_resend(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    run_sql('UPDATE "user" SET email_verify_expire = now() - interval \'1 minute\' WHERE id = :id', id=mail.user_id)
    outbox.accept = False

    response = verify(client, mail)

    assert response.status_code == 403
    assert "request a new verification email" in response.json()["detail"]


def test_resend_verification_keeps_the_same_link(client, outbox):
    signup(client, "alice", email_of("alice"))
    first = outbox.last("verification")

    response = client.post("/v1/auth/verify-email/resend", json={"email": email_of("alice")})

    assert response.status_code == 200
    assert outbox.last("verification").token == first.token


def test_resend_verification_for_unknown_or_verified_account_sends_nothing(client, make_user, outbox):
    user = make_user()
    sent = len(outbox.mails)

    unknown = client.post("/v1/auth/verify-email/resend", json={"email": email_of("nobody")})
    verified = client.post("/v1/auth/verify-email/resend", json={"email": user.email})

    assert unknown.status_code == verified.status_code == 200
    assert unknown.json() == verified.json()
    assert len(outbox.mails) == sent


def verify_code(client, email, code, platform="web"):
    return client.post("/v1/auth/verify-email/code", json={"client": platform, "email": email, "code": code})


def wrong_code(code: str) -> str:
    return f"{(int(code) + 1) % 1_000_000:06d}"


def test_signup_email_carries_a_code_stored_only_as_keyed_hash(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    assert mail.code is not None and len(mail.code) == 6 and mail.code.isdigit()
    stored = run_sql('SELECT email_verify_code FROM "user" WHERE id = :id', id=mail.user_id)[0][0]
    assert stored and mail.code not in stored
    # Not a plain hash, which could be reversed by hashing all 6-digit codes
    assert stored != hashlib.sha256(mail.code.encode()).hexdigest()


def test_verify_email_code_activates_and_logs_in_the_new_account(client, outbox):
    signup(client, "alice", email_of("alice"), platform="mobile")
    mail = outbox.last("verification")

    response = verify_code(client, " Alice@" + TEST_EMAIL_DOMAIN.upper(), mail.code, platform="mobile")

    assert response.status_code == 200, response.text
    assert response.json()["logged_in"] is True
    assert client.get("/v1/users/me").json()["id"] == mail.user_id
    row = run_sql(
        'SELECT active, email_verify_token, email_verify_code, email_verify_expire FROM "user" WHERE id = :id',
        id=mail.user_id
    )[0]
    assert row == (True, None, None, None)
    # The link of the same email has nothing left to verify
    assert "already verified" in verify(new_client(), mail).json()["message"]


def test_verify_email_link_invalidates_the_code(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    verify(new_client(), mail)

    response = verify_code(client, email_of("alice"), mail.code)

    assert response.status_code == 401


def test_verify_email_code_wrong_code_is_rejected_and_counted(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    response = verify_code(client, email_of("alice"), wrong_code(mail.code))

    assert response.status_code == 401
    assert "invalid" in response.json()["detail"]
    row = run_sql('SELECT active, email_verify_code_attempts FROM "user" WHERE id = :id', id=mail.user_id)[0]
    assert row == (False, 1)
    assert verify_code(client, email_of("alice"), mail.code).status_code == 200


def test_verify_email_code_stops_working_after_too_many_wrong_codes(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")

    responses = [verify_code(client, email_of("alice"), wrong_code(mail.code)) for _ in range(5)]

    assert [r.status_code for r in responses] == [401] * 5
    assert "Too many wrong codes" in responses[-1].json()["detail"]
    # Not even the right code works anymore, the link still does
    locked = verify_code(client, email_of("alice"), mail.code)
    assert locked.status_code == 401
    assert "Too many wrong codes" in locked.json()["detail"]
    assert verify(client, mail).status_code == 200


def test_resent_email_brings_a_new_code_with_new_tries(client, outbox):
    signup(client, "alice", email_of("alice"))
    first = outbox.last("verification")
    for _ in range(5):
        verify_code(client, email_of("alice"), wrong_code(first.code))

    client.post("/v1/auth/verify-email/resend", json={"email": email_of("alice")})
    again = outbox.last("verification")

    assert again.token == first.token
    assert run_sql('SELECT email_verify_code_attempts FROM "user" WHERE id = :id', id=first.user_id)[0][0] == 0
    if again.code != first.code:
        assert verify_code(client, email_of("alice"), first.code).status_code == 401
    assert verify_code(client, email_of("alice"), again.code).status_code == 200


def test_verify_email_code_of_unknown_or_verified_email_gives_the_same_error(client, make_user):
    user = make_user()

    unknown = verify_code(client, email_of("nobody"), "123456")
    verified = verify_code(client, user.email, "123456")

    assert unknown.status_code == verified.status_code == 401
    assert unknown.json() == verified.json()


def test_verify_email_code_must_be_six_digits(client, outbox):
    signup(client, "alice", email_of("alice"))

    for code in ("12345", "1234567", "12a456", "123 456"):
        assert verify_code(client, email_of("alice"), code).status_code == 422
    assert run_sql('SELECT email_verify_code_attempts FROM "user" WHERE email = :email', email=email_of("alice"))[0][0] == 0


def test_expired_verification_code_sends_new_email(client, outbox):
    signup(client, "alice", email_of("alice"))
    mail = outbox.last("verification")
    run_sql('UPDATE "user" SET email_verify_expire = now() - interval \'1 minute\' WHERE id = :id', id=mail.user_id)

    response = verify_code(client, email_of("alice"), mail.code)

    assert response.status_code == 403
    assert "code has expired. A new one has been sent" in response.json()["detail"]
    new_mail = outbox.last("verification")
    assert new_mail.code is not None
    assert verify_code(client, email_of("alice"), new_mail.code).status_code == 200


def test_email_change_has_no_code(make_user, outbox):
    user = make_user()
    new_email = email_of("renamed")
    user.client.patch("/v1/users/me/email", json={"email": new_email, "password": DEFAULT_PASSWORD})

    mail = outbox.last("verification", new_email)

    assert (mail.reason, mail.code) == ("email_change", None)
    assert run_sql('SELECT email_verify_code FROM "user" WHERE id = :id', id=user.id)[0][0] is None


def test_login_sets_http_only_session_cookie(make_user):
    user = make_user(log_in=False)

    response = login(user.client, user.email)

    assert response.status_code == 200
    cookie = response.headers["set-cookie"]
    assert cookie.startswith("session_token=")
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert f"Max-Age={730 * 24 * 3600}" in cookie
    # Development runs without HTTPS
    assert "Secure" not in cookie


def test_login_stores_only_the_hash_of_the_session_token(make_user):
    user = make_user()

    rows = run_sql("SELECT session_token_hash, agent, host(ip_address) FROM session WHERE user_id = :id", id=user.id)

    assert len(rows) == 1
    token_hash, agent, ip = rows[0]
    assert token_hash != user.session_token and len(token_hash) == 64
    assert agent == "web"
    assert ip == "127.0.0.1"


def test_login_is_case_insensitive_for_email(make_user):
    user = make_user(log_in=False)

    assert login(user.client, user.email.upper()).status_code == 200


def test_login_with_wrong_password_counts_failed_attempt(make_user):
    user = make_user(log_in=False)

    response = login(user.client, user.email, "Wrong-Passw0rd")

    assert response.status_code == 401
    assert response.json()["error"] == "AuthenticationError"
    assert run_sql('SELECT failed_login_attempts FROM "user" WHERE id = :id', id=user.id)[0][0] == 1


def test_login_with_unknown_email_gives_same_error(client, make_user):
    user = make_user(log_in=False)

    unknown = login(client, email_of("nobody"))
    wrong = login(client, user.email, "Wrong-Passw0rd")

    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()


def test_successful_login_resets_failed_attempts_and_records_platform(make_user):
    user = make_user(log_in=False)
    login(user.client, user.email, "Wrong-Passw0rd")

    assert login(user.client, user.email, platform="mobile").status_code == 200

    failed, last_login, uses_ios = run_sql(
        'SELECT failed_login_attempts, last_login, uses_ios FROM "user" WHERE id = :id', id=user.id
    )[0]
    assert failed == 0
    assert last_login is not None
    assert uses_ios is True


def test_protected_endpoint_without_cookie_is_unauthorized(client):
    response = client.get("/v1/users/me")

    assert response.status_code == 401


def test_invalid_session_cookie_is_rejected_and_cleared(client):
    client.cookies.set("session_token", "not-a-session")

    response = client.get("/v1/users/me")

    assert response.status_code == 401
    assert 'session_token=""' in response.headers["set-cookie"]


def test_logout_deletes_session(make_user):
    user = make_user()
    token = user.session_token

    response = user.client.post("/v1/auth/logout")

    assert response.status_code == 200
    assert 'session_token=""' in response.headers["set-cookie"]
    assert run_sql("SELECT count(*) FROM session WHERE user_id = :id", id=user.id)[0][0] == 0

    stale = new_client()
    stale.cookies.set("session_token", token)
    assert stale.get("/v1/users/me").status_code == 401


def test_logout_without_session_succeeds(client):
    assert client.post("/v1/auth/logout").status_code == 200


def test_each_login_creates_its_own_session(make_user):
    user = make_user()
    other_device = new_client()
    login(other_device, user.email)

    assert run_sql("SELECT count(*) FROM session WHERE user_id = :id", id=user.id)[0][0] == 2
    assert user.client.get("/v1/users/me").status_code == 200
    assert other_device.get("/v1/users/me").status_code == 200


def _set_session_times(user_id: int, created_days_ago: int, active_days_ago: int) -> None:
    run_sql(
        "UPDATE session SET created_at = now() - make_interval(days => :created), "
        "last_active_at = now() - make_interval(days => :active) WHERE user_id = :id",
        created=created_days_ago, active=active_days_ago, id=user_id
    )


def test_session_stays_valid_during_minimum_lifetime(make_user):
    user = make_user()
    _set_session_times(user.id, created_days_ago=20, active_days_ago=20)

    assert user.client.get("/v1/users/me").status_code == 200


def test_session_expires_after_sliding_lifetime_without_use(make_user):
    user = make_user()
    _set_session_times(user.id, created_days_ago=40, active_days_ago=8)

    assert user.client.get("/v1/users/me").status_code == 401


def test_session_used_within_sliding_lifetime_stays_valid_and_is_refreshed(make_user):
    user = make_user()
    _set_session_times(user.id, created_days_ago=40, active_days_ago=6)

    assert user.client.get("/v1/users/me").status_code == 200

    age = run_sql("SELECT now() - last_active_at FROM session WHERE user_id = :id", id=user.id)[0][0]
    assert age < timedelta(minutes=1)


def test_session_expires_after_maximum_lifetime(make_user):
    user = make_user()
    _set_session_times(user.id, created_days_ago=731, active_days_ago=0)

    assert user.client.get("/v1/users/me").status_code == 401


def test_oauth_is_not_implemented(client):
    login_response = client.post("/v1/auth/login/oauth", json={"client": "web", "id_token": "x", "provider": "google"})
    signup_response = client.post(
        "/v1/auth/signup/oauth", json={"client": "web", "id_token": "x", "provider": "apple", "username": "alice"}
    )

    assert login_response.status_code == signup_response.status_code == 501


def test_forgot_password_sends_reset_link(make_user, outbox):
    user = make_user()

    response = user.client.post("/v1/auth/forgot-password", json={"email": user.email})

    assert response.status_code == 200
    mail = outbox.last("password_reset")
    assert mail.email == user.email
    stored = run_sql('SELECT pw_reset_token FROM "user" WHERE id = :id', id=user.id)[0][0]
    assert stored and stored != mail.token


def test_forgot_password_for_deleted_account_resets_password_without_reenabling(make_user, client, outbox):
    alice = make_user("alice")
    delete_account(alice)

    assert client.post("/v1/auth/forgot-password", json={"email": alice.email}).status_code == 200

    mail = outbox.last("password_reset")
    assert mail.email == alice.email and mail.removal_date
    response = _reset(client, mail.token, "New-Passw0rd")
    assert response.status_code == 200
    assert "still deleted" in response.json()["message"]
    assert run_sql('SELECT deleted_at IS NOT NULL FROM "user" WHERE id = :id', id=alice.id)[0][0] is True

    # The old password stopped working, the new one reenables the account
    assert login(new_client(), alice.email).status_code == 401
    assert login(new_client(), alice.email, "New-Passw0rd").status_code == 200
    assert run_sql('SELECT deleted_at FROM "user" WHERE id = :id', id=alice.id)[0][0] is None


def test_forgot_password_for_unknown_email_sends_nothing(client, outbox):
    response = client.post("/v1/auth/forgot-password", json={"email": email_of("nobody")})

    assert response.status_code == 200
    assert outbox.mails == []


def test_old_reset_password_link_redirects_to_the_web_app(client):
    response = client.get("/v1/auth/reset-password", params={"token": "a b"}, follow_redirects=False)

    assert response.status_code == 302
    assert response.headers["location"] == "http://localhost:3000/reset-password?token=a+b"
    assert response.headers["cache-control"] == "no-store"


def _reset(client, token, password):
    return client.post("/v1/auth/reset-password", json={"token": token, "password": password})


def test_reset_password_sets_new_password_and_logs_out_everywhere(make_user, outbox):
    user = make_user()
    user.client.post("/v1/auth/forgot-password", json={"email": user.email})
    token = outbox.last("password_reset").token

    response = _reset(new_client(), token, "New-Passw0rd")

    assert response.status_code == 200
    assert "has been changed" in response.json()["message"]
    assert user.client.get("/v1/users/me").status_code == 401
    assert login(new_client(), user.email, user.password).status_code == 401
    assert login(new_client(), user.email, "New-Passw0rd").status_code == 200
    # The link only works once
    assert _reset(new_client(), token, "Other-Passw0rd").status_code == 401


def test_reset_password_rejects_weak_password(make_user, outbox):
    user = make_user()
    user.client.post("/v1/auth/forgot-password", json={"email": user.email})
    token = outbox.last("password_reset").token

    weak = _reset(user.client, token, "lowercaseonly")

    assert weak.status_code == 422
    # The token is still valid after the rejected attempt
    assert _reset(user.client, token, "New-Passw0rd").status_code == 200


def test_reset_password_with_expired_token_is_rejected(make_user, outbox):
    user = make_user()
    user.client.post("/v1/auth/forgot-password", json={"email": user.email})
    token = outbox.last("password_reset").token
    run_sql('UPDATE "user" SET pw_reset_expire = now() - interval \'1 minute\' WHERE id = :id', id=user.id)

    assert _reset(user.client, token, "New-Passw0rd").status_code == 401


def test_newer_reset_link_replaces_older_one(make_user, outbox):
    user = make_user()
    user.client.post("/v1/auth/forgot-password", json={"email": user.email})
    old_token = outbox.last("password_reset").token
    user.client.post("/v1/auth/forgot-password", json={"email": user.email})
    new_token = outbox.last("password_reset").token

    assert _reset(user.client, old_token, "New-Passw0rd").status_code == 401
    assert _reset(user.client, new_token, "New-Passw0rd").status_code == 200


def test_reset_password_activates_unverified_account(client, outbox):
    signup(client, "alice", email_of("alice"))
    client.post("/v1/auth/forgot-password", json={"email": email_of("alice")})
    token = outbox.last("password_reset").token

    assert _reset(client, token, "New-Passw0rd").status_code == 200
    assert login(client, email_of("alice"), "New-Passw0rd").status_code == 200


def test_rate_limit_rejects_requests_over_the_limit(client, rate_limits):
    # forgot-password allows 2 requests per minute and IP
    statuses = [
        client.post("/v1/auth/forgot-password", json={"email": email_of("nobody")}).status_code
        for _ in range(3)
    ]

    assert statuses == [200, 200, 429]


def test_rate_limits_are_counted_per_endpoint(client, rate_limits):
    for _ in range(2):
        client.post("/v1/auth/forgot-password", json={"email": email_of("nobody")})

    assert client.post("/v1/auth/verify-email/resend", json={"email": email_of("nobody")}).status_code == 200


def test_rate_limits_of_logged_in_endpoints_are_counted_per_user(make_user, rate_limits):
    # Every test client has the same address, like the people on a gym's Wi-Fi
    alice, bob = make_user("alice"), make_user("bob")
    rate_limits.reset()

    # GET /workout-schemes allows 10 requests per minute
    statuses = [alice.client.get("/v1/workout-schemes").status_code for _ in range(11)]

    assert statuses == [200] * 10 + [429]
    assert bob.client.get("/v1/workout-schemes").status_code == 200


def test_rate_limits_of_a_user_are_shared_by_their_devices(make_user, rate_limits):
    alice = make_user("alice")
    rate_limits.reset()
    for _ in range(10):
        assert alice.client.get("/v1/workout-schemes").status_code == 200

    other_device = TestClient(app, base_url="http://testserver", client=("127.0.0.2", 50000))
    other_device.cookies.set("session_token", alice.session_token)

    assert other_device.get("/v1/workout-schemes").status_code == 429


def test_rate_limits_of_auth_endpoints_are_counted_per_ip_also_when_logged_in(make_user, rate_limits):
    alice, bob = make_user("alice"), make_user("bob")
    rate_limits.reset()

    # forgot-password allows 2 requests per minute and IP
    for _ in range(2):
        assert alice.client.post("/v1/auth/forgot-password", json={"email": email_of("nobody")}).status_code == 200

    assert bob.client.post("/v1/auth/forgot-password", json={"email": email_of("nobody")}).status_code == 429


def ban(email: str) -> None:
    run_sql("INSERT INTO banned_email (email, reason) VALUES (:email, 'Spam')", email=email)


def test_signup_with_banned_email_is_refused(client, outbox):
    ban(email_of("alice"))

    response = signup(client, "alice", f" ALICE@{TEST_EMAIL_DOMAIN.upper()}")

    assert response.status_code == 403
    assert response.json()["error"] == "EmailBannedError"
    assert run_sql('SELECT count(*) FROM "user"')[0][0] == 0
    assert outbox.mails == []
    # Other emails still sign up
    assert signup(client, "bob", email_of("bob")).status_code == 201


def test_banned_email_can_not_log_in_or_reenable_its_deleted_account(make_user, outbox):
    alice = make_user("alice")
    delete_account(alice)
    ban(alice.email)

    # A wrong password stays a wrong password, the ban is only told with the right one
    assert login(alice.client, alice.email, "Wrong-Passw0rd").status_code == 401
    response = login(alice.client, alice.email)

    assert response.status_code == 403
    assert response.json()["error"] == "EmailBannedError"
    assert run_sql('SELECT deleted_at IS NOT NULL FROM "user" WHERE id = :id', id=alice.id)[0][0] is True
