-- Free text the user adds to a workout (e.g. "Trained with friends at summer camp"). Empty notes are stored as NULL.
-- The limit matches the API (app.schemas.workouts.MAX_NOTES_LENGTH).
ALTER TABLE workout
    ADD COLUMN notes TEXT,
    ADD CONSTRAINT workout_notes_length_check CHECK (char_length(notes) BETWEEN 1 AND 1000);
