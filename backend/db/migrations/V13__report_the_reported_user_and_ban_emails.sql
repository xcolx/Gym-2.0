-- Every report identifies the user it reports by id (app/services/report_service.py): the copied username is only what
-- the content showed at the time of the report, which its user can change afterwards and someone else can take.
-- reporter_id is the user who sent the report, NULL only for the automatic reports (NudeNet, the word filter).
-- reported_user_id is the reported user: the user of a report of a user, the sender of a reported message, the uploader
-- or sender of an automatic report. NULL only for the reports of group chats by users, whose name and image can be set
-- by different members, and once the reported user is removed for good (the copies stay, like for chats and messages).
-- A report of a message or chat also references it, so a report references at most one chat or message.
-- uploader_id, which only the automatic reports had, becomes their reported_user_id.
DO $$
DECLARE
    constraint_name text;
BEGIN
    FOR constraint_name IN SELECT conname FROM pg_constraint WHERE conrelid = 'report'::regclass AND contype = 'c' LOOP
        EXECUTE format('ALTER TABLE report DROP CONSTRAINT %I', constraint_name);
    END LOOP;
END $$;

UPDATE report SET reported_user_id = uploader_id WHERE reporter_id IS NULL;
UPDATE report SET reported_user_id = message.sender_id
FROM message
WHERE report.reporter_id IS NOT NULL AND report.reported_message_id = message.id;

ALTER TABLE report DROP COLUMN uploader_id;
ALTER TABLE report ADD CONSTRAINT report_one_chat_or_message CHECK (num_nonnulls(reported_chat_id, reported_message_id) <= 1);

-- Emails that can't be used for an account (app/services/auth_service.py): a signup with one is refused, and so are
-- an email change to one and the login of an account with one, which also keeps a deleted account from being
-- reenabled. Added in the admin, also by its "Ban email" action of users, which only bans verified emails. Stored
-- lowercase and trimmed like the emails of the accounts (app/schemas/fields.py, NormalizedEmail).
CREATE TABLE banned_email (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
