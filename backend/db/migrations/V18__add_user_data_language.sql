-- The language of the data the server delivers a user, the exercise catalog (equipment, muscle groups, muscles and the
-- verified exercises, see V17__add_reference_data_translations.sql), as an ISO 639-1 code. Separate from language, the
-- language of the apps and so of the push notifications and emails: a user can use the apps in German and keep the
-- exercises in English, the names they know from the gym. A code without translations gets the English data.
ALTER TABLE "user"
    ADD COLUMN data_language VARCHAR(2) NOT NULL DEFAULT 'en',
    ADD CONSTRAINT user_data_language_check CHECK (data_language ~ '^[a-z]{2}$');
