# Android app

Kotlin and Jetpack Compose, Android 8.0 or later. **It has never run on a phone or emulator.** The real screens were drawn and clicked through on a computer with Robolectric, against the real server with test data. Results are in [QA_REPORT.md](QA_REPORT.md).

## What it does

**Everyone:** product ranges, guides (all can be saved for offline reading), enquiries with or without a connection.
**Customers:** quotations with PDF, accept and decline, orders and shipments, support with photos and documents, enquiries, documents, notices, profile, password, devices.
**Staff:** dashboard, approvals, tasks, leads and stages, tickets, notes, and the steps their role allows.

## Code

| Path | Contents |
|---|---|
| `android/core/` | API client, models, offline copy, enquiry queue. Plain Kotlin, no Android, quick to test. |
| `android/app/` | Screens, theme, encrypted storage, background work |
| `KolmanApp.kt` | Setup, Keystore encryption, sending queued enquiries, hourly notice check |
| `MainActivity.kt` | Navigation |
| `PublicScreens.kt`, `AccountScreens.kt`, `StaffScreens.kt` | The screens |

## Build

Needs JDK 17 and Android SDK 35 with build tools 35.0.0. Put the SDK location in `android/local.properties`:

```
sdk.dir=C\:/Users/you/Android/Sdk
```

```
cd android
./gradlew :app:assembleDebug
```

The file is `app/build/outputs/apk/debug/app-debug.apk`. Copy it to a phone, open it and allow the installation. It installs beside a store version, as `com.kolmangrains.app.debug`.

By default the app talks to the live website, **where the platform is not connected yet, so it shows that it cannot load content**. To try it with your computer on the same network, run `node platform/cli.mjs dev` and build with `-Pserver=…`. Plain `http` is accepted only for `localhost` and `10.0.2.2`, in debug builds. With a phone on a cable, run `adb reverse tcp:8090 tcp:8090` and use `-Pserver=http://localhost:8090`.

## Test

```
node platform/test/mobile.mjs                            # client, against a real server
node platform/test/mobile.mjs :app:testDebugUnitTest     # screens
cd android && ./gradlew :app:lintDebug
```

Set `KG_SHOTS` to a folder to save pictures of the screens. The first run downloads about 300 MB.

## Release

1. Create a signing key once: `keytool -genkeypair -v -keystore kolman.jks -keyalg RSA -keysize 4096 -validity 10000 -alias kolman`. **Back it up in two places. Losing it means losing the ability to update the app**, unless Play App Signing is on.
2. Write `android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias`, `keyPassword`. Git ignores both files.
3. Raise `versionCode` and `versionName` in `app/build.gradle.kts`.
4. `./gradlew :app:bundleRelease` and upload `app-release.aab`.

## Before the Play Store

| Needed | Who |
|---|---|
| Google Play developer account in the company's name | Client |
| Confirm the identifier `com.kolmangrains.app`. It cannot change later. | Client |
| Database connected, domain settled | Client |
| Tests on real phones: one small and older, a recent one, with TalkBack and large text | Developer |
| Store text, privacy answers, a demo account for review | Client and developer |
| A way to delete an account. Google requires it when an app creates accounts. **Not built**, since the retention rules are not decided. | Client, then developer |
