# Mobile apps and the API

Both apps use the same API as the website. They hold no business rules: totals, permissions and status changes are decided on the server.

| Need | Address |
|---|---|
| Sign in | `POST /auth/login` with `"client": "mobile"`, returns a token for 30 days |
| Register, forgot password | `POST /auth/register`, `/auth/forgot`. The link opens in a browser. |
| Ranges and guides | `GET /public/ranges`, `/public/guides`, `/public/guides/{slug}` |
| Confirmed products | `GET /public/products` |
| Send an enquiry | `POST /public/enquiries` |
| Customer area | `/me/…` |
| Notices | `GET /notifications`, `POST /notifications/read` |
| Staff | `/dashboard`, `/meta`, then `/{record type}`, `/{id}`, `/{id}/actions/{step}` |

## Enquiries without a connection

The phone creates a `client_id` before the first attempt. If there is no answer, the enquiry waits on the phone, encrypted, and is sent with the same `client_id` later. The server records each one once, even if the first attempt had arrived. An enquiry the server refuses stays on the phone and the person is told.

## What stays on the phone

| Data | Kept |
|---|---|
| Guides, ranges, products, already public | Yes, for reading offline, with the date shown |
| Session token, unsent enquiries | Yes, encrypted: Android Keystore, iOS Keychain |
| Quotations, orders, tickets, staff records | No |
| Opened documents | In a private folder, emptied at the next start |

## Sessions

Any 401 answer clears the session and shows the sign-in screen. Signing out works offline: the phone forgets the token at once, and the server session ends by itself. People can end a lost phone's session from another device.

## Alerts

There is no push service. If the person turns alerts on, the phone asks for new notices in the background: about hourly on Android, and when iOS allows. Real push needs a Firebase project and an Apple developer account. `POST /devices` already accepts the tokens.

## Changing the API

The apps ignore fields they do not know, so adding fields is safe. Do not rename or remove a field that a released app uses. `node --test platform/test/swift.test.mjs` compares the Swift models with real answers, and `node platform/test/mobile.mjs` does the same for Android by using them.
