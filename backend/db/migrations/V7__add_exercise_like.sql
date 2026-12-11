-- Whether a user likes (true) or dislikes (false) an exercise, the thumbs up and down in its info view of the apps. An
-- exercise without a row is neutral.
CREATE TABLE exercise_like (
    exercise_id INTEGER NOT NULL REFERENCES exercise(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    "like" BOOLEAN NOT NULL,
    PRIMARY KEY (exercise_id, user_id)
);

-- The likes of a user are loaded with every sync, the primary key starts with the exercise
CREATE INDEX exercise_like_user_id_idx ON exercise_like (user_id);
