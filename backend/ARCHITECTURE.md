# Gym 2.0 backend: architecture

The REST API of the iOS app (`ios/Gym 2.0/`) and the web app (`web/`), plus the admin interface. FastAPI,
SQLAlchemy (sync sessions), PostgreSQL with Flyway migrations, slowapi rate limits.

## Commands

```bash
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 5000   # API at http://localhost:5000, docs at /docs in development
python -m app.jobs.prune                     # the nightly cleanup job
python -m app.jobs.push                      # the push worker, sends the queued push notifications
ruff check . && mypy                         # lint and type check, configured in pyproject.toml (CI runs both)
DATABASE_URL=postgresql://admin:dev_password@localhost:5432/<test db> pytest   # run from backend/, empties the db
```

The tests need a Postgres migrated with `db/migrations` (see `tests/conftest.py`). They refuse to run against a
database with users they didn't create.

ruff checks pycodestyle, pyflakes, import order, bugbear, pyupgrade and simplify rules; nothing is auto-formatted, so
don't run `ruff format`. mypy checks `app` and `tests` with the pydantic plugin and `check_untyped_defs`. A
`# type: ignore[code]` needs a specific code and is reported once it isn't needed anymore.

## Folder layout

```
backend/
  db/migrations/        Flyway migrations (V<n>__<name>.sql), the only place the schema changes
  app/
    main.py             the FastAPI app: middlewares, exception handlers, /health, /v1, the admin app on ADMIN_HOST
    api/health.py       GET /health (version-less)
    api/v1/router.py    mounts the endpoint routers of v1 under their prefixes
    api/v1/endpoints/   one router per resource: parse the request, rate limit, call one service function
    services/           the business logic, one module per resource. Raise app.core.errors, never HTTPException
    db/models.py        SQLAlchemy models
    db/queries/         the queries (crud), no business rules
    db/session.py       get_db: one session per request, committed before the response, rolled back on any error
    schemas/            Pydantic request and response models, the value limits (e.g. MAX_EXERCISES)
    i18n/               the texts sent to users in their language (push notifications, dates of emails)
    core/               config, errors (AppException subclasses → JSON {error, detail, reason, params}), deps (DbSession,
                        get_current_user), cookies, security, rate_limit, request_stats, error_log, content and nudity
                        filters
    admin/              the sqladmin interface (dashboard, traffic, errors, image moderation)
    jobs/prune.py       nightly cleanup (python -m app.jobs.prune)
    jobs/push.py        the push worker (python -m app.jobs.push)
    util/               small helpers (time, ids, logging, routing)
  tests/                pytest against a real Postgres, one file per resource
  pyproject.toml        ruff and mypy settings (pytest's are in pytest.ini)
```

Layers: `endpoints → services → db/queries`. Endpoints don't query the database and services don't know about HTTP
(except the error classes, which the handlers in `main.py` turn into status codes). Use `DbSession` from
`app.core.deps` for the session, never `Depends(get_db)`.

## URL conventions

- Resource nouns in the path, the HTTP method is the verb (no `get_all`, `create`, `update/...`).
- Collections are plural, multi-word segments in kebab-case (`/workout-schemes`, `/muscle-groups`).
- A collection: `GET /things` (everything, with `sync_time`), `GET /things/delta?last_sync_time=` (changes since),
  `POST /things` (create, idempotent by `client_uuid`), `PATCH|PUT|DELETE /things/{id}`.
- Sub-resources and actions as nouns: `POST /chats/{id}/messages`, `PUT /chats/{id}/read-marker`,
  `POST /workout-schemes/{id}/performances`, `PUT /users/me/blocked-users/{id}`, `POST /chats/{id}/members/me`.
- Things of the current user live under `/users/me/...` (friends, friend requests, blocked users).
- `/v1/auth/*` keeps its action names (login, logout, signup, verify-email, reset-password).
- The emailed links open pages of the web app (`/verify-email`, `/reset-password` on gym2.app), which the iOS app opens
  instead if it is installed (Universal Links). Both apps send `POST /v1/auth/verify-email` and
  `POST /v1/auth/reset-password` with JSON. Verifying the email of a new account logs it in (session cookie,
  `logged_in`), unless the request has a valid session (e.g. another account on the device). The old links to
  `GET /v1/auth/verify-email` and `GET /v1/auth/reset-password` redirect to `WEB_URL` until they've expired.
