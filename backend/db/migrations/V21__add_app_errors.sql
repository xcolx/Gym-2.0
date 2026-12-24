-- The errors of the backend and its jobs (app/core/error_log.py) for the errors page of the admin, equal ones counted in
-- one row. No data of the users: no ids, addresses, request contents or values of the SQL. Rows whose error didn't happen
-- again for 14 days are removed by the prune job.
CREATE TABLE app_errors (
    -- SHA-256 of the columns that make errors equal: source, message, error, method, route, status and traceback
    fingerprint CHAR(64) PRIMARY KEY,
    -- The process it happened in: 'api', 'push-worker' or 'maintenance'
    source VARCHAR(20) NOT NULL,
    -- What failed, with "…" in place of the values
    message VARCHAR(255) NOT NULL,
    -- The error class, for database errors also the SQLSTATE, constraint, table and column, or '' without an exception
    error VARCHAR(1000) NOT NULL,
    -- Of the request it happened in, '' and NULL outside of one. The route is its template, e.g. /v1/workouts/{workout_id}.
    method VARCHAR(10) NOT NULL,
    route VARCHAR(255) NOT NULL,
    status SMALLINT,
    -- The lines of the app the error went through
    traceback TEXT NOT NULL,
    -- The platforms of the requests, some of 'ios', 'web' and 'other'
    platforms VARCHAR(5)[] NOT NULL,
    count INTEGER NOT NULL,
    first_seen TIMESTAMPTZ NOT NULL,
    last_seen TIMESTAMPTZ NOT NULL
);
