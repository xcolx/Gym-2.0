-- Whether the user finished or skipped the welcome tutorial of the apps. They show it once per account, after the first
-- login. The users who already know the apps don't get it: the column is added with TRUE for the existing ones, and only
-- then new users start with FALSE.
ALTER TABLE "user"
    ADD COLUMN tutorial_seen BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE "user"
    ALTER COLUMN tutorial_seen SET DEFAULT FALSE;
