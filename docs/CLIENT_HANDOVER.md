# Handover

## What you receive

- The website, live at https://kolmangrains.netlify.app
- A staff admin with CRM, website editing, products, sourcing, purchasing, quotations, orders, stock, support, marketing and reports
- A customer area
- An Android app and the source of an iPhone app
- A marketing strategy, a 90-day plan and 120 finished creative files
- This documentation and the full source code

## What works today, and what waits

The website and its form work. The admin and customer area **work on a computer but not on the internet yet**: they need a database that belongs to you. The Android app can be installed but has nothing to connect to until then, and has not been tried on a phone. [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) has the steps.

## See it on a computer

```
npm ci
node platform/cli.mjs import-products
node platform/cli.mjs import-marketing
node platform/cli.mjs create-admin --name "Your Name" --email you@example.com
node platform/cli.mjs dev
```

Open the printed link, choose a password, then use http://localhost:8090/admin/.

## Your first week

1. Read [CLIENT_INFORMATION_REGISTER.md](CLIENT_INFORMATION_REGISTER.md) and send what you can.
2. Confirm the wording on the website.
3. Say which products you sell.
4. Decide who your administrators are. Have two.
5. Review the marketing plan. The first post is planned for 11 January 2027. The dates can move.

## Guides by job

| Job | Read |
|---|---|
| Everyone | [ADMIN_GUIDE.md](ADMIN_GUIDE.md) |
| Sales | [CRM_GUIDE.md](CRM_GUIDE.md), [QUOTATION_AND_ORDER_GUIDE.md](QUOTATION_AND_ORDER_GUIDE.md) |
| Support | [CUSTOMER_SUPPORT_GUIDE.md](CUSTOMER_SUPPORT_GUIDE.md) |
| Purchasing | [SOURCING_AND_PROCUREMENT_GUIDE.md](SOURCING_AND_PROCUREMENT_GUIDE.md) |
| Products | [PRODUCT_MANAGEMENT_GUIDE.md](PRODUCT_MANAGEMENT_GUIDE.md) |
| Website | [CMS_GUIDE.md](CMS_GUIDE.md) |
| Marketing | [MARKETING_STRATEGY.md](MARKETING_STRATEGY.md), [MARKETING_OPERATIONS_GUIDE.md](MARKETING_OPERATIONS_GUIDE.md) |
| Technical | [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md), [SECURITY_REVIEW.md](SECURITY_REVIEW.md) |

## Regular care

| When | What |
|---|---|
| Daily | New enquiries and support requests |
| Weekly | Backup, email outbox, approvals |
| Monthly | Users who left, software updates, reports |
| Every three months | Practise restoring a backup |

## Ownership

Put the domain, Netlify, database, email and store accounts in the company's name with two administrators. Confirm with the developer who owns the GitHub repository after handover.
