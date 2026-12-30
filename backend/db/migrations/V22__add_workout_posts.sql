-- Whether the workout is posted: the friends of its user see it in the feed on Home, with its notes and exercises
-- (GET /v1/posts). The apps set it when the workout ends, if the user says so or turned auto_post on. No existing workout
-- is posted.
ALTER TABLE workout ADD COLUMN post BOOLEAN NOT NULL DEFAULT false;
-- The posts of a user, newest first
CREATE INDEX workout_posts_idx ON workout (user_id, date DESC, id DESC) WHERE post AND deleted_at IS NULL;

-- Whether the apps post every workout the user ends without asking
ALTER TABLE privacy_preferences ADD COLUMN auto_post BOOLEAN NOT NULL DEFAULT false;

-- The users who congratulated on a posted workout (the biceps below the post). A post that is taken back keeps them.
CREATE TABLE post_congrats (
    workout_id INTEGER NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    PRIMARY KEY (workout_id, user_id)
);
CREATE INDEX post_congrats_user_id_idx ON post_congrats (user_id);

-- The comments on the posted workouts, text only. The limit matches the API (app.schemas.posts.MAX_COMMENT_LENGTH).
CREATE TABLE post_comments (
    id SERIAL PRIMARY KEY,
    -- Set by the client on creation, so that a create that is sent again (e.g. after a lost response) returns the existing row
    client_uuid UUID,
    workout_id INTEGER NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    content TEXT NOT NULL CONSTRAINT post_comments_content_length_check CHECK (char_length(content) BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT post_comments_client_uuid_key UNIQUE (user_id, client_uuid)
);
CREATE INDEX post_comments_workout_id_idx ON post_comments (workout_id);
