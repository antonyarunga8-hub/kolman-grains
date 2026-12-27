# Environment configuration

**The site needs no environment variables, API keys or secrets.** There is no `.env` file, and none should be added.

| Setting | Where | Value |
|---|---|---|
| Public address | `tools/site.config.json` | `siteUrl` |
| Pages hidden from search | `tools/site.config.json` | `noindex` |
| Headers, caching, blocked paths | `netlify.toml` | Overrides the Netlify dashboard |
| Form detection, notification recipient | Netlify dashboard, **Forms** | Not stored in the repository |

## Development tools

- Node.js 20.11 or newer (tested on 26.15.0)
- Google Chrome for browser tests and Lighthouse. Optional: `CHROME_PATH` points them to another Chromium browser.
- `tools/package.json` holds development packages only. Visitors never receive them.

## Values that need the client

Notification email address, company domain, and the public phone, email and address. Do not commit personal inboxes or credentials. If a future service needs a secret, keep it in Netlify and use it in a serverless function: anything in `js/` is public.
