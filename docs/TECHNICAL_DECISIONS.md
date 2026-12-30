# Technical decisions

| Decision | Why | What it costs |
|---|---|---|
| Keep the website static | It worked, is fast, and survives a platform failure | A published edit takes one Netlify build to appear |
| Keep Netlify Forms in front of the CRM | It was live and proven. The client keeps the email and a second copy. | Two places hold enquiries |
| Plain Node and SQL, no web framework or ORM | Two runtime packages (`pg`, `pdf-lib`) to keep patched. The API is one function that takes a request and returns a response, so it runs locally and on Netlify unchanged. | New developers read our small router instead of a familiar one |
| PostgreSQL | Transactions, constraints and row locking protect quotations, stock and approvals. Any provider works. | A hosted database is needed. None is connected yet. |
| PGlite for development and tests | Real PostgreSQL with nothing to install | One connection at a time, so it does not prove behaviour under load |
| Admin without a front-end framework | Screens come from `/meta`; the code is about 75 KB and has no build | Very custom screens take more manual work |
| Files stored in the database, 4 MB limit | One backup holds everything, and private files share the same access rules | Move to object storage if files grow past a few gigabytes. Only `files.mjs` would change. |
| Opaque session tokens, not JWT | Suspending someone or changing a password works at once | One lookup per request |
| Email through an outbox | Nothing is lost or pretended when no email account exists | A message waits up to 15 minutes |
| Manual social publishing | No accounts or API permissions exist. The calendar records what a person published. | Staff post by hand |
| Native Kotlin and Swift apps, no web view | Required, and needed for offline guides and queued enquiries | Two code bases. Both are thin: the rules live in the API. |
| Apps check for notices instead of push | Push needs Firebase and Apple accounts the client has not opened | Alerts can be an hour or more late |

## Not done on purpose

Payments, paid advertising, analytics scripts and live chat: each needs a client decision, an account or a consent notice.
