# Environment configuration

Nothing here belongs in the repository. On Netlify, set these under **Project configuration > Environment variables**, for Functions and Builds.

| Variable | Needed for | Without it |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection, with `sslmode=require` | The API answers 503. The website works as before. |
| `PUBLIC_URL` | Address used in emailed links | Netlify's own `URL` |
| `NETLIFY_BUILD_HOOK` | Rebuilding the site after publishing | Published content waits for the next deploy |
| `RESEND_API_KEY` | Sending email | Messages are kept in the outbox as "held" and are not sent |
| `EMAIL_FROM` | Sender, on a domain the client owns | As above |

`KG_TEST_URL`, `KG_TEST_PASSWORD`, `KG_SHOTS` and `IOS_DEVICE` are used only by tests. `CHROME_PATH` points the website tests to another Chromium browser.

## Settings kept in files

| Setting | Where |
|---|---|
| Public address, pages hidden from search | `tools/site.config.json` |
| Headers, caching, function files | `netlify.toml` |
| Android server address | `-Pserver=https://…`, default is the live site |
| iOS server address | `KOLMAN_SERVER` in `ios/Config.xcconfig` |
| Android signing | `android/keystore.properties`, ignored by Git |
| iOS team | `ios/Signing.xcconfig`, ignored by Git |

## Settings kept in the admin

Company details on quotations, roles, message wording, reminders, pipeline stages, retention periods.

## Development machine

Node.js 20.11 or newer and Google Chrome. For Android: JDK 17 and Android SDK 35. For iOS: a Mac with Xcode 16. Local data lives in `.data/`, which Git ignores.
