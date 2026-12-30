# Marketing operations guide

## Who does what

| Role | Does |
|---|---|
| Marketing Manager | Plans campaigns, approves entries and creative, reads results |
| Content Editor | Writes captions and articles |
| Designer | Uploads creative, answers change requests |
| Management | May approve |

## From idea to result

```
Draft → In review → Approved → Scheduled → Published → Results
              ↘ Changes requested ↗
```

1. **Calendar > New entry.** Choose the campaign, network, date, audience, caption, link, person responsible.
2. Attach the creative from the library. Upload new files as a new version so the old one stays.
3. **Send for review.** The manager approves, or asks for changes and says what.
4. **Schedule.** This is a reminder for a person. The platform **does not post to any network**, because no account or permission exists.
5. On the day, post by hand: copy the caption, download the files, publish.
6. **Record as published** and paste the address of the post. If it failed, record that.
7. After a week, open the entry and **Add result**, or import a CSV from the network. Each figure is marked "manual" or "imported". Leave out what you do not know.

## Every week

- Monday: check the week's entries are approved and assigned.
- Thursday: approve next week.
- Friday: enter results, and move useful comments into the CRM as leads.

## Creative library

120 finished files, all waiting for approval. Search by code, such as `W03-FB`, network or campaign. To change one, edit `marketing/plan.mjs` and run `node marketing/render.mjs W03-FB`, which redraws only that entry. Then run `node marketing/export.mjs` to refresh the documents.

**Videos are not filmed.** Reels and videos have a cover, a script and a shot list. They need the company's own footage.

## Email and WhatsApp

Entries for these contain text and pictures only. Send to people who agreed, from the client's own tools. Every email needs a way to stop receiving them. The platform has no bulk sending on purpose.

## Check before publishing

- [ ] The figure has a source
- [ ] No picture suggests our own installation unless it is one
- [ ] No price, availability or guarantee that is not confirmed
- [ ] The link opens the right page
- [ ] The picture has a description
