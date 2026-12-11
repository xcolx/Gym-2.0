-- Weights are stored in kilograms, but may be entered in pounds. One decimal was too coarse for that: 100 lbs became
-- 45.4 kg, which is 100.1 lbs. With two decimals every tenth of a pound, the precision of the apps, is shown as it was
-- entered. Existing values stay as they are, what was entered before they were rounded isn't known.
ALTER TABLE workout_exercise
    ALTER COLUMN weights TYPE NUMERIC(6,2)[];

ALTER TABLE "user"
    ALTER COLUMN bodyweight TYPE NUMERIC(5,2);
