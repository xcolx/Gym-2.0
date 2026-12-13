-- The 6-digit code of the verification email of a signup, which the apps take instead of opening the link. Only a keyed
-- hash of it is stored (app.core.security.hash_email_verify_code), it expires with the link (email_verify_expire). The
-- wrong codes entered since it was issued are counted: after app.services.auth_service.MAX_EMAIL_VERIFY_CODE_ATTEMPTS the
-- code stops working, so it can't be guessed. Email changes are confirmed with the link only and have no code.
ALTER TABLE "user"
    ADD COLUMN email_verify_code VARCHAR(64),
    ADD COLUMN email_verify_code_attempts SMALLINT NOT NULL DEFAULT 0;
