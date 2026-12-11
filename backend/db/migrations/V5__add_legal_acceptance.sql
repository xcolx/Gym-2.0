-- When the user last accepted the terms of use and the privacy policy. The apps ask again once a document was updated
-- after that (app/core/legal.py). NULL means no acceptance is recorded: accounts from before this migration, and signups
-- from app versions that don't send it. Those users are asked the next time they open an app that knows it.
ALTER TABLE "user"
    ADD COLUMN accepted_tos TIMESTAMPTZ,
    ADD COLUMN accepted_privacy TIMESTAMPTZ;