- The verification email of a signup also carries a random 6-digit code, which the "Check your email" screens of both
  apps send to `POST /v1/auth/verify-email/code` (with the email) instead of opening the link. Only a hash keyed with
  `SECRET_KEY` is stored (`email_verify_code`). It expires with the link and stops working after 5 wrong codes
  (`email_verify_code_attempts`, counted under a row lock); a resent email keeps the link but brings a new code with
  new tries. Email changes are confirmed with the link only.
- Static routes are registered before the `/{id}` routes of the same router, otherwise `/{id}` catches them.

## Rate limits

Every endpoint has a `@limiter.limit` (slowapi, counted in memory of the one uvicorn process, so a restart resets
them). Endpoints with a session count per user (`core.rate_limit.user_or_ip`: `get_current_session` puts the user id
on `request.state`, and FastAPI resolves the dependencies before slowapi checks), so people behind one address (a gym's
Wi-Fi) don't share them, and the devices of one user do. The others count per client IP (behind the proxies, see
`docker-compose.prod.yml`): `/v1/auth/*` always, with `key_func=get_remote_address`, also for a logged in client, and
the public endpoints because they have no session. A request without a valid session is rejected with 401 before
its limit is counted. The AI messages have their own per-user limits on top (`AI_MESSAGE_LIMITS`).

## Batched workout changes

`PATCH /v1/workouts/{workout_id}` takes the workout fields and `exercise_changes`, a list discriminated on `op`:
`create` (the fields of a workout exercise, inserted at `index`, idempotent by `client_uuid`) and `update` (`id` plus
the changed fields). In one transaction the workout is locked, its fields are applied, then every change in order
(`workout_service._create_workout_exercise` / `_update_workout_exercise`: same index shifting and validation as a
single change). Any error rolls back the whole request. The response is the full `WorkoutResponse`, so clients map
created exercises by `client_uuid`. Deleting is separate: `DELETE /v1/workout-exercises/{id}`.

## Values of the sets

The sets of a workout exercise are one array per metric (`reps`, `weights`, `time`, `intensity`, `distance`). The array
is NULL if the exercise doesn't track the metric. Inside the array, NULL is a value that wasn't entered and 0 is a value
like any other, e.g. 0 reps for a failed attempt, which the apps don't count as a personal record.

iOS up to 4.1.0 only knows numbers, with 0 for "not entered". So the workout endpoints only speak NULL with the query
parameter `nullable_sets=true`, which the current apps always send. Without it, `workout_service` returns NULL as 0 and
stores a 0 of the request as NULL. Like this, editing the sets of an exercise in an old app also removes its entered 0s.

## Likes of exercises

`exercise_like` has one row per user and exercise with `like`: true for a like and false for a dislike. No row means
neutral. `PUT /v1/exercises/{id}/like` sets it and `DELETE /v1/exercises/{id}/like` takes it back. `GET /v1/exercises`
and `GET /v1/exercises/delta` both return `likes`, the complete list of the user's likes and dislikes, since it is
short. So the table needs no timestamps or soft deletes for the delta, and the clients treat every exercise that isn't
in the list as neutral.

## Notes of exercises

`exercise_note` has one row per user and exercise with `note`, free text of 1 to 256 characters that only the user sees,
e.g. the settings of a machine. No row means no note. `PUT /v1/exercises/{id}/note` sets it (trimmed, an empty note
deletes it) and `DELETE /v1/exercises/{id}/note` deletes it. Like the likes, `GET /v1/exercises` and
`GET /v1/exercises/delta` both return `notes`, the complete list of the user's notes, so the table needs no timestamps
or soft deletes either. Merging a duplicate exercise in the admin carries its likes and notes over to the kept one,
users who already have one there keep theirs.

## Public exercise library

`/v1/public` needs no login, it's for the exercise library of the website (gym2.app/exercises).
`GET /v1/public/exercises` returns the non-deleted verified exercises (sorted by name, without `client_uuid`, likes or
anything of a user) with the equipment, muscle groups and muscles (without their images), in the `language` of the
query (`en` by default, translated like for the `data_language` of a user, sorted by the translated names). `GET /v1/public/images/{hash}`
serves an image only if it belongs to a non-deleted verified exercise, every other hash is 404, so images of custom
exercises, chats and profiles stay behind the login of `GET /v1/images/{hash}`. It's cached publicly for a day only,
since an exercise can stop being public.

