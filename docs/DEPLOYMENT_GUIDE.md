# Deployment

**Every push to `main` goes live** at https://kolmangrains.netlify.app. The version live today is commit `27aebaa`, the website without the platform.

## What the first platform push changes

`netlify.toml` now runs `node platform/build.mjs` and publishes `dist/` instead of the repository root. It also adds three functions. The public pages are the same, which a test checks. Until `DATABASE_URL` is set, `/admin/` and `/account/` open but say the service is not connected.

Netlify's own packing of the functions has not been run. A test reproduces the file list, but the first deploy is the proof. **Use a deploy preview first**: push a branch, open a pull request, and check the preview address before merging.

## 1. Test

```
npm ci && npm test
node platform/test/ui.mjs
cd tools && npm ci && npm test
```

## 2. Deploy the site

- [ ] Preview opens with no console errors: home, one range, Learn, Contact
- [ ] `/no-such-page` shows the site's 404 page
- [ ] `/README.md`, `/docs/QA_REPORT.md`, `/platform/cli.mjs` give 404
- [ ] `/api/v1/health` answers 503 with a plain message
- [ ] An enquiry sent after merging arrives in Netlify and by email

## 3. Connect the database

The client chooses and owns the account. Any PostgreSQL 15 or newer works. Choose a region with the client's data protection duties in mind, and turn on daily backups.

1. Set `DATABASE_URL` on Netlify and in your own shell.
2. `node platform/cli.mjs migrate`
3. `node platform/cli.mjs import-products` and `import-marketing`. Nothing becomes public.
4. `node platform/cli.mjs create-admin --name "…" --email … --url https://kolmangrains.netlify.app`
5. Redeploy, open the link, choose a password.
6. Send a test enquiry from Contact. It must appear in Netlify **and** as a lead. Delete it afterwards.
7. Create a build hook in Netlify and set `NETLIFY_BUILD_HOOK`. Edit a page, publish it, and see it live.

## 4. Email, when the client has a domain

Verify the domain with the email service, set `RESEND_API_KEY` and `EMAIL_FROM`, redeploy. Messages already marked "held" are not sent later, so nobody receives old news. Then approve the wording and turn on "Acknowledge enquiries by email" if wanted.

## 5. Company domain

1. Add it under **Domain management** in Netlify. Keep any mail records.
2. Change `siteUrl` in `tools/site.config.json`, run `node tools/sync.mjs`, and set `PUBLIC_URL`.
3. Change the server address in both apps and release them.
4. Submit `/sitemap.xml` in Google Search Console.

## Enquiry form

Working since 28 December 2026. If the site moves to another Netlify project: turn on form detection under **Forms**, redeploy, add an email notification, and send a real test.

## Going back

In Netlify, **Deploys**, choose an earlier one, **Publish deploy**. Then revert the commit in Git, or the next push repeats the problem. Database migrations only add; restore a backup if data was damaged, see [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).
