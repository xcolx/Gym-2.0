-- The time zone of the user (an IANA name), so the notifications about friends' workouts know the user's "today". The
-- apps send the time zone of the device when they register for push notifications, which they do on every start.
-- Central European Time until then.
ALTER TABLE "user" ADD COLUMN timezone VARCHAR(64) NOT NULL DEFAULT 'Europe/Zurich';

-- Which push notifications the user gets (friend requests and their acceptance; chat messages and being added to a
-- group; friends who are working out). No row while the user didn't change any of them: everything is on.
CREATE TABLE notification_preferences (
    user_id INTEGER PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    friend_requests BOOLEAN NOT NULL DEFAULT true,
    messages BOOLEAN NOT NULL DEFAULT true,
    friend_workouts BOOLEAN NOT NULL DEFAULT true
);

-- What the user shares with others, for now whether the user's friends are told when the user works out. No row while
-- the user didn't change any of them: the defaults of the columns apply.
CREATE TABLE privacy_preferences (
    user_id INTEGER PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    share_workouts BOOLEAN NOT NULL DEFAULT true
);

-- Whether the push worker has handled the workout: told the user's friends that the user is working out, or decided not
-- to. The worker looks at workouts in progress for 5 minutes that aren't announced yet. The workouts that already exist
-- count as announced, so none of them notifies anybody after the migration.
ALTER TABLE workout ADD COLUMN announced BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE workout ALTER COLUMN announced SET DEFAULT false;
CREATE INDEX workout_unannounced_idx ON workout (date) WHERE in_progress AND NOT announced AND deleted_at IS NULL;
-- The workouts a user started today, also of the friends who would be notified
CREATE INDEX workout_user_id_date_idx ON workout (user_id, date);

-- The notifications that a friend is working out, per recipient and day (in the recipient's time zone): at most one of
-- each friend and three in all a day. The nightly prune removes the rows of past days.
CREATE TABLE push_friend_workout_notice (
    recipient_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    friend_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    notified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (recipient_id, day, friend_id)
);
CREATE INDEX push_friend_workout_notice_friend_id_idx ON push_friend_workout_notice (friend_id);