## Plate sets

`plate_sets` holds the bars and plates of the plate calculator: `name`, `deadweight` (the empty bar) and `plates`, a
JSONB array of `{color, weight, count}` (hex color, kilograms, how many there are for both sides together: 2 to 100,
2 if a request leaves it out), heaviest first and each weight once. The apps put at most half of every plate on each
side. A public set has no `user_id` (`plate_sets_owner_check`), the migration V10 adds "Olympic Men's Barbell" (20 kg
bar) and "Olympic Women's Barbell" (15 kg), with 2 of every plate. Users can't create public sets, only up to 20 own ones (`POST /v1/plate-sets`, idempotent by
`client_uuid`), which they replace with `PUT` and delete with `DELETE /v1/plate-sets/{id}`. `GET /v1/plate-sets` returns
the public sets first, then the user's own, always all of them: there is no delta, the list is short. The selected set
is a row of `user_plate_set` (no row for the default, the first public set), set with `plate_set_id` of
`PATCH /v1/users/me` (a public set or an own one, null for the default) and removed when the set is deleted. A table of
its own instead of a column of `user`, since a foreign key back from `user` to `plate_sets` would be a cycle that
`pg_dump` can't order (the restore test compares data-only dumps). It's only returned for the current user, and included in the takeout.

## Posts of workouts

The friends of a user see the workouts the user posted in the feed on Home. A post isn't a row of its own: `workout.post`
(false by default, V22) says whether the workout is one, set with `post` of `POST` and `PATCH /v1/workouts` like the other
fields and part of the workouts and their delta.

- The apps decide what is posted, the server never does it by itself: a workout that was finished offline can't be told
  apart from an old one that was imported. With `privacy_preferences.auto_post` (false by default, set and returned like
  the other preferences, see "Push notifications") they post every workout the user ends, otherwise they ask. "Never" is
  only stored on the device. Past workouts can be posted, or taken back, from their menu.
- `GET /v1/posts?by=friends|me` returns the finished workouts that are posted, the newest first, in pages of `limit` (at
  most 50) with `next_cursor`. A post has the user, the notes, the names of the exercises in the exercise language of the
  reader with their number of sets, the muscles, the number of congrats and comments and whether the reader congratulated.
  The values of the sets aren't in it.
- Only the user and their friends can see a post (`post_service`), also its congrats and comments. For everyone else, and
  between blocked users, it doesn't exist (404 `post_not_found`). Taking a post back (`post` false) keeps its congrats and
  comments, they show up again if it's posted again.
- `post_congrats` (primary key `workout_id`, `user_id`): `PUT` and `DELETE /v1/posts/{workout_id}/congrats`, both
  idempotent.
- `post_comments`: text of at most 1000 characters, `GET` and `POST /v1/posts/{workout_id}/comments` (idempotent by
  `client_uuid`). The word filter of the messages applies (400 `message_objectionable`, the rejected text is reported). The
  author and the user of the post can delete a comment (`DELETE .../comments/{id}`), it's removed for good. Comments and
  congrats are in the takeout and in the admin.
- There are no push notifications for posts, congrats or comments.

## Push notifications

Sent to the iOS app through APNs and to browsers through Web Push. The keys are in the settings (`APNS_*`, `VAPID_*`,
see `infra/README.md`, Push notifications).

- `push_subscription` has one row per device: the APNs token (`platform` `apns`, with `apns_sandbox` for development
  builds) or the browser's Web Push subscription (`web`). The apps register with `PUT /v1/users/me/push-subscription`
  on every start, which updates `last_seen_at`. A row belongs to the session that registered it: one per session (a new
  one replaces it), removed with `DELETE /v1/users/me/push-subscription`, logout, a password reset or the deletion of
  the account. A token or endpoint is unique, so registering it again moves it to the current session, and to another
  user without the notifications still waiting for the previous one.
- Web Push endpoints must be https URLs of the browsers' push services (`PUSH_SERVICE_HOSTS` in `schemas/push.py`),
  since the backend sends requests to them: never to the internal network. `GET /v1/push/vapid-public-key` is the key
  the web app subscribes with.
