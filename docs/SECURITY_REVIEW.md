# Security review

An internal review by the developer. It is not an independent penetration test, and one is advisable before real customer data is stored.

| Risk | Protection | Tested |
|---|---|---|
| Reading without permission | Every staff address refuses visitors and customers | Yes, every address |
| Doing more than the role allows | Checked on the server for each role and record type | Yes, every role |
| Seeing another customer's records | Queries are limited to the customer's own | Yes, including files and PDFs |
| Raising one's own access | Roles above your own cannot be given or edited | Yes |
| Guessing passwords | scrypt, limits per account and address, 12 characters | Yes |
| Finding out who has an account | Same answer and same work for unknown addresses | Yes |
| Stolen session | HttpOnly, Secure, SameSite cookie. Tokens stored as hashes. Ended on password change or suspension. | Yes |
| Requests from other websites | Required header and origin check | Yes |
| Script in text | Text is never inserted as HTML. Strict content security policy. | Yes |
| SQL injection | All values are parameters. Column names come from the schema. | Yes, odd input |
| Dangerous uploads | Type read from the content, 4 MB limit, served as downloads | Yes |
| Changing history | The database rejects edits to the audit log | Yes |
| Publishing unconfirmed products | Database rule | Yes |
| Secrets in the code | None. Keys are read from the environment. | Searched |
| Lost phone | Encrypted token, no records stored, sessions can be ended remotely | Android logic on a computer, not on a phone |

## Known gaps

- No two-step sign-in. Recommended for administrators before go-live.
- Uploaded files are not scanned for viruses.
- The strict style policy covers the admin too; keep it that way.
- No alerting. Someone must look at the audit log and Netlify's function log.
- `GET /api/v1/openapi.json` describes the API to anyone. It holds no data.
- The hosted database, its network rules and Netlify Functions have not been tested, because none is connected.
- The GitHub repository should be private if the client does not want its plans and documents to be public.

## Before go-live

- [ ] Hosted database requires TLS and has its own low-privilege user
- [ ] Two Super Administrators, no shared accounts
- [ ] Backup restored once as a rehearsal
- [ ] Dependencies checked with `npm audit`
