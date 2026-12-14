-- The time of the user's last change of a workout in progress (app/services/workout_service.py). The apps send it with
-- their changes, older apps don't: then the server takes the time of the request. Ending a workout long after it asks
-- whether it ended then, and the push worker reminds the user of a workout without a change for 20 minutes
-- (push_service.remind_inactive_workouts). NULL for the workouts from before the column and those without a change.
ALTER TABLE workout ADD COLUMN last_change TIMESTAMPTZ;

-- Whether the push worker reminded the user to end the workout since its last change (or decided not to). Set back to
-- false whenever the last change moves. The workouts that already exist count as reminded, so none of them notifies
-- anybody after the migration.
ALTER TABLE workout ADD COLUMN inactivity_reminded BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE workout ALTER COLUMN inactivity_reminded SET DEFAULT false;
CREATE INDEX workout_unreminded_idx ON workout ((COALESCE(last_change, date)))
    WHERE in_progress AND NOT inactivity_reminded AND deleted_at IS NULL;

-- Whether the user gets the reminder to end a workout, on like the other notifications (see V11)
ALTER TABLE notification_preferences ADD COLUMN workout_reminders BOOLEAN NOT NULL DEFAULT true;
