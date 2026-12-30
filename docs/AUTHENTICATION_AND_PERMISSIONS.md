# Sign-in and permissions

## Accounts

- **Staff** are added under Settings > Users. The person receives a link and chooses their own password. Nobody else ever sees it.
- **Customers** register themselves or are invited. The email address must be confirmed through the link before the account works.
- The first administrator is made on the command line: `node platform/cli.mjs create-admin --name "Full Name" --email name@example.com --url https://site`. It prints a link that works for 72 hours.
- **While email is not connected**, open the person under Settings > Users and press **New activation link**. It is shown once, to pass on privately. Customers who register themselves cannot be sent a link yet.

| Rule | Value |
|---|---|
| Password | At least 12 characters, not containing the email name, stored with scrypt |
| Activation link | 72 hours, works once |
| Password reset link | 1 hour, works once |
| Web session | 12 hours |
| Phone session | 30 days |
| Wrong passwords | 8 per account or 30 per address in 15 minutes, then a wait |

Changing or resetting a password ends the person's other sessions. Suspending them ends all of them. A changed role applies from their next request. Everyone can see their signed-in devices and end one. Two-step sign-in is not built.

## How access is decided

The server checks every request. The website and apps only hide what would be refused.

1. **Permission.** Each role holds a list such as `sales.write`. Roles can be edited by a Super Administrator, who holds all of them.
2. **Scope.** Sales Representatives see their own and unassigned leads only. `crm.all` lifts that.
3. **State.** A record that is sent or approved is locked. Changes go through a workflow step.
4. **Fields.** Status, totals, approvals and author cannot be set directly, whatever the role.

Customers reach only `/me` addresses, which return only their own records. Asking for someone else's gives "not found". Quotations appear after they are released. Internal notes, suppliers, purchase orders and costs are never sent to them.

Nobody can give a role more power than they have themselves, or raise their own access.

## Permissions by role

Super Administrator has every permission. Customer has none.

<!-- table -->
| Permission | Administrator | Management | Sales Manager | Sales Representative | Procurement Manager | Sourcing Officer | Marketing Manager | Content Editor | Designer | Customer Support | Finance and Reporting |
|---|---|---|---|---|---|---|---|---|---|---|---|
| audit.read | yes | yes |  |  |  |  |  |  |  |  |  |
| content.delete | yes |  |  |  |  |  | yes |  |  |  |  |
| content.publish | yes | yes |  |  |  |  | yes |  |  |  |  |
| content.read | yes | yes |  |  |  |  | yes | yes | yes |  |  |
| content.review | yes | yes |  |  |  |  | yes |  |  |  |  |
| content.write | yes |  |  |  |  |  | yes | yes |  |  |  |
| crm.all | yes | yes | yes |  |  |  |  |  |  | yes | yes |
| crm.delete | yes |  | yes |  |  |  |  |  |  |  |  |
| crm.read | yes | yes | yes | yes |  |  |  |  |  | yes | yes |
| crm.write | yes |  | yes | yes |  |  |  |  |  |  |  |
| documents.delete | yes |  |  |  |  |  |  |  |  |  |  |
| documents.read | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| documents.write | yes |  |  |  |  |  |  |  |  |  |  |
| files.upload | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| inventory.delete | yes |  |  |  |  |  |  |  |  |  |  |
| inventory.read | yes | yes | yes | yes | yes |  |  |  |  |  | yes |
| inventory.write | yes |  |  |  | yes |  |  |  |  |  |  |
| marketing.approve | yes | yes |  |  |  |  | yes |  |  |  |  |
| marketing.delete | yes |  |  |  |  |  | yes |  |  |  |  |
| marketing.read | yes | yes |  |  |  |  | yes | yes | yes |  |  |
| marketing.write | yes |  |  |  |  |  | yes | yes | yes |  |  |
| notes.read | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| notes.write | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| procurement.approve | yes | yes |  |  | yes |  |  |  |  |  |  |
| procurement.delete | yes |  |  |  | yes |  |  |  |  |  |  |
| procurement.read | yes | yes |  |  | yes | yes |  |  |  |  | yes |
| procurement.write | yes |  |  |  | yes | yes |  |  |  |  |  |
| products.delete | yes |  |  |  |  |  |  |  |  |  |  |
| products.read | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| products.verify | yes | yes |  |  |  |  |  |  |  |  |  |
| products.write | yes |  |  |  |  |  |  |  |  |  |  |
| reports.export | yes | yes | yes |  | yes |  | yes |  |  |  | yes |
| reports.read | yes | yes | yes |  | yes |  | yes |  |  |  | yes |
| roles.read | yes |  |  |  |  |  |  |  |  |  |  |
| sales.approve | yes | yes | yes |  |  |  |  |  |  |  |  |
| sales.delete | yes |  | yes |  |  |  |  |  |  |  |  |
| sales.read | yes | yes | yes | yes |  |  |  |  |  | yes | yes |
| sales.write | yes |  | yes | yes |  |  |  |  |  |  |  |
| settings.delete | yes |  |  |  |  |  |  |  |  |  |  |
| settings.read | yes |  |  |  |  |  |  |  |  |  |  |
| settings.write | yes |  |  |  |  |  |  |  |  |  |  |
| sourcing.delete | yes |  |  |  | yes |  |  |  |  |  |  |
| sourcing.read | yes | yes |  |  | yes | yes |  |  |  |  |  |
| sourcing.verify | yes | yes |  |  | yes |  |  |  |  |  |  |
| sourcing.write | yes |  |  |  | yes | yes |  |  |  |  |  |
| support.delete | yes |  |  |  |  |  |  |  |  |  |  |
| support.read | yes | yes | yes |  |  |  |  |  |  | yes |  |
| support.write | yes |  |  |  |  |  |  |  |  | yes |  |
| tasks.all | yes | yes | yes |  | yes |  | yes |  |  |  |  |
| tasks.delete | yes |  |  |  |  |  |  |  |  |  |  |
| tasks.read | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| tasks.write | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| users.delete | yes |  |  |  |  |  |  |  |  |  |  |
| users.read | yes |  |  |  |  |  |  |  |  |  |  |
| users.write | yes |  |  |  |  |  |  |  |  |  |  |
<!-- end -->
