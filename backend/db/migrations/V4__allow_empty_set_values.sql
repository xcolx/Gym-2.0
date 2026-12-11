-- 0 is a value of a set, e.g. 0 reps for a failed attempt. A value that wasn't entered is NULL inside the set arrays,
-- they were stored as 0 before. The array itself is still NULL if the exercise does not track the metric.
ALTER TABLE workout_exercise
    DROP CONSTRAINT workout_exercise_reps_no_null_check,
    DROP CONSTRAINT workout_exercise_weights_no_null_check,
    DROP CONSTRAINT workout_exercise_time_no_null_check,
    DROP CONSTRAINT workout_exercise_intensity_no_null_check,
    DROP CONSTRAINT workout_exercise_distance_no_null_check;

-- Until now every 0 meant "not entered". updated_at stays: clients that know NULL convert their local data the same
-- way, the others still get 0 (see nullable_sets in app/api/v1/endpoints/workouts.py).
UPDATE workout_exercise
SET reps      = array_replace(reps, 0, NULL),
    weights   = array_replace(weights, 0, NULL),
    "time"    = array_replace("time", 0, NULL),
    intensity = array_replace(intensity, 0, NULL),
    distance  = array_replace(distance, 0, NULL)
WHERE 0 = ANY(reps) OR 0 = ANY(weights) OR 0 = ANY("time") OR 0 = ANY(intensity) OR 0 = ANY(distance);
