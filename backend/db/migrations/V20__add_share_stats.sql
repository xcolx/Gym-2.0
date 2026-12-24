-- Who can see the totals of the user's workouts and how they grew (GET /v1/users/{id}/stats): nobody, the user's
-- friends or every user. The friends for everyone who didn't choose yet, like share_workouts.
ALTER TABLE privacy_preferences
    ADD COLUMN share_stats VARCHAR(10) NOT NULL DEFAULT 'friends',
    ADD CONSTRAINT privacy_preferences_share_stats_check CHECK (share_stats IN ('no_one', 'friends', 'everyone'));