- `push_service` queues the notifications in `push_outbox`, in the transaction of the change, so they are only sent
  once it is committed: new messages (to the other members, not to those who muted the chat or block the sender or are
  blocked by them), friend requests and their acceptance, and being added to a group chat. One row per device, the
  payload is the same for both platforms (`kind`, `title`, `body`, `badge` = the user's unread messages, `thread`, and
  `chat_id`, `message_id`, `user_id` for the app to open). `NOTIFY push_outbox` wakes the push worker at the commit.
  Nothing is queued for a platform whose private key isn't set (development).
- Delivery (`push_service.deliver_due`) runs in the push worker, `python -m app.jobs.push` (the `push-worker` container):
  it listens on `push_outbox`, so it sends right after the commit, and otherwise wakes up when the next retry is due,
  at the latest after a minute. SIGTERM lets it finish the notification it is sending. It claims the due rows (`FOR UPDATE SKIP LOCKED`,
  counts the attempt and moves `next_attempt_at` by a 5 minute lease) and commits before sending, so no row is locked
  while the requests run. `push_clients.py` sends: `ApnsClient` (HTTP/2, an ES256 token of `APNS_PRIVATE_KEY` reused
  for 45 minutes, the sandbox for `apns_sandbox`) and `WebPushClient` (the payload encrypted with aes128gcm, a VAPID
  token per push service, no redirects, only to `PUSH_SERVICE_HOSTS`). What came of it: delivered or refused for good
  (e.g. too large) removes the row, a token or subscription that is gone (APNs 410 or 400 `BadDeviceToken`, Web Push
  404 or 410) removes the subscription with its rows, a temporary error (429, 5xx, network) is retried after 30 s,
  doubled up to 1 h, at most 10 attempts and never after 24 h (how long APNs and the push services keep it).
- Cleanup: devices of expired sessions get nothing queued, and the nightly prune removes the expired sessions with their
  subscriptions. It also removes the subscriptions whose device didn't register for 60 days (the apps stopped
  registering) and the notifications older than 24 h (e.g. queued while the worker wasn't running, which it drops
  without sending as well), the friend request notification times older than an hour and the friend workout notices
  of days that are over in every time zone (older than 2 days).
- `push_friend_request_notice`: when a sender's friend request last notified the receiver. Cancelling and sending again
  (or sending a declined request again) creates a new request every time, so a sender notifies the same receiver at
  most once an hour (`FRIEND_REQUEST_NOTICE_INTERVAL`). One upsert claims the hour, so two requests at once don't both
  notify. Acceptances aren't limited, they need the other user each time.
- `notification_preferences` and `privacy_preferences`: one row per user and table once one of its preferences was
  changed (no row: the column defaults, everything on). Notifications: `notify_friend_requests`, `notify_messages`,
  `notify_friend_workouts` and `notify_workout_reminders`; privacy (more will follow): `share_workouts`,
  `share_stats` and `auto_post` (off by default). Set with these fields of `PATCH /v1/users/me`
  (400 for null) and returned by `GET /v1/users/me` for the current user only, flat like the other settings. `_queue` leaves out the users who turned
  the kind off (`PREFERENCE_OF_KIND`): friend requests also cover their acceptance, messages also being added to a group.
- `privacy_preferences.share_stats` (`no_one`, `friends`, the default, or `everyone`): who can see the user's stats. Only
  the user gets the setting itself. Every profile of another user has `stats_visibility`, whether the current user can see
  their stats, never between blocked users. `GET /v1/users/{id}/stats` (403 `stats_not_visible` otherwise) returns the
  points of the graphs of the totals (`workout_service.get_stats`): the running total per day in the time zone of the
  user, calculated like in the apps. Nothing about the workouts themselves, also not when on the day they were.
