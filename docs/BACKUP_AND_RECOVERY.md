# Backup and recovery

| What | Where it is safe |
|---|---|
| Code, website, creative files, documents | Git |
| Records, uploads, CMS edits, users | The database only. **Back it up.** |
| Enquiries from the website | Also in Netlify Forms and the notification inbox |

## Make a backup

```
node platform/cli.mjs backup --to D:/backups/kolman-2027-01-31.json.gz
```

It reads `DATABASE_URL`, or the local database without it, in one consistent snapshot with all uploads. **The file holds personal data and password hashes.** Keep it encrypted, away from the project folder, and delete old copies on the approved schedule. Sessions and unused links are left out.

Use the database provider's daily backups as the main protection, and this command weekly and before every migration.

## Restore

Into an **empty** database only:

```
node platform/cli.mjs restore D:/backups/kolman-2027-01-31.json.gz
```

Everyone signs in again afterwards. A test backs up a full database, restores it and compares every table, on the embedded database and through the production driver. It has not been run against a hosted database: rehearse it once after connecting, and then every three months.

## If something goes wrong

| Problem | Do this |
|---|---|
| Wrong edit to a page | Open the page under Website content, then Versions > Restore, then publish |
| Bad deploy | Publish the earlier deploy in Netlify |
| Record deleted by mistake | The audit log shows what and who, not the contents. Restore a backup into a second database and copy the record back. |
| Database lost | New database, `restore`, change `DATABASE_URL`, redeploy. Then add enquiries received since the backup from Netlify Forms. |
| Account taken over | Suspend the user, which ends their sessions. Check the audit log. |
| Leaked key | Replace it at the provider and in Netlify, redeploy |
