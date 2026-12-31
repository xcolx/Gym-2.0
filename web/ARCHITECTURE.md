# Gym 2.0 web: architecture

An offline-first web clone of the iOS app (`ios/Gym 2.0/`, the source of truth) for Android users. Next.js 16 (App
Router, Turbopack), React 19, Tailwind 4, TypeScript, Dexie (IndexedDB) and the FastAPI backend in `backend/`.

Every screen reads and writes a **local database of the logged-in user**. The sync engine (`lib/sync`, see
[Sync engine](#sync-engine-libsync)) pushes local changes and pulls the server's, exactly like `SyncService.swift`.
Features never call the API to change synced data (exercises, workouts, schemes, settings), they call the repo
functions.

## Commands

```bash
npm install
npm run dev        # http://localhost:3000, proxies /api/* to BACKEND_URL (default http://localhost:5000)
npm run typecheck  # tsc --noEmit
npm run lint
npm test           # vitest run (unit tests of src/lib, IndexedDB via fake-indexeddb)
npm run licenses   # scripts/generate-licenses.mjs, see Third-party licenses
npm run messages   # scripts/generate-messages.mjs, the translations of the iOS app, see Languages
npm run build      # the licenses, next build, then scripts/generate-sw.mjs writes the service worker public/sw.js
```

`BACKEND_URL` is documented in `.env.example` (copy it to `.env.local`). It is read at runtime by the server
(`src/proxy.ts`), not by `next build`, see [Backend proxy](#backend-proxy).

## Folder layout

```
web/
  next.config.ts            output "standalone", body size limit of the proxy, security headers, no-cache header of /sw.js
  vitest.config.mts         unit tests: src/**/*.test.ts, TZ=Europe/Zurich
  .env.example              BACKEND_URL, TRUSTED_PROXY_HOPS
  scripts/generate-sw.mjs   writes public/sw.js after next build (scripts/sw/routes.mjs + worker.js), see "PWA"
  public/                   manifest.webmanifest, icons/ (app icons for Android), images/ (bundled body images)
  src/
    proxy.ts                /api/:path* → BACKEND_URL/:path* at runtime (same-origin proxy, lib/backend-proxy.ts)
    types/models.ts         the local data model, mirror of VersionedSchemaV4.swift (+ joined view types)
    app/                    routes (App Router). Every data page is a client component ("use client"). A page stays thin:
                            it reads its params and renders the screen component of components/<tab>/, which holds the
                            markup and gets its state, data access and actions from a hook next to it (use-*.ts)
      layout.tsx            <AppShell> around every page
      page.tsx              the landing page at / (metadata, JSON-LD + components/landing), a server component rendered
                            alone for everyone (isOpenRoute)
      robots.ts, sitemap.ts, opengraph-image.tsx   robots.txt, sitemap.xml and the link preview image, see "Search
                            engines and crawlers"
      privacy/, tos/        the legal pages (metadata + components/legal), server components rendered alone for everyone
      licenses/             the third-party licenses (web only), like the legal pages, see "Third-party licenses"
      exercises/            the public exercise library: page.tsx (/exercises) and [slug] (/exercises/<id>-<name>),
                            server components rendered alone for everyone, see "Public exercise library"
      [lang]/               the landing page, the exercise library, the legal pages and the licenses in the other
                            languages (/de, /es/exercises, /fr/privacy), see "Languages"
      not-found.tsx         unknown routes and notFound() (e.g. a row deleted by a sync), inside the AppShell
      error.tsx             errors thrown while a page renders, "Try Again" / "Go to Home", inside the AppShell
      global-error.tsx      errors of the AppShell itself, own <html>, "Reload" (components/shell/StatusScreen.tsx)
      auth/page.tsx         AuthView (components/auth)
      home/                 HomeView
      chat/                 ChatsView, [chatId] (ChatView), [chatId]/info, friends, groups, ai (Gym-AI)
      workout/              WorkoutView entry, free, exercises (ExerciseLibraryView), schemes/{add,[schemeId],
                            [schemeId]/edit}, suggested/settings,
                            suggested (?exercises=&minutes=&equipment=&muscles=&locked=, see suggest-workout.ts), active/[workoutId]
      stats/                StatsView, distribution, exercises/[exerciseId], past-workouts/[workoutId]/{edit,scheme}
      settings/             SettingsView, account (AccountView) and account/{username,email,password}, blocked-users,
                            sync (SyncView) and sync/problems
    components/
      ui/                   the shared SwiftUI building blocks, see "Shared UI components", and the components every
                            tab uses: HighlightedBody, PhotoViewer, ServerImage, ProfileIcon, LegalPage
      shell/                AppShell.tsx, TabBar.tsx (RootView + MainView), the status and update screens
      exercises/            PublicExercises.tsx: the list and the detail of the public exercise library,
                            public-routes.tsx: their pages and metadata in a language
      landing/              LandingPage.tsx and its sections (server components): LandingHeader, Hero, StartButton,
                            Features, Showcase, PrivacySection, Faq, FinalCallToAction, LandingFooter, SectionTitle,
                            PublicPage (the header and the footer around every public page), brand.ts,
                            landing-route.tsx (the page and its metadata in a language)
      legal/                PrivacyPolicy.tsx, TermsOfUse.tsx: the texts of /privacy and /tos (built with ui/LegalPage),
                            their translations PrivacyPolicy.de.tsx etc., legal-routes.tsx (their pages and metadata),
                            ThirdPartyLicenses.tsx + third-party-licenses.json (generated): /licenses
      auth/                 AuthScreen.tsx (switches the views, back through the history), WelcomeView, LoginView,
                            SignUpView, ForgotPasswordView, CheckEmailView, AuthParts.tsx (AuthPage, AuthTextField,
                            PasswordRule, AuthCheckbox, AuthMessage, ...), use-auth-forms.ts (their hooks)
      workout/              the workout tab, also SetTable.tsx, EditWorkoutExercise.tsx (NumberInsertView,
                            EditWorkoutExerciseView: performing and past workouts), EditWorkout.tsx, ExercisesSheet.tsx
                            (ExercisesView and ExerciseBrowser, the list ExerciseLibrary.tsx shares)
                            and the parts of the performing workout (PerformingExercise.tsx, WorkoutPager.tsx, ...)
        active/             ActiveWorkoutScreen.tsx (WhilstWorkoutView), WorkoutTimer.tsx, use-active-workout.ts
                            (useActiveWorkout: leaving when closed here or elsewhere, useWhilstWorkout: cancel, end, edit)
      chat/                 the chat tab: the shared parts (ChatScreen, messages, images, chat-controls, ReportDialog,
                            NewGroupSheet, AIChat, LocationCard, ...) and one folder per screen
        list/               ChatsScreen.tsx, ChatRow.tsx, AIConversationsBanner.tsx, use-friend-request-count.ts
        conversation/       ChatConversationScreen.tsx (ChatView: runs of bubbles, DaySeparator), ChatComposer,
                            PendingMessage, PhotoCompose, LocationCompose,
                            use-chat-conversation.ts (draft, sending, current position, polling, the menu of a message)
        profile/            the profile of another user (see "Profiles of other users"): UserProfileScreen.tsx,
                            ActionTiles, use-user-profile.ts, use-user-stats.ts, StatsComparisonScreen.tsx
        info/               ChatInfoScreen.tsx (groups, a direct chat shows the profile), ChatInfoHeader, MembersSection,
                            GroupSection, AddMembersSheet, MuteSection, use-chat-info.ts
                            (useChatInfo, useAddMembers), use-group-section.ts
        friends/            FriendsScreen.tsx, AddFriendSection, FriendRequestsSection (+ SentRequestsSection),
                            FriendsListSection, PersonRow,
                            use-friends-screen.ts, use-context-menu.tsx (long press / right click → ActionSheet),
                            MyQrCodeSheet, ScanQrCodeSheet (BarcodeDetector), QrCodeImage (see "Friend links")
        groups/             PublicGroupsScreen.tsx, PublicGroupRow.tsx, use-public-groups.ts
      stats/                the stats tab
        workout-share-image.ts  draws the 2:3 image the share button of a past workout shares on a canvas
                            (WorkoutShareImageView.swift, its content: lib/domain/workout-share-image.ts)
        past-workout/       PastWorkoutDetailScreen.tsx, PastWorkoutExerciseList.tsx, use-past-workout-detail.ts,
                            EditPastWorkoutScreen.tsx, use-edit-past-workout.ts (the draft of EditPastWorkoutView)
      home/, settings/      components of one tab
        feed/               the posts below Home: FeedSection, PostCard, CommentsSheet, use-feed.ts, use-comments.ts, see
                            "Posts" below
      onboarding/           Onboarding.tsx (OnboardingView.swift): the welcome tutorial, use-tutorial.ts: whether to show it, see "Welcome tutorial" below
    lib/
      store.ts              createStore/useStore: tiny observable value (the web @Observable)
      uuid.ts               newUUID(), also outside secure contexts
      app-color.ts          --app-color CSS variable from the user's schemeColor, --app-color-foreground on it
      site.ts               SITE_URL (https://gym2.app), the App Store ID and URL, INDEXED_ROUTES
      use-online.ts         useOnline(): navigator.onLine as hook
      current-position.ts   currentPosition(): the precise position for "Current Position" in a chat (LocationPicker.swift)
      use-now.ts            useNow(interval): the current time for durations, one shared clock per interval
      use-wake-lock.ts      useWakeLock(active): keeps the screen on during a workout
      navigation.ts         goBack (back buttons: pop if the previous entry is the parent, else open it), popTo
      use-bound-text.ts     useBoundText: a text field bound to a stored value (follows syncs, keeps the typing)
      use-local-storage.ts  per-device value (@AppStorage), e.g. for the appearance setting
      workout-scheme-origin.ts the scheme a workout in progress was started from on this device and its exercises at
                            the start (WorkoutSchemeOrigin.swift), not synced: ending it asks to save changed exercises
      theme.ts, use-app-theme.ts   AppTheme: light/dark/system per device (<html data-theme>), APP_THEME_SCRIPT
      backend-proxy.ts      backendUrl(), backendTarget(), forwardToBackend() of src/proxy.ts
      pwa/                  service-worker.ts (registration, waiting update, applyUpdate), install-prompt.ts,
                            push.ts (Web Push, see "Push notifications"), background-sync.ts and sw-background.ts
                            (the background upload of the service worker, see "Background upload")
      api/                  network layer (Core/Networking + the network methods of Core/Services)
        client.ts           send/sendVoid/sendForBlob/sendForEvents, Endpoint, formData, onUnauthorized, API_BASE_PATH (/api/v1)
        sse.ts              readServerSentEvents(): the events of a streamed response (the answers of the Gym-AI)
        errors.ts           ApiError (APIError.swift), isRejection, parseErrorBody
        app-update.ts       appUpdateStore/useAppUpdate: 410 → update required, Deprecation header → notice
        case.ts             snake_case <-> camelCase of JSON bodies
        dto/                DTO types (Core/Networking/DTOs/*.swift, checked against backend/app/schemas)
        services/           one object per iOS service: exerciseApi, workoutApi, workoutSchemeApi, userApi,
                            friendApi, chatApi, aiApi, authApi, legalApi, imageApi (+ imageUrl, detectImageUpload)
        mapping.ts          DTO <-> model (DTO+Mapping.swift)
      db/                   Dexie
        schema.ts           GymDB (tables + indexes), PendingDeletion, PendingSchemePerformance, MetaValues
        connection.ts       openUserDb/closeUserDb/deleteUserDb, getDb/requireDb/useDb, dbStore, persist()
        sync-meta.ts        pending deletions, pending scheme performances, sync times, meta values
      repo/                 what features use
        write.ts            write() transaction helper (+ requestSync), changedState, NotFoundError
        exercises.ts, workouts.ts, schemes.ts, user.ts, chats.ts    local mutations
        settings-feature.ts profile image and username after the online account changes
        stats-feature.ts    exercise history, planning a workout file import (also the legacy one)
        queries.ts          plain reads (usable in live queries and outside React)
        hooks.ts, chat-hooks.ts   useLiveQuery hooks (the web @Query)
      sync/                 the sync engine (SyncService, ChatSync, UserSync), see "Sync engine"
      chat/actions.ts       the online friend, block and group actions (FriendActions.swift, the group views)
      auth/                 session.ts (AuthService.swift), routes.ts, validation.ts
      domain/               UI-independent logic (Core/Domain, DateFormatting.swift, pure parts of the views and models),
                            also the pure decisions of the screens: auth-forms.ts (when a form can be sent),
                            chat-confirmations.ts (the confirmation dialogs of the chat info and friends), chat-screens.ts
                            (message menu, addable friends, user search), past-workout-draft.ts (the edit of a past
                            workout), workout-end.ts (the suggested end), id-set.ts (immutable sets of ids)
    test/fixtures.ts        model builders for tests
```

Import from the barrels where convenient: `@/lib/api`, `@/lib/db`, `@/lib/repo`, `@/lib/auth`,
`@/lib/sync` (`<SyncRunner>` from `@/lib/sync/SyncRunner`). Dependencies point one way: `lib/sync` and `lib/chat` build
on `lib/repo`, which must never import `lib/sync/engine` or `lib/chat` (only `lib/sync/registry`).

## Data flow

```
UI (app/, components/)
  │ read:  hooks (useWorkout, useScheme, ...) ── useLiveQuery ──┐
  │ write: repo functions (startWorkout, setSetValue, ...)       │ re-render on every change
  ▼                                                              │
lib/repo ── one Dexie transaction: change rows, set syncState,   │
  │          record pendingDeletions / pendingSchemePerformances │
  │          then requestSync()                                   │
  ▼                                                              │
IndexedDB "gym2-user-<id>" (lib/db) ─────────────────────────────┘
  ▲
  │ push (syncState != synced, pendingDeletions, ...) / pull (GET /<type>/delta, GET /<type> for everything)
sync engine (lib/sync, registers via lib/sync/registry) ── lib/api ── /api/v1/* ── src/proxy.ts ── backend /v1/*
```

Online-only actions (friends, chat actions, AI, account changes, profile image) call `lib/api` directly and then store
the result locally with the repo helpers named in the iOS views (`storeUser`, `updateStoredUser`, `deleteChatLocally`,
...). The friend, block and group actions are in `lib/chat/actions.ts` (see [Chat](#chat)): they sync everything
afterwards or store a chat with its new members, both through the sync engine.

### Ids and sync state (read this before touching data)

- Models changeable offline (`Exercise`, `Workout`, `WorkoutExercise`, `WorkoutScheme`) have a local primary key `id`
  (random UUID, never sent), a nullable `serverId` (null until pushed), a `clientUUID` (sent with creates so a
  repeated create returns the existing object) and `syncState`: `"synced" | "created" | "updated"`
  (`"deleted"` exists for parity with Swift but is never used: deleted rows are removed right away and their server id
  goes to `pendingDeletions`).
- Relationships use local ids: `WorkoutExercise.workoutId`, `WorkoutExercise.exerciseId`, `WorkoutSchemeExercise.schemeId/exerciseId`.
  `exerciseId` can be null (the exercise was deleted, SwiftData nullifies).
- Server-only models (`User`, `Muscle`, `MuscleGroup`, `Equipment`, `Chat`, `Message`) use `serverId` as key,
  `ChatMember` uses `[chatId, userId]`. Exercises store reference data as server ids (`muscleGroupId`, ...): resolve them
  with `useReferenceData()` and `lib/domain/exercise.ts`.
- A change marks a synced row `updated` (`changedState()`), a never-pushed row stays `created`. Workout changes mark
  the workout and/or the changed workout exercises like `markChanged()` on iOS.
- Units: the database always stores kilograms, meters and seconds. Convert with `lib/domain/units.ts` right before
  showing or after entering a value. Dates are `Date` objects. UUIDs are lowercase strings.
- IndexedDB can't index booleans or null: filter `inProgress`, `isCurrentUser`, ... in JS.

### The database

`openUserDb(userId)` is called by the session (never by features). One database per user (`gym2-user-<id>`),
so a second account never mixes data and unpushed changes of a user stay until that user logs in again.
`navigator.storage.persist()` is requested once per page load. If IndexedDB can't be opened (blocked storage, some
private windows) `dbStore` is `"unavailable"` and the AppShell shows "Storage unavailable" instead of the app.
Schema changes need a new `this.version(n)` in `schema.ts` (never edit a version after its release). Version 2 converts
the 0 in the set arrays of version 1, which meant "not entered", to null. Version 3 adds the `plateSets` table.

## Auth and session (`lib/auth/session.ts`, `components/shell/AppShell.tsx`)

- `useSession()` → `{ status: "loading" | "restoring" | "signedIn" | "signedOut", userId, currentUser }`.
  The cookie is HTTP-only, so the logged-in user id is kept in `localStorage["gym2.session"]`. At start the session is
  `restoring` with that user's database open (works offline), then GET /users/me confirms it (`signedIn`); a 401 makes
  it `signedOut` but keeps the database; offline it stays `restoring` and is checked again when the browser goes online
  or the page becomes visible. The sync only runs while `signedIn` (`canSync(session, dbName)`): the cookie is shared
  by the tabs and replaced by every login, so a database is never synced before /users/me confirmed that the cookie
  belongs to its user. `login()` forgets the stored user and closes its database before the login request, so a login
  that fails half way (e.g. /users/me) can't leave the previous user stored with the new user's cookie.
- `AppShell` (in the root layout): starts the session, redirects signed-out users from every route except `/auth*`
  (`isPublicRoute`) to `/auth` and signed-in users from `/auth` to `/home`, renders the open routes (`isOpenRoute`: the
  landing page at `/`, the privacy policy at `/privacy`, the terms at `/tos`, the licenses at `/licenses` and the pages
  of the emailed links, `/verify-email` and `/reset-password`) alone for everyone without redirects, renders nothing until the database is open,
  shows the update-required screen (410, `components/shell/UpdateScreens.tsx`), the "Update available" alert
  (Deprecation header or a waiting service worker, at most once a day), applies the app color (the default red while
  signed out) and the appearance of the device, registers the service worker and keeps the install prompt.
- Functions: `login(email, password)` (opens the DB; throws ApiError: 401 wrong credentials, 403 with
  `code === "EmailVerificationError"`), `signUp(email, password, username, acceptance)` → message, `resendVerificationEmail(email)`
  → message, `verifyEmail(userId, token)` → `{ message, loggedIn }` (opens the DB of a new account the server logged
  in), `forgotPassword(email)` → message, `resetPassword(token, password)` → message, `refreshCurrentUser()`, `acceptLegalDocuments(acceptance)`, `logout({ force? })`,
  `deleteAccount(password)` (online, then removes the database), `handleSessionEnded()`. Changing the email is not a
  session function: the email page calls `userApi.changeEmail(email, password)` and the server only switches to the new
  address once its confirmation link was opened, the session stays.
- `logout()` first calls `pushPendingChanges()`. If that returns false it does nothing and returns
  `{ loggedOut: false, reason: "unpushedChanges" }`: show `UNPUSHED_CHANGES_MESSAGE` with "Try Again" / "Log Out Anyway"
  (`logout({ force: true })`) / "Cancel" like AccountSettingsView. A normal logout deletes the user's database; a forced
  one after a failed push keeps it so the changes are uploaded with the next login (as the iOS message promises).
- New terms: `useLegalUpdate()` (`components/legal/`) compares the dates of `GET /legal` with `acceptedTos` and
  `acceptedPrivacy` of the session's user, once the session is confirmed and whenever the page is shown again. While one
  is older or missing the AppShell renders only `LegalUpdateScreen` (and the sync) instead of the app, until the user
  accepts the documents that changed or logs out. Offline nothing is asked. To release a new version of a document,
  change `LAST_UPDATED` in `TermsOfUse.tsx` or `PrivacyPolicy.tsx` and its time in `backend/app/core/legal.py` (the full
  hour after the deploy), a test compares their dates.
- Welcome tutorial: after the new terms, the AppShell renders only `Onboarding` (and the sync) instead of the app
  until the user finishes or skips it. It is shown once per account: `useTutorial()` (`components/onboarding/`) shows
  it while `tutorialSeen` of the user is false on the server, which is synced with the settings. Right after the login
  only the profile of the session has it, offline only the stored user; if one of them says true, the tutorial was
  seen (maybe on another device). `profileUpdate` only ever sends true, so a device with the old value doesn't take it
  back. The pages are a horizontal scroll snap container (swipe, trackpad, Continue, the dots, the arrow keys). The
  last two have rows of the settings: the app and the exercise language, with what each one changes, then the app
  color, the units and the training cycle. Picking an app language reloads the page, so the tutorial remembers in the
  `sessionStorage` to go on at the languages. The end-to-end tests skip the tutorial of their new users with
  `skipTutorial` of `e2e/helpers.ts`, `tutorial.spec.ts` checks that it's shown once.
- Every 401 of a request (except the login) ends the session (`onUnauthorized` in the client).
- Email verification: the "Check your email" screen keeps the password of the sign up or login and logs in by itself
  once the email is verified (`useLoginWhenVerified`: when the page is shown again and every 30 seconds, stops after
  a wrong password). The emailed link opens `/verify-email?user_id=...&token=...` (`VerifyEmailView`): a button sends
  it, since email link scanners open links too. A new account is logged in by the server and opens `/home`, other
  tabs follow through the stored session. The "Check your email" screen also takes the 6-digit code of the email
  (`useVerifyEmailCode`, POST /auth/verify-email/code), sent as soon as all digits are typed or pasted; it logs in
  like the link.
- Password reset: the "Forgot password?" screen of /auth calls `forgotPassword(email)` (POST /auth/forgot-password),
  which always answers with the same message. The emailed link opens `/reset-password?token=...`
  (`ResetPasswordView`): the new password ends every session of the account, a signed-in user whose session ended is
  signed out. There is no OAuth login yet (only stubs in the backend).
- Both links open the iOS app instead if it is installed: the `applinks` of `app/.well-known/apple-app-site-association`
  list exactly these two paths, every other page stays in the browser.
- The web client logs in as `client: "web"` (`AUTH_CLIENT`), which the backend only records (`uses_web`). Every client
  gets the same session lifetime: at least 30 days and at most 2 years, in between valid while the API was used within
  7 days (the browser keeps the cookie at most 400 days), see backend `SESSION_*`. Expired sessions show the login
  again, local data is kept.

## Backend proxy

The browser only talks to the web app's origin. `src/proxy.ts` (Next 16 proxy, the former middleware, Node.js runtime)
forwards `/api/:path*` to `BACKEND_URL/:path*` (`/api/v1/users/me` → `$BACKEND_URL/v1/users/me`) with
`forwardToBackend()` of `lib/backend-proxy.ts`: it sends the request itself with `fetch` (method, headers incl. the
session cookie, `x-forwarded-host`, the body: JSON or multipart up to `proxyClientMaxBodySize` = 20 MiB, what the reverse proxy lets
through in production; the backend takes images up to 20 MiB) and returns the backend's response unchanged (status, headers, every Set-Cookie, streamed
body). Hop-by-hop headers, `host` and `Expect` aren't forwarded, and neither are the forwarding headers a client can
fake (`Forwarded`, `X-Real-IP`, `X-Forwarded-*`): `x-forwarded-host` is set from `Host`, and `X-Forwarded-For` (the
backend's rate limits and login IP use it) only from trusted reverse proxies: `TRUSTED_PROXY_HOPS` (default 0) keeps
the last N entries of the incoming X-Forwarded-For (and passes their `X-Forwarded-Proto`); with 0 none is sent, since
Next.js 16 gives the proxy no client address of its own (it only sets `x-forwarded-for` to the socket address when the
client sent none, `??=`, so a client's value can't be told apart). **Deployment rule:** `TRUSTED_PROXY_HOPS` is the
number of proxies in front of the web server that append to X-Forwarded-For, and the web port must only be reachable
through them. Production (docker-compose.prod.yml) has two, Cloudflare and Traefik: the header arrives as
"<anything the client sent>, <client>, <Cloudflare>" and `TRUSTED_PROXY_HOPS=2` forwards the last two. The backend
then reads it from the right and skips the proxies it trusts (uvicorn's `FORWARDED_ALLOW_IPS`: the reverse proxy, the
compose network and Cloudflare), so the first address it doesn't trust is the client. A request that skipped Cloudflare
gets its header replaced by Traefik and arrives as "<client>" alone, which works with the same setting. Without it the
backend sees every web user with the web server's address (one rate limit for all). A backend that can't be reached is answered with 502,
one whose response hasn't started after 95 s (`BACKEND_TIMEOUT_MS`; Cloudflare gives up after 100 s) with 504, both
with a JSON `detail` the client shows. A response that has started isn't limited: the answers of the Gym-AI are
streamed as server-sent events (`POST /ai/conversations/{id}/messages/stream`, read with `sendForEvents()` of
`lib/api/client.ts` and `lib/api/sse.ts`) and can take minutes. The backend sends them with
`Cache-Control: no-transform`, so nothing on the way compresses and thereby buffers them. It doesn't use `NextResponse.rewrite(external URL)`: Next.js adds the header
`x-middleware-rewrite` with the rewritten (internal backend) URL to every such response and has no option to leave it
out. `BACKEND_URL` is read per request, so the production image is built without it and gets it at runtime, e.g.
`BACKEND_URL=http://backend:5000` on the web service of docker-compose.prod.yml (default `http://localhost:5000`).
Next.js answers `/api/...` with a trailing slash with a 308 to the path without it before the proxy runs (the API
paths have none).
`next dev` also accepts `http://<name>.localhost:<port>` (`allowedDevOrigins`) to keep the cookies of several local
servers apart (cookies of `localhost` are shared across ports).

## PWA (installable, opens and navigates offline)

- `public/manifest.webmanifest` (name, icons incl. maskable ones made from `assets/Icon`, standalone, start `/home`),
  linked by the root layout. On Android, Chrome's `beforeinstallprompt` is kept by `lib/pwa/install-prompt.ts` and the
  settings show "Install App" while it can be installed.
- The service worker `public/sw.js` is generated by `scripts/generate-sw.mjs` after `next build` (gitignored, part of
  `npm run build`, so the Docker build copies it with `public/`): the precache manifest, `scripts/sw/routes.mjs`, the
  bundle of `src/lib/pwa/sw-background.ts` (made with rolldown, the global `gym2Background`: Dexie and the sync engine
  for the [background upload](#background-upload-libpwabackground-syncts-libsyncbackground-pushts), ~160 kB) and
  `scripts/sw/worker.js`. Only production builds register it (`lib/pwa/service-worker.ts`, from the AppShell);
  `next dev` has none.
- Install: precaches every file of `.next/static` (the JS/CSS of all routes, without source maps), `public/` except
  `images/` and the HTML of every page. A dynamic route (`/workout/schemes/[schemeId]`) is precached once as a template
  rendered with a placeholder (`/workout/schemes/__gym2_param_schemeId__`); offline, `/workout/schemes/<id>` is answered
  with the template and the placeholder replaced in the HTML and its RSC payload, so `useParams()` works (values of
  `[A-Za-z0-9._~%-]` only; catch-all routes aren't supported). Routes with `generateStaticParams` are precached page by
  page. `public/images` (11 MB of body images) is cached in the background after the start and on use. Hashed
  `/_next/static` files are copied from the previous version's cache instead of downloaded again. All ~50 pages are
  requested at once, which CrowdSec on the reverse proxy would ban as a crawl
  (`crowdsecurity/http-crawl-non_statics`: more than 40 different paths faster than one every 0.5 s). The proxy
  doesn't count successful page and API loads of the app (homeserver-infra,
  `reverse-proxy-vm/crowdsec/parsers/s02-enrich/gym2-app-requests-whitelist.yaml`): a proxy without that rule bans
  users after every deployment.
- Prefetching: a `<Link>` prefetches its page as soon as it scrolls into view, one request per link. The links of list
  rows (exercises of the stats, past workouts, workout schemes, chats, AI conversations, the public exercises) have
  `prefetch={false}`. Their pages are dynamic and there is no `loading.tsx`, so a prefetch only loads the shared
  layout, and the page data isn't kept (`staleTimes.dynamic` is 0): the tap requests it again anyway. Offline the tap
  falls back to the precache as usual. A long list would otherwise send dozens of useless requests (on the public
  exercises each one a render from the backend). Keep it off for new lists.
- Fetch: never handles `/api/*` (no API response is cached by the worker), except the stored images
  (`/api/v1/images/<hash>`): an image never changes under its hash, so they're kept in the cache `gym2-images`, cache
  first, also offline and across deployments. A changed image of an exercise, user or chat has a new hash and is loaded
  then. `lib/pwa/image-cache.ts` removes the images nothing in the database references after every pull (unreferenced
  ones only once they're older than 7 days, e.g. the images of public groups) and all of them on logout.
  Navigations: cache first, the precached page (or filled template) without asking the server, so a page opens at
  once on a bad connection and offline (also in an installed app on iOS, where the navigation preload is switched
  off: nothing waits for a request that fails offline). Only URLs that aren't a page of the app go to the network,
  offline → the precached 404. RSC requests of client-side navigations and prefetches (`RSC: 1`, `?_rsc=`) go to the
  network (the pages with an id in the URL are rendered on demand), but fail right away while the browser is offline
  and after 3 s (`PAGE_DATA_TIMEOUT_MS`) on a connection that doesn't answer: Next then falls back to a full
  navigation, which the worker answers from the precache at once (instead of waiting until the browser gives up, ~20 s
  and more on one bar). Precached files are served cache first. `e2e/offline.spec.ts` opens the dynamic pages offline (production build only).
- Updates: a deployment is a new `sw.js` (version hash of the build). The browser finds it on navigations, the app also
  checks when it comes back to the foreground (at most every 30 min). The new worker installs and waits, the app shows
  "Update available" (once a day, shared with the Deprecation notice); "Update" (also on the 410 screen) lets it take
  over (`SKIP_WAITING`) and reloads every tab. After "Later" it takes over once every tab of the app is closed. The local
  database is never touched, unpushed changes are pushed by the next sync.
- New routes need nothing: the generator reads `.next/app-path-routes-manifest.json` and the prerender manifest.
- The background bundle runs without a page: everything `sw-background.ts` imports may only use window, document or
  localStorage inside functions that the upload doesn't call (or in a try/catch, like the lease lock and the update
  notice), never at the top level.
- Running the production build locally: `npm run build`, copy `.next/static` to `.next/standalone/.next/static` and
  `public` to `.next/standalone/public` (like infra/web.Dockerfile), then
  `PORT=3106 BACKEND_URL=http://localhost:5000 node .next/standalone/server.js`. Service workers need a secure
  context: `localhost` and `*.localhost` count as one. The built-in browser of the Claude desktop app doesn't register
  service workers at all; verify the offline mode in Chrome.

## Background upload (`lib/pwa/background-sync.ts`, `lib/sync/background-push.ts`)

Not on iOS (the app keeps running there). Uploads the local changes from the service worker once the browser has a
connection, also when no page of the app is open, e.g. after a workout finished offline and the app closed. Uses
Background Sync (Chrome, Edge, Samsung Internet on Android and desktop; `isBackgroundPushSupported()`, Safari and
Firefox wait for the next start as before).

- The page: `useBackgroundPush` of the SyncRunner registers a one-off sync `gym2-push-<userId>`
  (`requestBackgroundPush`) when the page is hidden while `useUnpushedChangeCount()` is above 0, also while the session
  is restoring (opened offline). Not on every change: online the page pushes 3 s later itself. The browser fires the
  sync right away when it is online (the page's flushed sync and the worker then take turns on the lock, the second
  finds nothing to push) and otherwise once it has a connection.
- The worker (`sync` in worker.js): `backgroundPush(userId)` opens `gym2-user-<id>` itself (only if it exists,
  `Dexie.exists`: a logout deleted it), does nothing without unpushed changes, checks the cookie's account with GET
  /users/me like the session before a sync (the id and `accountCreatedAt`, otherwise `otherAccount`; a 401 is
  `sessionEnded`, a 410 `updateRequired`) and then runs `SyncService.pushPendingChanges()` with the sync lock of the
  tabs (`syncLockName`), so it never runs at the same time as a tab's sync. It only pushes: it pulls only when a sync
  time is missing, like any push. A failed push (offline, server error) rejects, and the browser fires the sync
  again later (Chrome: twice more, after ~5 and ~15 minutes); after the last try the changes wait for the next start.
- Rejected changes: the worker has no alert, so it keeps the messages in the meta value `backgroundRejectedChanges`.
  The engine takes them (`takeBackgroundRejectedChanges`) when it starts and when the page becomes visible and shows
  them in the "Not saved" alert (`SyncService.showRejectedChanges`).
- The pages see the uploaded rows through Dexie's live queries (Dexie tells the other contexts of the origin about
  every change, the worker included).

## Push notifications (`lib/pwa/push.ts`, PushService.swift)

New messages, friend requests, groups the user was added to and friends who are working out, sent by the backend's push worker through Web Push
(VAPID, see backend ARCHITECTURE.md). The same payload as for APNs: `kind`, `title`, `body`, `badge` (the unread
messages), `thread` (`chat-<id>` or `friends`) and `chat_id`, `message_id` or `user_id`.

- Needs the service worker, so only production builds have them (`isPushSupported()`; `next dev` shows "can't show
  notifications"). Safari on iOS only has the Push API in the app added to the home screen.
- Turned on and off in the settings (`NotificationsSection`): browsers only ask for the permission after a click, so
  unlike the iOS app nothing asks by itself. `enablePush()` asks (before anything else is awaited, Safari only asks
  during the click), subscribes with the key of `GET /push/vapid-public-key` and registers the subscription
  (`PUT /users/me/push-subscription`, with the browser's IANA time zone, the user's "today" for the notifications of
  friends' workouts), `disablePush()` removes it on the server and unsubscribes. A blocked permission can only be
  changed in the browser.
- Which notifications the user gets (friend requests, chat messages, friends working out) are switches below it, and
  whether the friends are told when the user works out is one in `PrivacySection`. They are settings of the current
  user (`notifyFriendRequests`, `notifyMessages`, `notifyFriendWorkouts`, `shareWorkouts` of `User`, set with
  `lib/repo/user.ts`, pushed with the other settings, for all devices). Null until the server sent them, on then, and
  not sent while unknown.
- `components/shell/PushNotifications.tsx` (while signed in): `refreshPush()` registers the subscription again once
  the session is confirmed, once per page load (again if the time zone changed), since the backend removes the ones
  that didn't register for 60 days.
  The registration belongs to the session: a logout removes it on the server, the AppShell then closes the user's
  notifications and clears the badge (`resetPush()`). It also keeps the badge of the installed app at the unread
  messages of all chats (`useUnreadMessageCount`, like the backend counts them) and opens the URL of a clicked
  notification.
- The service worker (`scripts/sw/worker.js`, tested by `lib/pwa/sw-push.test.ts`): `push` shows the notification with
  the thread as its tag (a newer one of the same chat replaces the older one) and sets the badge. Every push has to show
  a notification, browsers end the subscription otherwise, so one of the chat that is open in the focused window is
  closed right away instead of not shown. `notificationclick` focuses a window of the app and sends it `OPEN_URL`
  (`/chat/<id>`, `/chat/friends`, `/home` for a friend working out or `/chat`), which navigates with the router, or
  opens a new window.
- An open chat closes its notifications (`closeChatNotifications`, `use-chat-conversation.ts`).
- Muting a chat (`MuteSection` of the chat info and the profile, `setChatMuted` of `lib/chat/actions.ts`): `PUT/DELETE
  /chats/{id}/mute`, stored right away in `Chat.muted` and undone if the server refuses it. Every pull of the chats
  replaces it with the server's `mutedChatIds` (`storeMutedChatsIn`). The chat list shows a muted chat with a crossed
  out bell.
- Not covered by tests: a real push service. To try them, run the production build locally (see "PWA") against a
  backend and push worker with `VAPID_PRIVATE_KEY` (infra/README.md), in Chrome or Firefox.

## Security headers (`next.config.ts`)

Every page and file except `/api/*` gets a Content-Security-Policy, a Permissions-Policy and `X-Frame-Options: DENY`.
The CSP only allows the app's own origin (plus `blob:`/`data:` images for photo previews and the muscle masks) and
forbids framing. Scripts and styles need `'unsafe-inline'` (the inlined page data of Next.js, the theme and color
scripts, style attributes); `next dev` also allows `'unsafe-eval'` and `ws:`. A feature that loads something from
another origin (a font, an analytics script, an external image) needs its directive extended, otherwise the browser
blocks it and logs a CSP error. The Permissions-Policy switches off what the app doesn't use and keeps the screen wake
lock of the running workout and the camera of the QR code scanner. HSTS, `X-Content-Type-Options` and `Referrer-Policy` are set for every host by the
reverse proxy (homeserver-infra, `security-headers`), the backend sets its own CSP on the API responses
(`SecurityHeadersMiddleware` in backend/app/main.py).

## Third-party licenses (`/licenses`)

The licenses of MIT, ISC, Apache-2.0 and the others require their texts and notices to be passed on with the code, and
the JavaScript bundle is passed on to every browser (the minifier removes the license comments). `/licenses` lists the
packages with their license files, linked from the settings (About the Developer) and the footer of the landing page.
`scripts/generate-licenses.mjs` writes `components/legal/third-party-licenses.json` from package-lock.json and
node_modules: the dependencies of package.json, tailwindcss (its preflight is part of the CSS) and what they depend
on, without optional and peer dependencies (server-only platform binaries such as sharp and SWC). It runs before
`next build`. Run `npm run licenses` after changing dependencies and commit the file, since typecheck and the tests
run without a build. Web only: the iOS app uses no third-party packages. Like the other open routes, the page is a
server component and has `X-Robots-Tag: noindex`.

## Search engines and crawlers (`lib/site.ts`)

Only the open routes are meant for search engines: `/`, `/exercises`, `/privacy` and `/tos` (`INDEXED_ROUTES`) and
the page of every public exercise. They are server components with a title, a description and a canonical URL
(`metadataBase` = `SITE_URL` in the root layout), and they are the only entries of `/sitemap.xml` (app/sitemap.ts,
which loads the exercises from the backend and lists only the other pages if it can't). `/robots.txt` (app/robots.ts) allows every crawler, search
engines and AI crawlers alike, and only disallows `/api/`. Every other page gets `X-Robots-Tag: noindex`
(next.config.ts), since it needs an account and is empty for a crawler; it is deliberately not disallowed in
robots.txt, because a crawler that may not fetch a page never sees the header. A new public page needs an entry in
`INDEXED_ROUTES`, an exception in that header's `source` and its own `alternates.canonical`.

The landing page also has the Smart App Banner of Safari (`itunes` metadata, the App Store ID of the iOS app), the
structured data of the app as JSON-LD (`WebApplication`), and links to the App Store in the hero and the footer.
`app/opengraph-image.tsx` (and `app/[lang]/` in the other languages) renders the 1200×630 link preview at build time for every route, `public/llms.txt` describes
the app in Markdown for AI assistants. Keep the texts of llms.txt in line with the landing page.

## Public exercise library (`/exercises`, `lib/public-exercises.ts`)

The verified exercises for everyone, signed in or not, and for search engines, linked from the header and the footer of
the landing page, in German at `/de/exercises`, in Spanish at `/es/exercises`, in French at `/fr/exercises`, in Arabic at `/ar/exercises` (see "Languages"). The pages load `GET /v1/public/exercises?language=`
on the server, directly from `BACKEND_URL` (not through the proxy), cached by Next.js for 5 minutes per language. The
slug has the name in the language (`/de/exercises/12-kniebeuge`). They render per request (`connection()`), since `next build` has no backend.
`/exercises` is the exercise library of the app (`ExerciseCatalog`: search, filter chips, letters) with a link per
row, `/exercises/<id>-<name>` is its detail (`ExerciseDetailContent`); a slug with an old name is redirected to the
current one (308). Both have the header and the footer of the landing page (`PublicPage`), so the page scrolls as a
whole and the search and the chips stick to its top (`pageScroll`), unlike in the app. Both components only
get their data as props, the app wraps them with the local database
(`ExerciseBrowser`, `ExerciseDetail`). The images come from `GET /v1/public/images/<hash>` (`publicImageUrl`), which
only serves images of verified exercises; the muscles use the bundled images, since the server's need a login. The
service worker doesn't precache these pages (`ONLINE_ONLY_PAGES` of scripts/generate-sw.mjs).

## Appearance (`lib/theme.ts`, AppTheme.swift)

Light, dark or system, per device in `localStorage["appTheme"]` (`useAppTheme()`), applied as `<html data-theme>` by
an inline script before the first paint and by the AppShell. `globals.css` switches the tokens and redefines Tailwind's
`dark:` variant with it, so use `dark:` (not `@media (prefers-color-scheme)`) for dark styles. Tokens: `bg-background`,
`text-foreground`, `text-app` / `bg-app` (the app color), `bg-grouped` and `bg-cell` (the background of a Form and its
cells; a sheet makes both lighter in the dark appearance like iOS), `text-secondary-label`, `bg-field`,
`border-separator`, `bg-bar` and `text-tab-inactive`; the `card` utility for cards.

Dates and numbers are formatted with `appLocale()` of `lib/domain/format.ts`: the language of the app with the region
of the browser (`en-CH` for English in a browser in `de-CH`, `de-CH` for German), like `Locale.current` on iOS.

## Languages (`lib/i18n`, Localizable.xcstrings)

The app is in English, German, Spanish, French and Arabic, like the iOS app. Every text the user sees is written in English as a tagged
template, `` t`Remove ${username} from the group?` ``, the web's `String(localized:)`. Its key is the key of the iOS
String Catalog (`"Remove %@ from the group?"`, a value is `%@`, a `%` of the text `%%`), so both apps share the
translations:

- `messages/ios.json` is generated from `ios/Gym 2.0/Resources/Localizable.xcstrings` by `npm run messages`. Run it
  after the catalog changed and commit the file (the Docker build has no `ios/` folder).
- `messages/web.json` has the texts only the web app has, and the English plural forms of keys iOS only pluralizes in
  the translations.
- A number value picks the plural form of the translation (`` t`${count} sets` `` is "1 set" / "3 sets"), so write one
  text with the count instead of `count === 1 ? ... : ...`. Numbers are formatted for the language (`1’000`).
- Write a sentence as one text: no `t` parts joined with `+`, no words like "workout scheme" put into a sentence (German
  articles depend on the noun), no `.toLowerCase()` of a translated text. A link or bold part of a sentence uses the
  Markdown of the iOS key with `LinkedText` / `BoldText` of `components/ui/LinkedText.tsx`.
- Values that are stored or compared (sort options, the CSV columns, the IndexedDB schema) stay English, with a
  function for their title (`criteriaTitle`, `exerciseStatsSortTitle`). Log messages stay English.
- The names of the equipment, muscle groups and muscles come translated from the server: never compare `name`, compare
  `englishNameOf(item)` (e.g. "Barbell" for the plate calculator, the bundled muscle images). An import finds an
  exercise by its name in every language (`otherLanguageNames`).
- To add a language, translate the legal pages (`components/legal/legal-routes.tsx`) and add it to `LANGUAGES`,
  `LANGUAGE_NAMES` (`lib/i18n/index.ts`), `OPEN_GRAPH_LOCALES`, `LANGUAGES` of `scripts/generate-messages.mjs`,
  `messages/web.json` and the manifest, and to the iOS catalog, the backend and the mailserver
  (`backend/ARCHITECTURE.md`).
- Arabic is written from right to left (`languageDirection`, `<html dir>`, set together with `lang`). Use the logical
  classes (`ms-`, `pe-`, `inset-s-`, `text-start`, not `ml-`, `pr-`, `left-`, `text-left`), `rtl:-scale-x-100` for
  arrows and chevrons, and `inlineSign()` for swipes and `scrollLeft`. Its numbers always have the digits 0-9
  (`localeOf`), typed ones go through `withLatinDigits`. The link preview image is English, `ImageResponse` can't join
  Arabic letters.
- `i18n.test.ts` fails for a text of the sources without a translation in every language and for a translation with other values
  than its key.
- The errors of the API are shown by their `reason` (`lib/api/error-reasons.ts`, the backend's `ErrorReason`), the
  English `detail` only for a reason the app doesn't know. `error-reasons.test.ts` fails for a reason of
  `backend/app/core/errors.py` without a text.

The language is decided once per page load (`appLanguage()`): the one picked in the settings (Appearance → Language,
per device in `localStorage["gym2.language"]`), otherwise the first language of the browser the app has, otherwise
English. Picking one reloads the page, like iOS restarts an app whose language changed, so texts computed once (e.g.
constants of a module) never mix two languages. Who is signed in from before the app was translated keeps English
after the update: the first page load stores it as the picked language (`KEEP_ENGLISH_SCRIPT` in the root layout, once
per device). `<html lang>` is set by an inline script before the first paint and by
the AppShell; the server sends the language of the URL (`components/shell/Html.tsx`), English for the pages in the app
language. The server sends the push notifications and emails in it: the signup sends `appLanguage()`, and every
pull of the user updates `user.language` when it differs (`UserSync.updateLanguage`). Settings → Language has the app
language (stored on the device) and the exercise language, the user's `dataLanguage` on the server like the other
settings: the language of the exercises, muscles and equipment the server delivers. Changing it syncs right away, the
exercises are then loaded again in it (`ExerciseSync`).

The landing page, the public exercise library, the legal pages and the licenses are rendered on the server for crawlers,
so their language is in the URL instead: English without a prefix (`/`, `/exercises/...`), the other languages of
`TRANSLATED_LANGUAGES` below theirs (`/de`, `/es/exercises/...`, `/fr/privacy`, `app/[lang]`). `pageLanguageOf` gives the language of such a page, which the
`<html lang>` script and the AppShell use instead of the app language. Their texts:

- The landing page has server components (only the `LanguageMenu` in its header isn't), they take the `language` and
  use `const t = translator(language)`.
- The exercise library uses the components of the app, which take their texts from `useT()` (`lib/i18n/page-language.tsx`):
  `t` in the language of the `PageLanguage` around them, in the app language without one. A helper with texts that
  these components call takes the `t` to use (`exerciseCountText(count, t)`, `setMetricNames(t)`), a constant of texts
  computed once (`SET_METRIC_NAMES`) only fits the app. So a German browser gets the English `/exercises` in English,
  the server and the browser render the same.
- Each page lists the others as alternates (hreflang, `languageAlternates`), like the sitemap, and has a globe in its
  header to switch between them (`LanguageMenu`), whose links are in the HTML of the server while it is closed too.
  Nobody is redirected by the language of the browser.
- The privacy policy and the terms of use have a component per language (`PrivacyPolicy.tsx`, `PrivacyPolicy.de.tsx`,
  ...), not `t` texts. Only the English version is binding, `LegalPage` says so at the top of the others with a link to
  it. Change the translations together with the English text: `translations.test.tsx` fails when their sections,
  paragraphs, links or numbers differ. A correction of only a translation needs no new `LAST_UPDATED`.
- The licenses (`ThirdPartyLicenses.tsx`) use `t`, the license texts themselves stay as they were published.
- The web app links these pages in the app language (`localizedPath(TERMS_ROUTE, appLanguage())`), the iOS app
  too (`AppLanguage.webPage` and the URLs in the translations of the String Catalog).

The pages of the emailed links (`/verify-email`, `/reset-password`) are in the app language, which only the browser
knows, so they are only rendered there.

## API layer (`lib/api`)

- Same-origin paths: `API_BASE_PATH = "/api/v1"`. The API version is the path prefix, like the iOS base URL
  `https://api.gym2.app/v1` (there is no version header). The routes are REST style: plural resource nouns in
  kebab-case and the HTTP method as the verb (`GET /workouts`, `GET /workouts/delta`, `POST /workouts`,
  `PATCH /workouts/{id}`, `DELETE /workout-exercises/{id}`, `POST /workout-schemes/{id}/performances`,
  `POST /chats/{id}/messages`, `PUT /chats/{id}/read-marker`, `GET /users/me/friends`, ...). Each service file lists
  its routes, `services/services.test.ts` checks the method and path of every request. `credentials: "include"`, `cache: "no-store"`, 30 s timeout
  (AI send: 100 s, health: 5 s).
- JSON bodies are converted: requests camelCase → snake_case with null/undefined properties left out (Swift's
  Encodable omits nil; the update endpoints reject explicit nulls), responses snake_case → camelCase. DTOs therefore
  use the Swift names (`clientUuid`, `exerciseId`, ...), except `ChatDTO.groupChat` / `ChatDTO.public` (wire names).
  DTO dates are ISO strings, `lib/api/mapping.ts` turns them into `Date` (`parseServerDate`).
- Multipart endpoints (exercise create/update, group chat create/update, send message, profile image) are built with
  `formData()`: lists as repeated fields, booleans "true"/"false". Uploads are `ImageUpload { data: Blob, filename, mimeType }`,
  `detectImageUpload(blob)` detects JPEG/PNG/WebP/HEIC like `ImageUpload(detecting:)`.
- Errors: `ApiError` with `kind` `"transport" | "unauthorized" | "server" | "updateRequired" | "decoding" | "invalidResponse"`,
  `status`, `code` (backend error class, e.g. `"ExerciseNotFoundError"`) and a user-facing `message`.
  `isRejection(error)`: 4xx except 408/429 (the sync drops/rolls back such changes instead of retrying).
- Images: `imageUrl(hash)` → `/api/v1/images/<hash>` usable as `<img src>` (cookie sent, immutable cache);
  `imageApi.imageData(hash)` for processing (in-memory cache).
- Services (all return promises of DTOs):
  - `exerciseApi`: `all, changes(syncTime), create(draft, image?), update(id, draft, image?), delete(id), setLike(id, like), setNote(id, note), equipment, muscleGroups, muscles`
  - `workoutApi`: `all, changes, create(newWorkout), update(id, update), delete, deleteExercise(id)`. A workout is
    finished or continued with `update` and `inProgress`. `update` (PATCH /workouts/{id}) also creates and updates the
    workout's exercises: `update.exerciseChanges` is a list of `{ op: "create", ...draft }` and
    `{ op: "update", id, ...fields }` that the server applies in order after the workout fields, in one transaction
    (if one fails, nothing is saved). It returns the whole workout, created exercises are found by their client UUID.
    Workout exercises are deleted separately (DELETE /workout-exercises/{id}).
  - `workoutSchemeApi`: `all, changes, create, update, markPerformed(id), delete`
  - `userApi`: `me, user(id), lookup(username), updateProfile, updateProfileImage(image), changeUsername, changePassword, changeEmail, deleteAccount, dataTakeout`
  - `friendApi`: `friends, removeFriend, friendRequests, sentFriendRequests, sendFriendRequest, answerFriendRequest(senderId, accept), deleteFriendRequest, blockedUsers, block(userId), unblock`
  - `reportApi`: `report({ reportedUserId | reportedChatId | reportedMessageId }, reason)`
  - `chatApi`: `all, changes, createDirectChat(userId), createGroupChat(name, memberIds, isPublic?, image?), updateGroupChat(id, name?, image?), addMembers, removeMember(userId, chatId), deleteChat, setPublic(isPublic, chatId), publicChats, join, sendMessage(chatId, { text?, image?, location?, clientUuid? }), deleteMessage(messageId), markRead(chatId, messageId)`
  - `aiApi` (server-only data, no local tables): `conversations, conversation(id), createConversation(title?), renameConversation, deleteConversation, send(content, conversationId, clientUuid?)`
  - `authApi` (use `lib/auth` instead)
- Mapping (`mapping.ts`, pure, tested): `exerciseFromDTO, exerciseDraft, workoutExerciseDraft, workoutExerciseUpdateRequest,
  newWorkoutRequest, workoutUpdateRequest, workoutExerciseFromDTO, applyWorkoutDTO (→ workout + rows to put + ids to delete),
  sortedSchemeExercises, newSchemeRequest, schemeUpdateRequest, applySchemeDTO, userFromDTO(dto, existing, includingSettings),
  profileUpdate, chatFromDTO, chatChanged, replaceChatMembers, messageFromDTO, muscleFromDTO, muscleGroupFromDTO,
  equipmentFromDTO, findMatching (server id first, client UUID second), serverName, clampDuration, parseServerDate`.

## Repo functions (`lib/repo`) — the write API

All run in one transaction on the current user's database and call `requestSync()` afterwards (unless noted).
They throw `DbNotOpenError` without a database and `NotFoundError` for an unknown id.

Exercises (`exercises.ts`, CreateExerciseView):
- `createExercise(input: ExerciseInput, pendingImages?)` → new unverified exercise (`created`); the images are uploaded by the sync in their order.
- `updateExercise(id, input, images?)` — changes a custom exercise; tracked metrics only while not in use; `images` (`{ imageUrls, pendingImages }`: the uploaded images to keep, then the new ones) undefined keeps the current ones.
- `setExerciseLike(id, like)` — true, false or null (neutral), also for verified exercises. Marked with `likePending` instead of `syncState`.
- `setExerciseNote(id, text)` — the note of the user (`exerciseNote`: trimmed, at most 256 code points, empty → null), also for verified exercises. Marked with `notePending`, nothing changes if the note stays the same. The detail view saves it 500 ms after the last keystroke, when leaving the field and when closing the view, and shows a note of the sync only while the field isn't focused.
- `deleteExercise(id)` — deletes, records the pending deletion, removes it from schemes. UI only offers it while `useExerciseInUse` is false.

Workouts (`workouts.ts`):
- `getWorkoutsInProgress()` — newest first; check it is empty before starting a workout (FreeWorkoutView guard).
- `startWorkout(name, exerciseIds)` → in-progress workout, one empty set per exercise (bodyweight as default weight for "Body"/"Pull Up Bar" equipment). Free workouts without name use `DEFAULT_FREE_WORKOUT_NAME`.
- `startWorkoutFromScheme(schemeId, name, exerciseIds)` — same + `markSchemePerformedIn`.
- `finishWorkout(id)` → `{ duration, deleted }` — duration = minutes since start, removes empty sets/exercises, deletes the workout if nothing is left (EndWorkoutView / `Workout.save`).
- `deleteWorkout(id)` — cancel a running or delete a past workout (pending deletion of the workout only).
- `continueWorkout(id)` → false if another workout is in progress (PastWorkoutDetailViewModel).
- `renameWorkout(id, name)` — trimmed, empty keeps the old name (EditPerformingWorkoutView).
- `setWorkoutPost(id, post)`, `removePost(workoutServerId)` — whether the friends see the workout in their feed, see "Posts".
- `saveEditedWorkout(draft)` — the "Save" of EditPastWorkoutView: stores the draft and marks only what changed, removed exercises are deleted.
- `addExercisesToWorkout(workoutId, exerciseIds)` — appended with one empty set each.
- `removeExerciseFromWorkout(workoutExerciseId)` — pending deletion, following indexes move up (not marked).
- `reorderWorkoutExercises(workoutId, orderedIds)` / `moveWorkoutExercise(workoutId, from, to)` — marks moved rows.
- `addSet(id)`, `removeLastSet(id)` (always keeps one set), `setSetValue(id, metric, entryIndex, value)` (stored units, reps/time rounded to integers, weights to two decimals, null removes the value), `setUnilateral(id, unilateral)` (converts entries).
- `importWorkouts(workouts: ImportedWorkout[])` — finished workouts from an import file (validation is the feature's job, see WorkoutFile.swift).

Schemes (`schemes.ts`):
- `createScheme(name, exerciseIds)`, `updateScheme(id, name, exerciseIds)` (replaces the list), `deleteScheme(id)`,
  `markSchemePerformedIn(db, id)` (inside a transaction: lastPerformed now + pending scheme performance; not a `syncState` change).

User (`user.ts`, UserSettings.swift):
- `setBodyweight(kg)` (two decimals), `setWeightUnit(unit)`, `setDistanceUnit(unit)`, `setTrainingCycleDays(days)` (clamped to 1–14), `setSchemeColor(hex)`, `setAutoPost(isOn)`, `setTutorialSeen()` — only if changed; no-op before the first sync loaded the current user.
- After online actions (no sync request): `storeUser(dto, flags?)`, `updateStoredUser(serverId, changes)`.
- `DEFAULT_SCHEME_COLOR`, `isHexColor`, `currentUserIn(db)`.

Chats (`chats.ts`, ChatSync.swift):
- `setChatInput(chatId, text)` (local draft, no sync), `queueChatInput(chatId)` → UUID (marks the input as sent; the sync engine sends it with that UUID until accepted). Features send with `sendChatMessage` of lib/sync instead.
- `queueChatLocation(chatId, latitude, longitude)` → UUID (`Chat.pendingLatitude`, `pendingLongitude`, `pendingLocationUUID`: one position per chat, sent like a queued input). Features send with `sendChatLocation` of lib/sync instead.
- `storeChat(dto)` / `storeChatIn(db, dto)` — upsert metadata, replace changed members, add new messages (pulls). After a create/join/update use `storeChatAndMembers` of lib/sync, which also loads new members.
- `deleteChatLocally(chatId)`, `removeChatMemberLocally(chatId, userId)` — after the online leave/delete/remove.

Settings and stats (`settings-feature.ts`, `stats-feature.ts`): `uploadProfileImage(userId, image)`,
`changeUsername(userId, username)`; `exerciseHistory(db, exerciseId)` / `useExerciseHistory`,
`workoutRecords(db, workoutId)` / `useWorkoutRecords` (the records as of a past workout),
`planImportOfWorkoutFile(file)` and `planLegacyImportOfWorkoutFile(file)` (with `importWorkouts` of workouts.ts).

Writing your own: use `write((db) => [tables...], async (db) => { ... })`. **Inside a transaction only await Dexie
calls** or async helpers that await a Dexie call before returning; awaiting anything else (fetch, timers, an async
function that does no database work) loses the transaction and throws `PrematureCommitError`. A helper that may skip
all work returns `Dexie.Promise.resolve()` (see `addPendingDeletion`).

## Hooks (`lib/repo/hooks.ts`) — the read API

Every hook returns `undefined` while loading (render nothing or a placeholder), `null` for "not found" where noted.
They re-render on every change of the data they read (also from the sync or another tab).

- `useDbQuery(query, deps)` — build your own live query on the current database.
- Exercises: `useExercises()` (by name), `useExerciseMap()` (by local id), `useExercise(id)`, `useExerciseInUse(id)`.
- Reference data: `useMuscles()`, `useMuscleGroups()`, `useEquipment()` (by name), `useReferenceData()` (maps by server id).
- Workouts: `useFinishedWorkouts()` (with exercises, for stats),
  `useWorkoutsInProgress()`, `useWorkout(id)` (`WorkoutWithExercises`: sorted `workoutExercises`, each with `exercise`).
- Schemes: `useSchemes()` (by name, with ordered `exercises`), `useScheme(id)`.
- Users: `useCurrentUser()` (null before the first sync), `useUserSettings()` (`bodyweight, weightUnit, distanceUnit, trainingCycleDays, schemeColor, notifyFriendRequests, notifyMessages, notifyFriendWorkouts, shareWorkouts, autoPost, isAvailable`),
  `useUsersById()`, `useFriends()`, `useBlockedUsers()`.
- Chats: `useChat(id)`, `useChatMessages(id)`,
  `useChatList(currentUserId)` (visible chats with unread counts), `useChatIds()`, `useCurrentUserId()` (stored user, else the session's).
- Plain reads for non-React code: `lib/repo/queries.ts` (`finishedWorkouts(db)`, `workoutWithExercises(db, id)`, `referenceData(db)`, `hasUnpushedChanges(db)`, ...).
- Other stores: `useSession()`, `useDbState()`, `useDb()`, `useAppUpdate()`, `useOnline()`, `useSyncState()`,
  `useSyncProblems()`, `useRejectedChanges()` (lib/sync).

## Sync engine (`lib/sync`)

A port of `SyncService.swift`, `ChatSync.swift` and `UserSync.swift`, tested against an in-memory backend
(`testing/fake-server.ts`). `SyncService` only coordinates, the push and pull steps are in one module per entity:

```
lib/sync/
  sync-service.ts         SyncService: starts, coalesces and serializes the runs, the order of the steps, the status,
                          the chat sends and polls. Its public API is what engine.ts and the tests use.
  context.ts              SyncContext (what the handlers get from SyncService: db, api, ensureRunning, transaction,
                          report, status, syncAgain), SyncStoppedError, sameJSON, loadDelta, exercisesByServerId
  deletions.ts            pushDeletions(ctx, kinds): the pending deletions
  exercise-sync.ts        ExerciseSync: push (with the pending images, then the likes and notes), pull
  scheme-sync.ts          WorkoutSchemeSync: push, pushPerformances, pull
  plate-set-sync.ts       PlateSetSync (PlateSetSync.swift): push the own plate sets, pull all of them (no delta)
  workout-sync.ts         WorkoutSync: push (create, or one PATCH /workouts/{id} with the exercise changes), pull
  reference-data-sync.ts  pullReferenceData(ctx): muscles, muscle groups, equipment
  rejections.ts           didReject (rejected changes, rejectedCreates), deleteLocally (also used by the pulls)
  images.ts               comparing pending images, pruning the image cache after a pull
  chat-sync.ts            ChatSync (ChatSync.swift): chats, members, messages, queued inputs, read marks
  user-sync.ts            UserSync (UserSync.swift): current user, friends, blocked users, chat members, settings
  background-push.ts      backgroundPush(userId): the upload of the service worker, see "Background upload"
  engine.ts, registry.ts, state.ts, lock.ts, chat-polling.ts, SyncRunner.tsx, api.ts (SyncApi), log.ts
  testing/                fake-server.ts (FakeServer), harness.ts (setupSyncTest: db, server and service per test)
```

The tests of a handler run through `SyncService` (`exercise-sync.test.ts`, `scheme-sync.test.ts`,
`workout-sync.test.ts`), `sync-service.test.ts` covers the coordination (first sync, settings, chats, full pulls,
running, stopping, lock).

- **Running it**: `<SyncRunner>` (mounted by the AppShell) calls `startSyncEngine(db)` while the session is confirmed
  (`signedIn`, not `restoring`) and the database of that user is open, and stops it on logout or a user switch. It syncs on start, 3 s after the last
  local change (`requestSync()` of every repo write; pulls only if the last pull is older than 60 s), when the page
  becomes visible or the browser goes online (pull if older than 15 s), every 5 min while visible, and right away when
  the page is hidden with a sync scheduled. One sync at a time across tabs (`lock.ts`: Web Locks, a localStorage lease
  as fallback). Whether a pull is due is decided after taking the lock, with the last pull date in the database (meta
  `lastPullDate`), so tabs syncing on the same trigger (e.g. online) pull once. A 401 (session ended) or 410 (update required) stops it until it's started again.
- **Push order** like iOS: deletions of workout exercises, workouts, schemes; exercises (with the pending images after the
  kept uploaded ones, again without them if the images are rejected) and their changed likes and notes (`likePending`
  and `notePending`, one PUT or DELETE /exercises/{id}/like or /note each); deletions of exercises; schemes; scheme performances; workouts (create, or
  one PATCH /workouts/{id} with the workout fields if they changed and the changed exercises as `exerciseChanges` in
  local index order, none if nothing changed); plate sets (POST or PUT) and their deletions; settings (`profileUpdate`,
  with the server id of the selected plate set once it has one); queued chat messages (a sync, a poll and
  `sendChatMessage` all send them through one coalesced run, so a tab never sends the same message twice at once). **Pull**: reference
  data, exercises, schemes, workouts (the delta, everything for the first pull and after a rejection), plate sets (all of
  them, kept if the server has none, e.g. an older one), chats, users
  (current user, friends, blocked users, missing chat members). Rows with unpushed changes are never overwritten.
- **Rejections**: a change the server refuses (4xx except 408/429) isn't sent again. An update or deletion is replaced
  by the server's version with the next pull, a create stays local and is listed as a sync problem.
  Workout exercises whose exercise is gone (deleted on another device, `exerciseId` nullified by the pull) are removed
  before the workout is pushed (reported, the following ones move up), a 404 `ExerciseNotFoundError` of a workout
  push makes the same sync reload the exercises and push again (the batch is atomic, so none of that workout's
  changes were saved; the exercise's removal by the pull runs the sync once more without its rows). A workout exercise whose exercise has no server id is
  skipped (the other exercises and the workout are pushed, at their positions on the server); once the server rejected
  that exercise's create, the workout is listed in the sync problems (`blockedWorkouts`) until it can be pushed. Every rejection
  is reported once in `rejectedChanges` (rejected settings are replaced by the server's in the same sync, also one that
  doesn't pull), which the SyncRunner shows as the "Not saved" alert of MainView
  (`dismissRejectedChanges()` on OK). That includes a chat message the server rejected: it stays in the input field
  without its UUID.
- **State** (`state.ts`): `useSyncState()` → `{ state: "idle" | "syncing" | "failed", failureMessage, lastSyncDate,
  rejectedChanges, rejectedCreates, blockedWorkouts }`, `useSyncProblems()` (a failed sync on top, then the rejected
  creates and blocked workouts). The settings show it with `syncStatusLabel` (`lib/domain/sync-status.ts`): besides the
  "Up to date" / "Syncing…" / "Failed" of iOS also "Offline", "Connecting…" while the session isn't confirmed (the
  engine doesn't run then, its state stays idle) and "3 not uploaded" (`useUnpushedChangeCount()` of lib/repo/hooks,
  `countUnpushedChanges`: a workout counts once). The Sync page adds the count, a footer on when they're uploaded and
  the last sync date from the database (`useStoredLastSyncDate()`, also while the engine doesn't run).
- **For features** (`engine.ts`): `sync()` (also "Sync again"), `resync()` ("Resync everything": push, then load everything),
  `syncChats()`, `sendChatMessage(chatId)` (queues the input and sends it right away, resolves with the chat
  afterwards), `sendChatLocation(chatId, latitude, longitude)` (queued like a text, one per chat),
  `sendChatPhoto(chatId, upload, caption)` (throws, photos aren't kept offline), `markChatRead(chatId)`
  (one request per chat and message at a time, failures ignored), `storeChatAndMembers(dto)`.
- **Polling** (`chat-polling.ts`, no push updates yet): the SyncRunner polls `syncChats()` every 3 s on every `/chat`
  route except the AI chats `/chat/ai*` (ChatsView, `pollsChats`), an open chat calls `useChatPolling(OPEN_CHAT_POLL_INTERVAL_MS, { immediate: false })` (1 s, after
  marking it as read like ChatView). Only while the page is visible and the browser isn't offline (`canPollNow()`, also
  used by the friend request polls). A poll uses the chat delta; a delta that misses a
  chat loads all chats again at most every 30 s (`FULL_CHAT_RELOAD_INTERVAL_MS`, the backend allows 10 GET
  /chats per minute), in between the delta is applied without advancing its sync time.
- **Registry** (`registry.ts`): `requestSync()` and `pushPendingChanges(): Promise<boolean>` (used by `logout`).
  Until an engine registered, `requestSync()` does nothing and `pushPendingChanges()` resolves to
  whether the open database has nothing to push. lib/repo and lib/auth only depend on this file.

## Plate calculator (`components/workout/PlateCalculator.tsx`, PlateCalculatorPanel.swift)

In the workout in progress, a focused weight field of a barbell exercise (`useUsesBarbell`: the equipment "Barbell")
gets a "Plates" button in the keyboard accessory. It shows the panel above the buttons (`KeyboardAccessory`'s `above`),
with the plates for one side of the selected set (`useCurrentPlateSet()`) color coded and labeled, and for a weight
that can't be loaded a warning with "Use …", which enters the closest weight. The field keeps the focus, so the
keyboard stays open. Whether it's shown is kept for the other fields (`plate-calculator-store.ts`) until "Hide plates"
or its close button. The sets are chosen and edited under Settings → Barbell (`/settings/plate-sets`, the editor at
`/settings/plate-sets/new`, `/[id]` and `/[id]/duplicate`, which opens a new set filled in like another one, named "… 2" like a duplicated scheme); the repo functions are in `lib/repo/plate-sets.ts`, the
selection is `User.plateSetId` (a local id, pushed as the server id by the user sync).

## Chat

- Messages go through the sync engine like on iOS (`SyncService.sendMessage/sendPhoto/markRead/store`), see above.
- `lib/chat/actions.ts` (FriendActions.swift, ChatInfoView, NewGroupChatView, PublicGroupsView, BlockedUsersView):
  `sendFriendRequest`, `cancelFriendRequest`, `answerFriendRequest`, `removeFriend`,
  `blockUser(id, { profile? })`, `unblockUser`, `report(target, reason, block?)` (a user, group or message, blocking the
  user first for "Block and Report…"; the ReportDialog of components/chat asks for the reason and sends it),
  `openDirectChat`, `createGroupChat`, `updateGroupChat`, `setGroupPublic`, `addGroupMembers`, `removeGroupMember`,
  `leaveGroup`, `deleteChat`, `joinPublicGroup`, `deleteMessage`. Friend actions update the stored users right away and then call
  `sync()` (`FriendActions.didChange`), chat actions store the returned chat with `storeChatAndMembers`.
- Deleting a message: a long press (or right click) on a bubble opens its menu, "Copy" for text and "Delete for
  Everyone" for the own messages (`deleteMessage`: DELETE /chats/messages/{id}, a soft delete, then removed locally).
  The other devices remove it with their next delta, which delivers it with `deletedAt` set and without text or photo
  (`storeChatIn` removes it, or never stores it). A full reload (GET /chats, `storeChatIn(..., { complete: true })`)
  also removes the stored messages it doesn't contain anymore, e.g. ones deleted in the admin.
- Profiles of other users (UserProfileView.swift, `components/chat/profile`): `/chat/users/[userId]`, opened with a tap
  on a profile image (`ProfileIcon` with `href`) in the chats, friends and group members, and in place of the info of a
  direct chat. `?from=` says where it was opened from, for the back button (`lib/domain/user-profile.ts`). The stored user is
  combined with `GET /users/{id}`, whose `statsVisibility` says whether `GET /users/{id}/stats` can be requested: the
  running totals per day, never stored. A total opens `/chat/users/[userId]/stats/[metric]`, which draws it with the
  current user's own (`stats-comparison.ts`). Muting and deleting are only shown with a private chat. Who sees the own
  stats is `User.shareStats` (settings).
- The AI conversations are server-only (`aiApi`, `lib/domain/ai-chat.ts`, components/chat/AIChat.tsx).

## Posts (`components/home/feed`, FeedView.swift)

- The feed below Home shows the workouts the friends posted, or the own ones ("My posts"). It's only loaded online
  (`postApi`) and never stored, again whenever the page is shown and for the own posts after every sync.
- A workout is posted with `Workout.post`, which the sync pushes like the other fields. Null or missing means that it isn't
  known (rows stored before it), then it isn't sent, so that an old device doesn't take posts back.
- After a workout ended, `offerPost` (`components/workout/post-prompt.ts`) posts it with the setting `User.autoPost`,
  otherwise PostWorkoutPrompt asks once the celebration is over. "Never" is `gym2.asksToPost` in the localStorage of this
  device, the settings can turn the question on again.
- A past workout can be added to the feed or removed from it in the menu of its page (`PastWorkoutDetailScreen`).
- "Remove post" only changes the local workout. Until that is pushed the server still returns the post, so the feed leaves
  it out (`unpushedRemovedPostIds`).

## Shared UI components (`components/ui`)

One implementation each, used by every tab. Overlays render into the body (`Portal`) and lock the page scroll.

- Every modal overlay (Sheet, FullScreenCover, Alert, ActionSheet, PhotoViewer) puts `ref={modalRef}` on its root:
  while it is open the rest of the body is `inert` (not focusable or clickable, hidden from screen readers), the focus
  moves into it and returns when it closes.
- `ui/overlay.tsx`: `Sheet({ open, onClose, label?, title?, leading?, trailing?, grouped?, overCover? })` (`.sheet`: with
  a title or toolbar items it has the inline navigation bar and the children scroll, without them the children bring
  their own layout, e.g. ExercisesSheet; `overCover` for a sheet opened by a full screen cover, e.g. the muscle picker
  of CreateExercise; on phones the swipe down closes it, unless the touched content is scrolled down or `touch-none`,
  e.g. the handle of a reorderable row), `SheetButton` (toolbar button, `bold` for the confirmation), `FullScreenCover`
  (`grouped`),
  `useBackToClose(open, onClose)` (the back button of Android closes the topmost sheet: a history entry per open
  overlay), `afterOverlayClose(action)` (navigate only after a closing overlay removed its history entry), `useEscape`,
  `useBodyScrollLock`, `Portal`, `useIsClient`.
- `ui/Alert.tsx`: `Alert({ open, title, message?, buttons, onClose, children? })` (`.alert`: two buttons side by side
  with cancel left, more stacked with cancel last; buttons `{ label, role?: "cancel" | "destructive", isDefault?,
  disabled?, onSelect? }`, `onSelect` runs after it closed), `MessageAlert({ title, message | null, onClose })` (OK only),
  `PromptAlert` (with a text field, e.g. rename and the ReportDialog of components/chat).
- `ui/ActionSheet.tsx`: `ActionSheet({ open, title, message?, buttons, onClose })` (`.actionSheet` /
  `.confirmationDialog`, scrolls long lists, closed by Cancel, outside, Escape and back).
- `ui/ContextPreview.tsx`: `ContextPreview({ open, onClose, label, actions })` (ContextMenuPreview.swift: the children
  on a blurred background above a menu of `{ label, icon?, onSelect }` actions, a tap on the preview runs the first;
  the lift of the finger of the long press counts for nothing, the preview doesn't scroll), opened with
  `useLongPressMenu`. E.g. the recap of a past workout on a row of the history of an exercise in the workout in
  progress, above "Show workout" and "Use these sets" (`ExerciseHistoryCard` with `previewsWorkouts` and `onUseSets`,
  components/workout/PastWorkoutRecap.tsx).
- `ui/controls.tsx`: `Switch` (Toggle in the app color), `Spinner`
  (ProgressView); `ui/AppColorSegmentedPicker.tsx` (AppColorSegmentedPicker.swift); `ui/Page.tsx`: `Page`,
  `PageHeader` (the navigation bar of every screen, large or `inline` title, `back`, `leading`/`trailing` toolbar
  items; back pops with `goBack(router, parentHref)` of `lib/navigation.ts`: history back if the previous entry is the
  parent, otherwise the parent replaces the screen, so back never leaves the app; `onBack` is called instead, e.g. by
  `AddScheme` to ask before discarding the exercises);
  `ui/PrimaryButton.tsx`: `PrimaryButton` (PrimaryButtonStyle.swift: the filled main button of a screen in the app
  color, `isLoading` shows a spinner), `SecondaryButton` (the one below it), `primaryButtonClass` (e.g. for a link).
- The `card` utility of globals.css is `.cardBackground()` (CardBackground.swift): the rounded card on `bg-grouped`.
- `SetTable` (`{ workoutExercise, stopwatchWorkoutId?, limitsRows? }`, the stopwatch only in the performing workout,
  at most four rows that scroll there, all of them in a past workout) and `EditWorkoutExercise` read the units and
  reference data themselves; the set fields are `lib/domain/set-input.ts`.
- The workout in progress: `WorkoutPager` (the pages with a bar per exercise and the finish page, `ref` to show a
  page), `EditPerformingWorkout` (the overview sheet, its `WorkoutExercisesSection` is also the sheet of a past workout,
  `EditWorkoutExercisesSheet`), `EndWorkout` (the finish page) and `DeleteWorkoutConfirmation`
  (asks twice before the workout is deleted); `useDoneSetCounts` of `active/use-active-workout.ts`.
- `PhotoViewer` / `OpensPhotoViewer`, `ServerImage`, `ProfileIcon` / `ProfileCircle`.
- Forms and lists: `ui/Form.tsx` (`FormPage`, `FormStack` for the sections in a `grouped` sheet, `FormSection`,
  `FormRow` (content `className`, row `rowClassName` and props such as `onContextMenu`), `PressableRow` (a row that is
  a button with any content), `LinkRow`, `ButtonRow` (tinted or `destructive`, an icon may come first), `InputRow`,
  `SettingsLabel` (SettingsLabel.swift: a title with its icon in the app color, e.g. the `label` of a `LinkRow`)),
  inset separators like iOS. Used by the settings, auth and chat screens.
- `ui/Menu.tsx`: `Menu` (the "…" and sort menus of the toolbars and the filter chips of the exercises, items with an
  icon, `destructive`, `disabled` or `checked`; kept on the screen, a long list scrolls); `ui/ContentUnavailable.tsx` (ContentUnavailableView); `ui/ExerciseName.tsx` (ExerciseNameText.swift: the
  name with the verified badge in the app color); `BottomActionBar` of `ui/PrimaryButton.tsx` (`.bottomActionBar`,
  `inSheet` and `inPane` for the bottom of a sheet or of a page of the workout);
  `ui/SearchField.tsx` (`.searchable`, e.g. of the exercise stats, the chats and the public groups);
  `ui/MuscleLegend.tsx` (MuscleLegend.swift, the colors of the body); `ui/ReorderableList.tsx` (a List with `.onMove`
  and `.onDelete`: drag the handle, swipe to the left, or the arrow and delete keys on the handle), e.g. the exercises
  of EditWorkout.
  components/chat/chat-controls.tsx only keeps what the chat alone uses: the plain button style and the red text.
- The message composer of the chats and the Gym-AI (MessageComposer.swift) is `MessageField` of
  components/chat/messages.tsx: the rounded field with the round `SendButton` inside. Enter sends with a keyboard.

## Domain logic (`lib/domain`, pure, unit tested)

- `stats.ts` (StatsCalculator): `summaryOfWorkouts`, `summaryOfWorkoutExercises`, `metricAverage`, `formatDuration`, `formatTime`, `formatSetTime`, `formatIntensity`.
- `personal-record.ts` (PersonalRecords.swift): `personalRecords(exercise, history)` gives the best set and the set with the highest estimated one-rep max (Epley, reps capped at 12; only with reps and weight). Sets are compared in `recordOrder`: the time first if it's the effort (tracked without reps and distance, e.g. a plank), else weight, reps, distance, then the time as the cost (shorter wins), the intensity last. Both sides of a unilateral set are averaged, the first of equal sets holds the record. `personalRecordsAsOf(workout, exercise, history)` gives the records right after a past workout (its detail screen marks them), `recordOfEntry` the record an entry belongs to. `beatsRecords` (🏆), `formatRecord`.
- `fuzzy-search.ts` (FuzzySearch): `fuzzyScore`, `fuzzyFilter(items, query, names)`; use `exerciseSearchNames` to include aliases.
- `units.ts` (Units): conversions, `formatWeight`, `formatDistance`, `formatVolume`, `formatNumber`, `unitOrMetric`.
- `password-policy.ts`: `passwordProblem(password)`.
- `stats-overview.ts` (StatsOverview.swift and the helpers of the stats screens): `statsOverview` (minutes per day,
  sets per muscle, exercise count), `topMuscles`, the activity board (`activityWeeks`, `activityLevel`,
  `monthStartIndices`), `workoutsByMonth`, `exerciseStatsRows` / `shownExerciseStatsRows`, the progress chart
  (`chartMetrics`, `chartValue`, `chartRangeStart`).
- `stats-comparison.ts` (StatsComparison.swift): the totals of two users over time (`seriesOfWorkouts`,
  `seriesOfStats`), their chart (`chartSeries`, absolute or as the increase since the start of the period, also for the own totals) and a
  color for the other user (`comparisonColor`).
- `interesting-facts.ts`: `interestingFacts({ workouts, equipment, muscleGroups, memberSince, weightUnit, distanceUnit, now?, weekStartsOn?, locale? })`, `formatCount`.
- `format.ts` (DateFormatting.swift): `formatDate` (dd.MM.yy), `formatMonthYear`, `timeFromDate` (HH:mm), `startOfWeek`, `firstWeekday`, `roundHalfAwayFromZero`,
  `appLocale()` (the app language with the browser's region), `characterCount` (unicode scalars like the server's limits), `prefixCharacters` (grapheme clusters like Swift's `prefix`).
- `relative-date.ts`: `formatRelativeNamed(date, now?)` (`.relative(presentation: .named)`).
- `set-input.ts` (NumberInsertView): `isWithoutValue` (an empty field removes the value, "0" is one), `parseSetInput`, `formatSetInput`, `displaySetInput`, `setInputChange`, `setInputHeader`, `setLabel`, `toggleSign`, `secondsFromText`.
- Screens: `stats-screens.ts`, `muscle-distribution.ts`, `muscle-mask.ts`, `workout-file.ts` (WorkoutFile.swift import/export),
  `legacy-workout-import.ts` (LegacyWorkoutImport.swift: the CSV of earlier versions with the exercises matched by name),
  `exercise-form.ts` (CreateExerciseView), `stopwatch.ts`, `celebration.ts`, `chat-feature.ts` (chat views), `location.ts` (location messages: maps links, accuracy limits), `inline-markdown.ts`,
  `ai-chat.ts` (AIChatViewModel), `image-size.ts`, `profile-image-crop.ts`, `printf.ts`.
- `workout-exercise.ts` (WorkoutExercise+Helpers): set arrays (null is a value that wasn't entered, 0 is a value) — `isFailedAttempt` (0 reps entered, never a personal record), `defaultWeight`, `entryCount`, `numberOfSets`, `totalReps`, `volume`, `trackedMetrics`, `startSets`, `appendEntry`, `removeEntry`, `convertEntries`, `valueOf`, `withValue`, `isEntryEmpty`, `entryDescription`.
- `workout.ts` (Workout+Helpers): `musclesTrained`, `musclesTrainedInWorkout`, `planFinishWorkout`, `MAX_WORKOUT_NAME_LENGTH`.
- `exercise.ts` (Exercise+Helpers): reference lookups, `exerciseUsesBodyweight`, `toggledLike`, `exerciseNote`, `exerciseCanEdit`, `exerciseCanChangeTrackedMetrics`, `EXERCISE_LIMITS`, `BODYWEIGHT_EQUIPMENT_NAMES`.
- `set-metric.ts` (SetMetric): names, input ranges, server ranges.
- `plate-calculator.ts` (PlateCalculator.swift): `loadPlateSet(weight, set, unit)` gives the plates for each side
  (heaviest inside, the fewest plates, at most half of every plate's `count` per side, so with 2 of each plate the
  Olympic set loads up to 185 kg), calculated in hundredths of the user's unit so
  that a pounds set stored in kilograms adds up exactly; the closest weight if it can't be loaded (the lower one of two
  equally close). `sortPlateSets`, `currentPlateSet` (the selected set, else the first public one),
  `checkPlateSetDraft` (the editor's rules, like the backend's) and `DEFAULT_PLATES` until the sets were loaded.
- `chat.ts` (Chat+Helpers): `chatTitle`, `isChatHidden`, `sendingBlockedReason`, `otherMemberId`, `chatLastActivity`, `sortMessages`.
- `post.ts` (posts): `postDecision` (post, ask or nothing after a workout), `collapsedExercises`, `withCongratulated`.
- `home.ts` (HomeView helpers): `timeWorkedOutShort`, `progressPercentage`, `notTrainedMuscles`. `suggest.ts`
  (WorkoutSuggestion.swift): `suggestionHistory` (from the workouts of the last year: how often each exercise was done, the
  recent sets per muscle, the average time per exercise and set) and `suggestExercises`, which fills the time with the best
  scored exercises: about four of five are known (done in 3 workouts, or liked and done once), disliked ones never.
- `workout-setup.ts` (the workout setup and the exercise picker): `musclesWorked` ([Exercise].musclesWorked),
  `schemeDetails`, `exerciseDetailsText` ("Chest · Barbell"), `pickedPositions`, `withoutLastPick`, `moved`,
  `formatWorkoutMinutes`, `isAlwaysAvailable`. `active-workout.ts` (the workout in progress): `doneSetCount`,
  `doneSetsText`, `exercisesWithSetsText`, `canRemoveSet`.
- `workout-recap.ts` (WorkoutRecap.swift): `workoutRecapContent` (a past workout seen from one of its exercises: notes,
  position, which exercises before it trained the same primary muscles), `sharedPrimaryMuscleIds`,
  `earlierExercisesText`.

## Friend links and QR codes (`lib/domain/friend-link.ts`)

Every user has a QR code (the toolbar of the friends, `MyQrCodeSheet`) of their permanent friend link
`https://gym2.app/chat/friends?search=<username>`. Opening the link, or scanning the code in the app
(`ScanQrCodeSheet`), shows the friends with the user already searched, ready to add. Links already shared must keep
working, so the path and the parameter must not change. The iOS app opens the link instead of the browser
(`applinks` in `app/.well-known/apple-app-site-association`, FriendLink.swift). A signed-out visitor is sent to the
login like on every other route and loses the search.

- The code is drawn by `QrCodeImage` (round dots, the finder patterns in the app color if it's dark enough, the icon in
  the middle) from the modules of `lib/domain/qr-code.ts`, an encoder of its own (byte mode, error correction H so
  that the logo can cover the middle). Like the iOS app, the web app needs no QR package for it. The encoder was
  checked by decoding its codes with Apple's Vision framework.
- Scanning uses the browser's Barcode Detection API (Chrome on Android and macOS, Edge). Browsers without it (Safari,
  Firefox) show a hint to scan with the phone's camera app, which opens the link.

## Conventions for feature agents

- Routes go in `src/app/<tab>/...` (tabs: home, chat, workout, stats, settings; auth UI in `src/app/auth/...`).
  Data pages are client components. Use the shared components of `components/ui` (Sheet, Alert, ActionSheet, Switch,
  ...) instead of building another overlay or control.
- Route folders only hold `page.tsx` and `layout.tsx` (and data of that one page).
  Components go in `src/components/<tab>/` (e.g. `components/workout/WorkoutPager.tsx`), or in `components/ui/` when
  several tabs use them. Logic without UI goes into `lib/domain` with a `*.test.ts` next to it.
- Read with hooks, write with repo functions. Don't call `db.*` from components; add a hook/repo function instead:
  a new read = a function in `queries.ts` + a `useDbQuery` wrapper in `hooks.ts`; a new write = a function using
  `write()` that sets `syncState` with `changedState()` and records deletions with `addPendingDeletion`.
- Don't call the API to change synced data. Online-only actions call `lib/api` and store the result locally.
- Handle `undefined` (loading) from hooks; never assume reference data exists (empty before the first sync).
- Keep texts and behavior identical to the iOS views; name the Swift file in a comment (`/** Port of X.swift */`).
  Write texts with `` t`...` `` (see [Languages](#languages-libi18n-localizablexcstrings)) and add the translations of a
  text iOS doesn't have to `lib/i18n/messages/web.json`.
- Before committing: `npm run typecheck && npm run lint && npm test && npm run build`.

## Known gaps

All tabs are ported (home, chat incl. Gym-AI, workout, stats, settings) and were verified end to end against the local
backend, also offline. What is still different from iOS or left to do:

- Push notifications only notify: the data still isn't pushed, chats are polled (3 s list, 1 s open chat) while the
  page is visible, like the iOS app.
- Photos of chats and the AI chat need a connection (as on iOS); the profile image upload too.
- Exporting a file or sharing the image of a past workout opens the share sheet only where the browser can share
  files (Android Chrome), otherwise it's a download; importing uses the file picker. The Legacy Import button of the
  import sheet reads the CSV export of earlier versions like on iOS. There is no import of the V2 data (LegacyImportView, iOS only: it uploads the data of the
  previous, offline-only iOS app version, which the web app never had).
- Default exercises come from the server (like iOS, which seeds nothing).

## iOS → web map

| iOS (`ios/Gym 2.0/`) | web (`web/src/`) |
| --- | --- |
| Core/Persistence/Schema/VersionedSchemaV4.swift, Typealiases.swift | types/models.ts, lib/db/schema.ts |
| Core/Persistence/CustomContainer.swift | lib/db/connection.ts |
| Core/Persistence/Extensions/Exercise+Helpers.swift | lib/domain/exercise.ts, set-metric.ts, lib/repo/hooks.ts (`useExerciseInUse`) |
| Core/Persistence/Extensions/Workout+Helpers.swift | lib/domain/workout.ts, lib/repo/workouts.ts |
| Core/Persistence/Extensions/WorkoutExercise+Helpers.swift | lib/domain/workout-exercise.ts, set-metric.ts, lib/repo/workouts.ts (sets) |
| Core/Persistence/Extensions/WorkoutScheme+Helpers.swift | lib/repo/schemes.ts, lib/api/mapping.ts (`sortedSchemeExercises`) |
| Core/Persistence/Extensions/Chat+Helpers.swift | lib/domain/chat.ts |
| Core/Networking/APIClient.swift, Endpoint.swift, MultipartFormData.swift | lib/api/client.ts, case.ts |
| Core/Networking/APIError.swift | lib/api/errors.ts |
| Core/Networking/DTOs/*.swift | lib/api/dto/*.ts |
| Core/Services/ExerciseService.swift | lib/api/services/exercises.ts |
| Core/Services/WorkoutService.swift | lib/api/services/workouts.ts |
| Core/Services/WorkoutSchemeService.swift | lib/api/services/workout-schemes.ts |
| Core/Services/UserService.swift, FriendService.swift | lib/api/services/users.ts |
| Core/Services/ChatService.swift | lib/api/services/chat.ts |
| Core/Services/PushService.swift, App/AppDelegate.swift | lib/pwa/push.ts, lib/api/services/push.ts, components/shell/PushNotifications.tsx, scripts/sw/worker.js (push, notificationclick) |
| Core/Storage/MutedChats.swift | `Chat.muted` (types/models.ts), lib/repo/chats.ts (`storeMutedChatsIn`, `setChatMutedLocally`) |
| Core/Services/AIService.swift | lib/api/services/ai.ts |
| Core/Services/AuthService.swift, Core/Storage/KeychainStore.swift | lib/auth/session.ts, lib/api/services/auth.ts |
| Core/Services/ImageService.swift | lib/api/services/images.ts |
| Core/Services/LegalService.swift, Features/Auth/LegalUpdateView.swift | lib/api/services/legal.ts, lib/domain/legal.ts, components/legal/use-legal-update.ts, LegalUpdateScreen.tsx |
| Core/Services/TutorialService.swift, Features/Onboarding/OnboardingView.swift | components/onboarding/use-tutorial.ts, Onboarding.tsx |
| Core/Services/AppUpdateService.swift | lib/api/app-update.ts, lib/pwa/service-worker.ts |
| Core/Persistence/UserSettings.swift | lib/repo/user.ts, `useUserSettings()`, lib/app-color.ts |
| Core/Storage/AppTheme.swift | lib/theme.ts, lib/use-app-theme.ts |
| Core/Services/Sync/DTO+Mapping.swift | lib/api/mapping.ts |
| Core/Services/Sync/PendingDeletions.swift, PendingSchemePerformances.swift | lib/db/sync-meta.ts (+ tables in schema.ts) |
| Core/Services/Sync/SyncService.swift, ChatSync.swift, UserSync.swift | lib/sync/ (sync-service.ts and its handlers exercise-sync.ts, scheme-sync.ts, workout-sync.ts, deletions.ts, reference-data-sync.ts, rejections.ts; chat-sync.ts, user-sync.ts, engine.ts, SyncRunner.tsx), lib/repo/chats.ts (`storeChatIn`) |
| Core/Domain/*.swift | lib/domain/*.ts |
| Core/Utilities/DateFormatting.swift | lib/domain/format.ts |
| App/RootView.swift, MainView.swift | components/shell/AppShell.tsx, components/shell/TabBar.tsx, lib/sync/SyncRunner.tsx (sync, "Not saved"), components/workout/OpenWorkoutAtLaunch.tsx |
| Features/AppUpdate/UpdateRequiredView.swift | components/shell/UpdateScreens.tsx |
| Features/Auth/AuthView.swift | components/auth/, lib/auth/validation.ts, lib/domain/auth-forms.ts |
| Core/Services/PostService.swift | lib/api/services/posts.ts |
| Features/Home/Feed/*, Core/Storage/PostPrompt.swift | components/home/feed/, lib/domain/post.ts, components/workout/post-prompt.ts, PostWorkoutPrompt.tsx |
| Features/Home/*, DesignSystem/Components/PhotoViewer.swift | app/home/page.tsx, components/home/ |
| Features/Settings/* | app/settings/**, components/settings/, lib/repo/settings-feature.ts, lib/domain/profile-image-crop.ts |
| Features/Chat/* | app/chat/**, components/chat/, lib/chat/actions.ts, lib/domain/chat-feature.ts, ai-chat.ts |
| Core/Domain/ChatLocation.swift, Features/Chat/Conversations/LocationPicker.swift | lib/domain/location.ts, lib/current-position.ts, components/chat/LocationCard.tsx, conversation/LocationCompose.tsx (no map on the web: a card that opens Apple Maps or Google Maps) |
| Features/Chat/Friends/FriendLink.swift, QRCodeImage.swift (CIQRCodeGenerator) | lib/domain/friend-link.ts, lib/domain/qr-code.ts, components/chat/friends/QrCodeImage.tsx |
| Features/Workout/* | app/workout/**, components/workout/ |
| Features/Stats/* | app/stats/**, components/stats/, lib/domain/stats-screens.ts, stats-overview.ts, workout-file.ts, legacy-workout-import.ts, lib/repo/stats-feature.ts |
| Features/Settings/SyncProblemsView.swift, SettingsView (SyncView) | app/settings/sync/problems/page.tsx, app/settings/sync/page.tsx |
| DesignSystem/Components/ContextMenuPreview.swift | components/ui/ContextPreview.tsx, use-long-press-menu.ts |
| DesignSystem/Components/* | components/ui/ (HighlightedBody, PhotoViewer, ServerImage, ProfileIcon, AppColorSegmentedPicker) |
| @Query | lib/repo/hooks.ts |

## Local backend for development

`docker compose up -d db flyway backend` from the repo root starts the backend on http://localhost:5000 (the default
`BACKEND_URL`). If flyway fails with a checksum mismatch, the existing `postgres_data` volume was migrated with an
older V1 script; use a fresh database instead. Without the mailserver no verification email arrives: activate a test
account in the local database with
`docker exec <db container> psql -U admin -d gym2_db -c "UPDATE \"user\" SET active = true WHERE email = '<email>';"`.

Test accounts of the local dev databases (created with POST /v1/auth/signup/email, password `Gym2-web-test!`):
`webtest@example.com` (the foundation), `agent-a@example.com` and `agent-e2@example.com` (the end-to-end run, the
second one chats via curl with a cookie jar against `/v1`), `agent-chat-a@example.com` and `agent-chat-b@example.com`
(friends in the group "Leg Day Crew", for checking the chat screens). Without seeded reference data a fresh database has no
muscles, equipment or exercises; add them in the admin (http://admin.localhost:5000).

End-to-end checklist (production build, mobile viewport, own host like http://smoke.localhost:3106 for own cookies):
login → home → create exercise → create scheme → start it → enter sets → end → stats and past workout → export and
import → settings (units, appearance, app color, Resync everything) → chat with a second user (send, receive the polled
reply, a rejected message shows "Not saved") → sync problems → logout and login (the server's data comes back) →
offline: with the service worker installed stop the server and navigate and log a workout from the precache, or run
the server with an unreachable `BACKEND_URL` (502, "Sync failed" in the sync problems), then start it with the real
backend and check that the workout is on the server (GET /v1/workouts).
