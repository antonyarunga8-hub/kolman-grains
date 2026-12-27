# Deployment

Netlify publishes the repository root of `main` to https://kolmangrains.netlify.app. **Every push to `main` goes live.** There is no build command.

## Before pushing

```
cd tools
npm ci
npm test
```

## First deploy of this version

1. In Netlify, open **Forms** and choose **Enable form detection**. Detection only applies to deploys made afterwards.
2. Push `main`, or if it is already pushed, use **Deploys > Trigger deploy**.
3. Check that a form called `enquiry` now appears under **Forms**.
4. Under **Forms > Submission notifications**, add an email notification to an inbox the client reads.
5. Send a real enquiry from `/pages/contact`. Confirm that the page shows success, the entry appears in Netlify, the email arrives, and replying to it goes to the visitor. Look in Netlify's spam list if it is missing.

Check your Netlify plan's current form allowance.

## After every deploy

- [ ] Home, one product page, Learn and Contact load without console errors
- [ ] `/no-such-page` shows the site's own 404 page
- [ ] `/README.md`, `/docs/QA_REPORT.md`, `/tools/sync.mjs` and `/partials/header.html` return 404
- [ ] Response headers include `content-security-policy`

The blocked paths were tested only on the local preview. Netlify does not clearly document a forced redirect with a 404 status, so check them on the first deploy.

`node tools/lighthouse.mjs https://kolmangrains.netlify.app` measures the live site.

## Moving to the company domain

`kolmangrains.com` was not registered in DNS when checked in December 2026. Once the client owns a domain:

1. Add it under **Domain management** in Netlify and follow the DNS steps. Preserve any mail records.
2. Change `siteUrl` in `tools/site.config.json`, run `node tools/sync.mjs`, commit and push. This updates canonical links, social tags, the sitemap and `robots.txt`.
3. Submit `/sitemap.xml` in Google Search Console.

## Rolling back

In Netlify, open **Deploys**, pick an earlier deploy and choose **Publish deploy**. Then revert the commit in Git, or the next push will bring the problem back. Rolling back to v1.0 also brings back its unverified claims and its form that sends nothing.
