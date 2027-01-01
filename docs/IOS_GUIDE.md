# iOS app

**Status: written, never compiled.** This project was made on Windows, where Xcode does not run. The first build on a Mac may show compiler errors to fix. There are no iOS screenshots for the same reason.

What was checked without a Mac: every Swift model fits real server answers, every address the app calls exists, the project file has no missing references, and the property lists and scheme are well formed.

## What is in it

| Path | Contents |
|---|---|
| `ios/Core/` | Swift package without screens: API client, models, Keychain, offline copy, enquiry queue. 9 unit tests and 1 live test. |
| `ios/App/` | SwiftUI screens, app icon, launch screen, fonts, privacy manifest |
| `ios/UITests/` | 4 tests that drive the app, including an accessibility audit |
| `ios/KolmanGrains.xcodeproj` | Project for Xcode 16 or later, iOS 17 or later, iPhone and iPad |

**Customers:** ranges, guides offline, enquiries with or without a connection, quotations with PDF, accept and decline, orders, support with photos and documents, documents, notices, profile, password, devices.
**Staff:** dashboard, approvals, tasks, leads and stages, tickets, notes, and the steps their role allows.

## First build, on a Mac

1. Install Xcode 16 and Node.js 20.11, then `npm ci` in the repository.
2. Open `ios/KolmanGrains.xcodeproj`, choose an iPhone simulator, press Run.
3. Run all tests against a server with test data:

```
node platform/test/mobile.mjs --ios
```

Set `IOS_DEVICE='platform=iOS Simulator,name=…'` if the default iPhone 16 is not installed. Screens are saved in `ios/build/screens.xcresult`. Export them as JPEG into `assets/system-snapshots/ios/`.

## Before the App Store

| Needed | Who |
|---|---|
| Apple Developer Program membership, paid yearly, in the company's name | Client |
| Confirm the identifier `com.kolmangrains.app` before the first upload. It cannot change later. | Client |
| `ios/Signing.xcconfig` with `DEVELOPMENT_TEAM = …` | Developer |
| Database connected and company domain settled | Client |
| Tests on real iPhones, with VoiceOver and large text | Developer |
| Store text, screenshots, privacy answers, a support address and a demo account for review | Client and developer |
| A way to delete an account inside the app. Apple requires it when an app creates accounts. **Not built**, since the retention rules are not decided. | Client, then developer |
