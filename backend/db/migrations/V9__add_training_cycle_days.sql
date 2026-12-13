-- The number of days in which the user trains every muscle once. Home shows the muscles trained in these days, today
-- included, so the body fills up again with every workout of a cycle. The limits match the API
-- (app.schemas.users.MIN_TRAINING_CYCLE_DAYS and MAX_TRAINING_CYCLE_DAYS), the default is the 3 days of the apps before.
ALTER TABLE "user"
    ADD COLUMN training_cycle_days SMALLINT NOT NULL DEFAULT 3,
    ADD CONSTRAINT user_training_cycle_days_check CHECK (training_cycle_days BETWEEN 1 AND 14);
