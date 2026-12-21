-- The names of the reference data (equipment, muscle groups, muscles) and of the verified exercises in other languages
-- than English. The rows of equipment, musclegroup, muscle and exercise stay the English source: a language without a
-- row (or a missing field) shows the English text, so 'en' has no rows. language is an ISO 639-1 code like
-- user.language (app.i18n). The lengths match the English columns, so the apps can show a translation wherever they
-- show the English name.

CREATE TABLE equipment_translations (
    equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
    language VARCHAR(2) NOT NULL,
    name VARCHAR(20) NOT NULL,
    PRIMARY KEY (equipment_id, language),
    -- Like equipment.name, the apps tell the equipment apart by its name
    CONSTRAINT equipment_translations_name_key UNIQUE (language, name),
    CONSTRAINT equipment_translations_language_check CHECK (language ~ '^[a-z]{2}$' AND language <> 'en'),
    CONSTRAINT equipment_translations_name_check CHECK (btrim(name) <> '')
);

CREATE TABLE muscle_group_translations (
    muscle_group_id INTEGER NOT NULL REFERENCES musclegroup(id) ON DELETE CASCADE,
    language VARCHAR(2) NOT NULL,
    name VARCHAR(20) NOT NULL,
    PRIMARY KEY (muscle_group_id, language),
    CONSTRAINT muscle_group_translations_name_key UNIQUE (language, name),
    CONSTRAINT muscle_group_translations_language_check CHECK (language ~ '^[a-z]{2}$' AND language <> 'en'),
    CONSTRAINT muscle_group_translations_name_check CHECK (btrim(name) <> '')
);

CREATE TABLE muscle_translations (
    muscle_id INTEGER NOT NULL REFERENCES muscle(id) ON DELETE CASCADE,
    language VARCHAR(2) NOT NULL,
    name VARCHAR(25) NOT NULL,
    PRIMARY KEY (muscle_id, language),
    CONSTRAINT muscle_translations_name_key UNIQUE (language, name),
    CONSTRAINT muscle_translations_language_check CHECK (language ~ '^[a-z]{2}$' AND language <> 'en'),
    CONSTRAINT muscle_translations_name_check CHECK (btrim(name) <> '')
);

-- Meant for the verified exercises, which every user sees: a user's own exercise is in the words of its user. The
-- description and the aliases (other names the search finds, e.g. "Bankdrücken") are optional: without a description
-- the English one is shown, the English aliases are always searched too. updated_at tells whether the exercise changed
-- after it was translated (exercise.updated_at later than it), so the translation may be outdated.
CREATE TABLE exercise_translations (
    exercise_id INTEGER NOT NULL REFERENCES exercise(id) ON DELETE CASCADE,
    language VARCHAR(2) NOT NULL,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    aliases VARCHAR(50)[] NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (exercise_id, language),
    CONSTRAINT exercise_translations_language_check CHECK (language ~ '^[a-z]{2}$' AND language <> 'en'),
    CONSTRAINT exercise_translations_name_check CHECK (btrim(name) <> ''),
    -- The limit of the API for the English description (app.schemas.exercises)
    CONSTRAINT exercise_translations_description_check CHECK (char_length(description) <= 1000),
    CONSTRAINT exercise_translations_aliases_no_null_check CHECK (array_position(aliases, NULL) IS NULL)
);

-- The apps load every translation of a language at once
CREATE INDEX exercise_translations_language_idx ON exercise_translations (language);
