-- A note of a user on an exercise, e.g. the settings of the machine or "more weight next time". It is shown in the info
-- view of the exercise in the apps and can be changed there at any time. Only the user sees it. Empty notes have no
-- row. The limit matches the API (app.schemas.exercises.MAX_EXERCISE_NOTE_LENGTH).
CREATE TABLE exercise_note (
    exercise_id INTEGER NOT NULL REFERENCES exercise(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    note TEXT NOT NULL CONSTRAINT exercise_note_length_check CHECK (char_length(note) BETWEEN 1 AND 256),
    PRIMARY KEY (exercise_id, user_id)
);

-- The notes of a user are loaded with every sync, the primary key starts with the exercise
CREATE INDEX exercise_note_user_id_idx ON exercise_note (user_id);