- Friends working out (`push_service.announce_workouts`, run by the push worker before it sends): a workout that is in
  progress for 5 minutes (`FRIEND_WORKOUT_DELAY`, by its `date`) and not deleted notifies the user's friends once
  (`kind` `friend_workout`, title "<username> is working out", the apps open Home). `workout.announced` marks the
  workouts that were handled, also those that notified nobody; the migration V11 set it on the existing ones, so only
  new workouts are announced. A workout that started more than 3 hours ago (continued later, or synced late) is marked
  without notifying. Not if the user turned `share_workouts` off; only to friends who didn't turn `friend_workouts` off,
  have a device, don't block the user and aren't blocked, and have no workout today (from the start of the day in their
  `user.timezone`, also one in progress). `push_friend_workout_notice` limits a recipient to one per friend and 3
  (`MAX_FRIEND_WORKOUT_NOTICES_PER_DAY`) a day, by the day in the recipient's time zone; recipients without a device
  don't use up the limit. A transaction-level advisory lock (`lock_announcements`) lets one worker at a time announce,
  so the limit holds with several workers. The worker also wakes up when the next workout becomes due.
- Reminding to end a workout (`push_service.remind_inactive_workouts`, run by the push worker as well): a workout in
  progress without a change for 20 minutes (`WORKOUT_REMINDER_DELAY`) reminds its user once (`kind`
  `workout_reminder`, "Did you forget to end your workout?", `workout_id` and `thread` `workout-<id>` for the apps to
  open the workout). `workout.last_change` is the user's last change: the apps send it with their changes
  (`last_change` of `POST /v1/workouts` and `PATCH /v1/workouts/{id}`, a time in the future counts as now, null
  removes it). Apps that don't send it (iOS up to 4.3.0) get the time of the request for a change of a workout in
  progress, also for deleting one of its exercises. Without a last change the start counts. `workout.inactivity_reminded`
  marks the workouts that were handled and is set back whenever the last change moves or the workout is continued; the
  migration V14 set it on the existing ones. A workout inactive for more than 6 hours (`WORKOUT_REMINDER_MAX_AGE`, e.g.
  a last change synced late) is marked without notifying. Turned off with `notify_workout_reminders`. The apps also ask, when the
  workout is ended more than 5 minutes after the last change, whether it ended then.
- `user.timezone`: the IANA time zone of the user's device, `Europe/Zurich` until an app sent one. The apps send it with
  `timezone` of `PUT /v1/users/me/push-subscription` (422 for an unknown zone; older apps leave it out). Days are
  computed in Python (`push_service.local_day`), an unknown stored zone counts as `Europe/Zurich`.
- `chat_user.muted`: a muted chat sends the member no notifications of its messages (`PUT` and
  `DELETE /v1/chats/{id}/mute`). `GET /v1/chats` and `GET /v1/chats/delta` return `muted_chat_ids`, the complete list,
  like the likes of exercises. Only the member sees it, `members` doesn't include it.

## Errors page (`app/core/error_log.py`)

The errors page of the admin lists the errors of the last 14 days, equal ones counted in one row of `app_errors`. The
backend and both jobs collect them in memory and write them every 10 seconds, also the ones of a database outage once
it is over:

- everything the app logs with `logger.error` or `logger.exception`, so an error that needs attention is logged with
  one of them and an expected or temporary one as a warning
- the exceptions no handler caught (`ErrorLogMiddleware`)
- the database errors answered with 500 or 503

The table never contains data of the users. The message of an exception isn't stored, only its class and the lines of
the app, for database errors also the names of the constraint, table and column. The arguments of a log message are
replaced by "…"; pass what is safe and useful with `extra={"detail": ...}`.

## Languages (`app/i18n`, `user.language`)

`user.language` (ISO 639-1, never null) is the language of what the server sends a user. The apps send the language
they are shown in with the signup (`language`, `en` if missing) and update it with `PATCH /v1/users/me` when it
differs, so the last app used decides. The apps show their own texts; the messages of the API responses stay English.
`user.data_language` (also ISO 639-1, `en` by default, changed with `PATCH /v1/users/me`) is separate: the language of
the exercise catalog the server delivers, so a user can use the apps in German and keep the exercise names in English.

- Push notifications: `push_service` builds the title and body per recipient language (`_queue` takes a function of the
  language) from the keys of `app/i18n/<language>.py`. Names (users, groups, workouts) and message previews stay as they
  are.
- Emails: the texts are in the mailserver (`infra/mailserver/emails/<language>.js`). `mail_service` sends the language
  of the account the email is about (for the "already registered" email the account that has the address) and formats
  the dates in it (`format_date`).
- A language the server has no texts for gets English ones (`resolve_language`). To add a language, copy
  `app/i18n/en.py` and `infra/mailserver/emails/en.js`, translate them and register them in `LANGUAGES` of
  `app/i18n/__init__.py` and `emails/index.js`. `tests/test_i18n.py` and `emails.test.js` check that every language has
  every text with the same placeholders.
