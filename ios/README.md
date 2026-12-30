# Gym 2.0 iOS

The iOS app (iOS 17 or later), written in SwiftUI with SwiftData. It is the source of truth for the
[web app](../web/README.md), which mirrors its screens and behavior.

The app is offline-first: every screen reads and writes the local SwiftData store, and the sync
([Core/Services/Sync](Gym%202.0/Core/Services/Sync)) pushes the local changes to the [backend](../backend/README.md)
and pulls the server's. The app has no third-party dependencies.

## Running it

Open [Gym 2.0.xcodeproj](Gym%202.0.xcodeproj) in Xcode and run the `Gym 2.0` scheme on a simulator. To run it on a
device, select your own team under Signing & Capabilities (and change the bundle identifier if needed).

The app uses the production API (`https://api.gym2.app/v1`) by default. To use the local backend of the development
stack (see [backend/README.md](../backend/README.md#running-it)), change `APIConfiguration.baseURL` in
[APIClient.swift](Gym%202.0/Core/Networking/APIClient.swift) to `http://localhost:5000/v1`; the simulator reaches the
host machine at `localhost`. Don't commit that change.

## Project layout

```
ios/
  Gym 2.0/
    App/              the app entry point (Gym_2_0App), AppEnvironment (builds the API client and the services once),
                      RootView and MainView (the tab bar)
    Core/
      Domain/         pure logic: units, statistics, fuzzy search, password policy
      Networking/     APIClient, the endpoints and the DTOs of the API
      Persistence/    the SwiftData container, the versioned schemas and their migration plan, model helpers
      Repositories/   how the view models read and write the store
      Services/       one service per API resource, and Sync/, which keeps the store in sync with the backend
      Storage/        small values kept outside SwiftData (Keychain, theme, drafts)
      Utilities/      date formatting
    DesignSystem/     shared views (highlighted body, photo viewer, server images, profile icons)
    Features/         one folder per area: Auth, Home, Workout, Stats, Chat, Settings, AppUpdate and LegacyImport
                      (the import of the data of earlier app versions)
    Resources/        assets, launch screen, privacy manifest
  Gym 2.0Tests/       the unit tests
```

A screen consists of its view and, if it has logic, a view model next to it. View models get the services from
AppEnvironment and use the repositories for the store; views keep `@Query` for their live lists. Changes to the
SwiftData models need a new `VersionedSchemaV<n>` in `Core/Persistence/Schema`, a stage in `MigrationPlan.swift` and
the `CurrentVersionOfSchema` typealias pointing to it. Never change a version that is in an uploaded app: the app
couldn't open the store of its users anymore (`SchemaTests` checks it).

## Localization

The app is in English (the source language), German, Spanish, French and Arabic. Its texts are in the String Catalog
[Localizable.xcstrings](Gym%202.0/Resources/Localizable.xcstrings), the permission texts of the Info.plist in
[InfoPlist.xcstrings](Gym%202.0/Resources/InfoPlist.xcstrings). Xcode adds new texts to the catalog when it builds;
translate them in the catalog editor (or export with Product → Export Localizations). Users pick the language of the
app under Settings → Language (`AppLanguagePicker`), which stores it like the Settings app does (the app's
`AppleLanguages`): iOS reads it when the app starts, so it's shown after the next start. The app
was only in English up to 4.4.0: who updates from there keeps it in English until they pick another language, a new
install follows the device (`AppLanguage.keepEnglishAfterUpdate`, once per install). The exercise language below it
is the user's `dataLanguage` on the server, the language of the exercises, muscles and equipment it delivers. So code
never compares the `name` of equipment, a muscle group or a muscle, but its `codeName` (the English one).

- A literal passed to SwiftUI (`Text("…")`, `Button("…")`, `.navigationTitle("…")`) is localized automatically. Own
  views that only show a fixed title take a `LocalizedStringKey`, like `SettingsLabel`.
- A text built as a `String` (view models, enums, alerts, errors) needs `String(localized: "…")`, otherwise it stays
  English. `Text(someString)` shows a `String` as it is.
- Counts use one key with plural variations (`String(localized: "\(count) sets")`), not `count == 1 ? … : …`.
- Whole sentences are keys, not pieces glued together: the languages differ in word order and grammar (see
  `SyncRejections.Kind`).
- Exercise, muscle, muscle group and equipment names come from the server in the exercise language.
- Arabic is written from right to left, SwiftUI mirrors the layout: use `leading`/`trailing`, `chevron.forward` instead of
  `chevron.right`, and `.environment(\.layoutDirection, .leftToRight)` for what must not be mirrored. Read typed numbers
  with `latinDigits`, some regions type ٣ instead of 3.
- The errors of the API are shown by their `reason` ([APIErrorReason.swift](Gym%202.0/Core/Networking/APIErrorReason.swift),
  the backend's `ErrorReason`), the English `detail` only for a reason the app doesn't know. `APIErrorReasonTests`
  fails for a reason of `backend/app/core/errors.py` without a text.
- The server sends the push notifications and emails in the language the app is shown in (`AppLanguage.code`): the
  signup sends it, and every sync of the user updates `user.language` when it differs (`UserSync.updateLanguage`).

The tests run with the app language English (Test action of the scheme), so they can check English texts on a
machine in any language.

## Push notifications

New messages, friend requests, groups the user was added to and friends who are working out come as push
notifications through APNs ([PushService.swift](Gym%202.0/Core/Services/PushService.swift)). The app asks for the
permission once it's shown after the login and registers its device token, with the device's time zone, with the
backend after every launch and login (and again when the time zone changed). The target has the Push Notifications
capability (`aps-environment` in `Gym_2_0.entitlements`). Which kinds the user gets, and whether the friends are told
when the user works out, are settings of the current user (`UserSettings`), stored on the server for all devices.

The app tells the backend whether its token is from the APNs sandbox, read from the `aps-environment` of its embedded
provisioning profile: builds from Xcode (Debug or Release) and the simulator register for the sandbox, TestFlight and
the App Store (which remove the profile) for production. The backend sends each token to the matching APNs host, so
builds from Xcode get notifications too. They only arrive from a
backend whose push worker runs with `APNS_PRIVATE_KEY` (see [infra/README.md](../infra/README.md#push-notifications)),
the production one or the development stack with the key in its `.env`. Simulators get them as well.

## Testing

The `Gym 2.0Tests` target (Swift Testing) covers the domain logic, the networking, the persistence and its
migrations, the sync, the legacy import and the view models. The network is stubbed (`Support/StubURLProtocol.swift`,
`Support/FakeBackend.swift`), so the tests need no backend. Run them in Xcode with ⌘U on the `Gym 2.0` scheme, or
from the repository root:

```bash
xcodebuild test -project "ios/Gym 2.0.xcodeproj" -scheme "Gym 2.0" \
  -destination "platform=iOS Simulator,name=iPhone 17 Pro" CODE_SIGNING_ALLOWED=NO
```

CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) builds the app and runs the tests on every push and pull
request to `main`, with code coverage. It fails when the line coverage of the app drops below `MIN_COVERAGE` in the
workflow, raise it when the coverage grows. Locally, add `-enableCodeCoverage YES -resultBundlePath TestResults.xcresult`
and read the report with `xcrun xccov view --report --only-targets TestResults.xcresult`.

## Releases

The app uses the production API, App Review too, so release the server changes a version needs first (see
[Releases](../infra/README.md#releases) in the infra README). Then, for each upload to App Store Connect:

1. Raise the version in the target's General tab in Xcode: `MARKETING_VERSION` (`3.1.0`; major for big changes,
   minor for new features, patch for fixes) and `CURRENT_PROJECT_VERSION`, the build number, which goes up with every
   upload, also those only for TestFlight.
2. Archive and upload a commit of `main` whose CI run passed (Product → Archive).
3. Tag that commit `ios-v<version>+<build>`. The tag marks the source of the version in the App Store.
4. If the version has a new `VersionedSchemaV<n>`, add it to `releasedVersions` in
   [MigrationTests.swift](Gym%202.0Tests/Persistence/MigrationTests.swift), so it can't be changed anymore.

```bash
git tag ios-v3.1.0+42
git push origin ios-v3.1.0+42
```

If a released version needs a fix while `main` already has changes that aren't ready to ship, fix it on `main` first
and cherry-pick the fix onto a release branch made from the tag:

```bash
git switch -c release/ios-3.1 ios-v3.1.0+42
git cherry-pick <commit of the fix>
```

Raise the patch version and the build number there, run the tests locally (CI only runs on `main`), upload and tag
the commit as above. Delete the branch once the next version from `main` is released.
