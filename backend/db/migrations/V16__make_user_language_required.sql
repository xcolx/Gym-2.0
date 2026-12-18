-- The language of the texts the server sends a user (push notifications, emails) as an ISO 639-1 code. English for every
-- user without one, and for new users until the apps send the language of the device. A code the server has no texts
-- for falls back to English (app.i18n), so the apps can send any language.
UPDATE "user" SET language = 'en' WHERE language IS NULL OR language !~ '^[a-z]{2}$';

ALTER TABLE "user"
    ALTER COLUMN language SET DEFAULT 'en',
    ALTER COLUMN language SET NOT NULL,
    ADD CONSTRAINT user_language_check CHECK (language ~ '^[a-z]{2}$');