- Plurals are a key per CLDR category (`<key>.one`, `<key>.other`), picked by `translate_plural`.
- Exercise catalog: the names of the equipment, muscle groups and muscles and the names, descriptions and aliases of the
  verified exercises have a table each (`*_translations`, the English row is the source, a missing translation shows
  the English text) for the languages of `TRANSLATED_LANGUAGES` (every language of `LANGUAGES` but English). The admins
  translate them on the edit pages of the English rows, on the Translations page (a table per kind with the missing
  and outdated ones, and a CSV file of the missing ones with the English texts in place to replace and upload) or in
  the tables of the Translations menu; the dashboard counts the missing ones per language (`app/admin/translations.py`).
  An exercise translation is outdated when the exercise changed after it; saving it updates the exercise, like its
  muscles. The API sends the verified exercises, the equipment, the muscle groups and the muscles in the
  `data_language` of the user (`catalog_language`: English where it isn't translated): the translated name, the
  translated description or else the English one, and as aliases the translated ones followed by the English name and
  aliases, so the search still finds the English names. Code never compares a translated name: the equipment, muscle
  groups and muscles also have their `english_name`, by which the apps recognize e.g. the barbell (plate calculator), and
  the exercises `other_language_names`, so a file exported in another language can be imported. `GET /exercises` and the deltas state the
  `language`; a client whose language changed since its last sync loads everything again, the deltas only contain the
  exercises that changed. Users' own exercises stay as they wrote them.
- Errors: the "detail" of an error response stays English. Next to it is the `reason` (`ErrorReason` in
  `app/core/errors.py`, e.g. `incorrect_password`) and, for a message with values, its `params` (e.g. `{"max": 25}`),
  which the apps show in their language (`APIErrorReason.swift`, `error-reasons.ts`), and "detail" for a reason they
  don't know. Every raised `AppException` takes one (`raise PermissionDeniedError("Incorrect password.",
  ErrorReason.INCORRECT_PASSWORD)`, `tests/test_errors.py` checks it), the session errors (401), the rate limit (429)
  and the retired versions (410) too. A 422 gets the reason of its first error: a validator raises
  `PydanticCustomError(ErrorReason.X, "message")`, the common errors of texts get `text_too_long` etc.
  (`main.validation_reason`), the others `invalid_request`. A reason is part of the API: reword "detail" freely, but
  never rename a reason, add a new one with its texts in both apps (their tests fail for a reason without one).

## Terms of use and privacy policy

`user.accepted_tos` and `user.accepted_privacy` are the times a user last accepted the documents, NULL if it isn't
recorded (accounts and app versions from before the columns). `app/core/legal.py` has the times the documents were last
updated, on the full hour after the deploy. `GET /v1/legal` returns them once they're reached, 1970-01-01 before, so
for up to 59 minutes after a deploy nobody who accepted before is asked. The apps compare them with `accepted_tos` and `accepted_privacy` of
`GET /v1/users/me`, and while one is older or missing they only show a screen to accept it
(`PUT /v1/users/me/legal-acceptance`). The API itself doesn't refuse requests of users who haven't accepted, since the
older iOS apps couldn't ask them. The signup takes the acceptance too (`accepted_tos`, `accepted_privacy`).

## Welcome tutorial

`user.tutorial_seen` tells whether the user finished or skipped the welcome tutorial of the apps. It's false for new users
(the migration V19 set it for the ones from before), returned by `GET /v1/users/me` only for the user and set with
`PATCH /v1/users/me`. The apps show the tutorial while it's false, so once per account and not per device. They only ever
send true: they push all settings of a user at once, and a device that still has the old value must not take it back.

## Health checks

There are two health checks on purpose: `/health` is version-less for infrastructure monitoring (Docker healthchecks,
reverse proxy), and every API version has its own `/vN/health` so clients can check the version they speak. Keep both.

## API versions

v1 is changed in place until the first production deployment. After that, breaking changes go into a new version;
old versions are deprecated (`Deprecation` header) and retired (410) through `DEPRECATED_API_VERSIONS` and
`RETIRED_API_VERSIONS` in the settings, also after their routes were removed.
