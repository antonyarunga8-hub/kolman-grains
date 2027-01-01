# Screenshot inventory

134 JPEG screenshots of the software running, in [assets/system-snapshots](../assets/system-snapshots). `node platform/test/mobile.mjs --pictures` takes the Android ones, `node platform/test/shots.mjs` takes the rest and writes this list.

## What they show

- **No invented records.** The database behind them holds the real page content, the real product list and the real marketing plan. Nothing else was typed in, so CRM, sourcing, quotation, order and support screens show their empty state. That is the true state of a new installation.
- **The account is neutral.** "Local administrator" exists only in the throwaway database the screenshots were taken from.
- **Products are not on sale.** They come from the product list on the website and stay hidden from visitors until the client confirms them.
- **They are from a local copy**, built from the commit named in each row plus the changes committed with the pictures. They are not pictures of the live site.

## How to read the columns

- **QA** is "Pass" when the screen had no script error, no sideways scrolling, no broken picture and no automatic WCAG 2.2 AA finding at that moment. For Android it means the screen test that drew the picture passed.
- **Verified feature:** "Yes" means an automated test opens the screen, and the server behind it has passing tests with separate test data, see [QA_REPORT.md](QA_REPORT.md). "Yes, form" means the picture shows an unfilled or refused form, and sending one is tested too. It does not mean the feature has been used online or by real customers.
- **Android** screens are the real app code drawn by Robolectric. No phone or emulator was used.

## Website

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [about-desktop.jpg](../assets/system-snapshots/website/desktop/about-desktop.jpg) | About | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3835 | Pass | Yes |
| [article-desktop.jpg](../assets/system-snapshots/website/desktop/article-desktop.jpg) | Learn article | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3696 | Pass | Yes |
| [contact-desktop.jpg](../assets/system-snapshots/website/desktop/contact-desktop.jpg) | Contact and enquiry form, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [contact-errors-desktop.jpg](../assets/system-snapshots/website/desktop/contact-errors-desktop.jpg) | Enquiry form with missing answers | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3290 | Pass | Yes, form |
| [contact-full-desktop.jpg](../assets/system-snapshots/website/desktop/contact-full-desktop.jpg) | Contact and enquiry form, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 2767 | Pass | Yes, form |
| [customer-login-desktop.jpg](../assets/system-snapshots/website/desktop/customer-login-desktop.jpg) | Customer sign-in | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [footer-desktop.jpg](../assets/system-snapshots/website/desktop/footer-desktop.jpg) | Footer | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [homepage-desktop.jpg](../assets/system-snapshots/website/desktop/homepage-desktop.jpg) | Homepage, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [homepage-full-desktop.jpg](../assets/system-snapshots/website/desktop/homepage-full-desktop.jpg) | Homepage, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 7372 | Pass | Yes |
| [image-credits-desktop.jpg](../assets/system-snapshots/website/desktop/image-credits-desktop.jpg) | Image credits | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3231 | Pass | Yes |
| [learn-desktop.jpg](../assets/system-snapshots/website/desktop/learn-desktop.jpg) | Learn | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 5012 | Pass | Yes |
| [not-found-desktop.jpg](../assets/system-snapshots/website/desktop/not-found-desktop.jpg) | Page not found | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 988 | Pass | Yes |
| [privacy-desktop.jpg](../assets/system-snapshots/website/desktop/privacy-desktop.jpg) | Privacy notice | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1984 | Pass | Yes |
| [product-grain-analysers-desktop.jpg](../assets/system-snapshots/website/desktop/product-grain-analysers-desktop.jpg) | Product range: grain analysers | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 5126 | Pass | Yes |
| [product-grain-drying-desktop.jpg](../assets/system-snapshots/website/desktop/product-grain-drying-desktop.jpg) | Product range: grain drying | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 5330 | Pass | Yes |
| [product-grain-monitoring-desktop.jpg](../assets/system-snapshots/website/desktop/product-grain-monitoring-desktop.jpg) | Product range: grain monitoring | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 6231 | Pass | Yes |
| [product-grain-storage-desktop.jpg](../assets/system-snapshots/website/desktop/product-grain-storage-desktop.jpg) | Product range: grain storage, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [product-grain-storage-full-desktop.jpg](../assets/system-snapshots/website/desktop/product-grain-storage-full-desktop.jpg) | Product range: grain storage, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 5208 | Pass | Yes |
| [sustainability-desktop.jpg](../assets/system-snapshots/website/desktop/sustainability-desktop.jpg) | Sustainability | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3139 | Pass | Yes |
| [about-mobile.jpg](../assets/system-snapshots/website/mobile/about-mobile.jpg) | About | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 5518 | Pass | Yes |
| [article-mobile.jpg](../assets/system-snapshots/website/mobile/article-mobile.jpg) | Learn article | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 6201 | Pass | Yes |
| [contact-errors-mobile.jpg](../assets/system-snapshots/website/mobile/contact-errors-mobile.jpg) | Enquiry form with missing answers | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 4879 | Pass | Yes, form |
| [contact-full-mobile.jpg](../assets/system-snapshots/website/mobile/contact-full-mobile.jpg) | Contact and enquiry form, whole page | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 4260 | Pass | Yes, form |
| [contact-mobile.jpg](../assets/system-snapshots/website/mobile/contact-mobile.jpg) | Contact and enquiry form, first view | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes, form |
| [customer-login-mobile.jpg](../assets/system-snapshots/website/mobile/customer-login-mobile.jpg) | Customer sign-in | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [footer-mobile.jpg](../assets/system-snapshots/website/mobile/footer-mobile.jpg) | Footer | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [homepage-full-mobile.jpg](../assets/system-snapshots/website/mobile/homepage-full-mobile.jpg) | Homepage, whole page | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 9742 | Pass | Yes |
| [homepage-mobile.jpg](../assets/system-snapshots/website/mobile/homepage-mobile.jpg) | Homepage, first view | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [image-credits-mobile.jpg](../assets/system-snapshots/website/mobile/image-credits-mobile.jpg) | Image credits | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 4821 | Pass | Yes |
| [learn-mobile.jpg](../assets/system-snapshots/website/mobile/learn-mobile.jpg) | Learn | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 9232 | Pass | Yes |
| [navigation-mobile.jpg](../assets/system-snapshots/website/mobile/navigation-mobile.jpg) | Open menu | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [not-found-mobile.jpg](../assets/system-snapshots/website/mobile/not-found-mobile.jpg) | Page not found | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 1562 | Pass | Yes |
| [privacy-mobile.jpg](../assets/system-snapshots/website/mobile/privacy-mobile.jpg) | Privacy notice | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 2787 | Pass | Yes |
| [product-grain-analysers-mobile.jpg](../assets/system-snapshots/website/mobile/product-grain-analysers-mobile.jpg) | Product range: grain analysers | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 7900 | Pass | Yes |
| [product-grain-drying-mobile.jpg](../assets/system-snapshots/website/mobile/product-grain-drying-mobile.jpg) | Product range: grain drying | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 8189 | Pass | Yes |
| [product-grain-monitoring-mobile.jpg](../assets/system-snapshots/website/mobile/product-grain-monitoring-mobile.jpg) | Product range: grain monitoring | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 9016 | Pass | Yes |
| [product-grain-storage-full-mobile.jpg](../assets/system-snapshots/website/mobile/product-grain-storage-full-mobile.jpg) | Product range: grain storage, whole page | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 8487 | Pass | Yes |
| [product-grain-storage-mobile.jpg](../assets/system-snapshots/website/mobile/product-grain-storage-mobile.jpg) | Product range: grain storage, first view | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [sustainability-mobile.jpg](../assets/system-snapshots/website/mobile/sustainability-mobile.jpg) | Sustainability | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 4926 | Pass | Yes |
| [about-tablet.jpg](../assets/system-snapshots/website/tablet/about-tablet.jpg) | About | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 4934 | Pass | Yes |
| [article-tablet.jpg](../assets/system-snapshots/website/tablet/article-tablet.jpg) | Learn article | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 4460 | Pass | Yes |
| [contact-errors-tablet.jpg](../assets/system-snapshots/website/tablet/contact-errors-tablet.jpg) | Enquiry form with missing answers | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 4192 | Pass | Yes, form |
| [contact-full-tablet.jpg](../assets/system-snapshots/website/tablet/contact-full-tablet.jpg) | Contact and enquiry form, whole page | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 3669 | Pass | Yes, form |
| [contact-tablet.jpg](../assets/system-snapshots/website/tablet/contact-tablet.jpg) | Contact and enquiry form, first view | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1024 | Pass | Yes, form |
| [customer-login-tablet.jpg](../assets/system-snapshots/website/tablet/customer-login-tablet.jpg) | Customer sign-in | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1024 | Pass | Yes |
| [footer-tablet.jpg](../assets/system-snapshots/website/tablet/footer-tablet.jpg) | Footer | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1024 | Pass | Yes |
| [homepage-full-tablet.jpg](../assets/system-snapshots/website/tablet/homepage-full-tablet.jpg) | Homepage, whole page | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 9245 | Pass | Yes |
| [homepage-tablet.jpg](../assets/system-snapshots/website/tablet/homepage-tablet.jpg) | Homepage, first view | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1024 | Pass | Yes |
| [image-credits-tablet.jpg](../assets/system-snapshots/website/tablet/image-credits-tablet.jpg) | Image credits | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 4059 | Pass | Yes |
| [learn-tablet.jpg](../assets/system-snapshots/website/tablet/learn-tablet.jpg) | Learn | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 6120 | Pass | Yes |
| [not-found-tablet.jpg](../assets/system-snapshots/website/tablet/not-found-tablet.jpg) | Page not found | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1091 | Pass | Yes |
| [privacy-tablet.jpg](../assets/system-snapshots/website/tablet/privacy-tablet.jpg) | Privacy notice | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 2026 | Pass | Yes |
| [product-grain-analysers-tablet.jpg](../assets/system-snapshots/website/tablet/product-grain-analysers-tablet.jpg) | Product range: grain analysers | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 6009 | Pass | Yes |
| [product-grain-drying-tablet.jpg](../assets/system-snapshots/website/tablet/product-grain-drying-tablet.jpg) | Product range: grain drying | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 6573 | Pass | Yes |
| [product-grain-monitoring-tablet.jpg](../assets/system-snapshots/website/tablet/product-grain-monitoring-tablet.jpg) | Product range: grain monitoring | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 8136 | Pass | Yes |
| [product-grain-storage-full-tablet.jpg](../assets/system-snapshots/website/tablet/product-grain-storage-full-tablet.jpg) | Product range: grain storage, whole page | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 6242 | Pass | Yes |
| [product-grain-storage-tablet.jpg](../assets/system-snapshots/website/tablet/product-grain-storage-tablet.jpg) | Product range: grain storage, first view | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1024 | Pass | Yes |
| [sustainability-tablet.jpg](../assets/system-snapshots/website/tablet/sustainability-tablet.jpg) | Sustainability | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 4088 | Pass | Yes |

## Admin

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [admin-dashboard-desktop.jpg](../assets/system-snapshots/admin/admin-dashboard-desktop.jpg) | Admin dashboard | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 955 | Pass | Yes |
| [admin-dashboard-mobile.jpg](../assets/system-snapshots/admin/admin-dashboard-mobile.jpg) | Admin dashboard | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 1927 | Pass | Yes |
| [admin-dashboard-tablet.jpg](../assets/system-snapshots/admin/admin-dashboard-tablet.jpg) | Admin dashboard | Web | 768 x 1024, Chrome | 2027-01-01 | 982e96d | 768 x 1156 | Pass | Yes |
| [admin-login-desktop.jpg](../assets/system-snapshots/admin/admin-login-desktop.jpg) | Staff sign-in | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [admin-login-mobile.jpg](../assets/system-snapshots/admin/admin-login-mobile.jpg) | Staff sign-in | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [audit-log-desktop.jpg](../assets/system-snapshots/admin/audit-log-desktop.jpg) | Audit log | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1479 | Pass | Yes |
| [automation-desktop.jpg](../assets/system-snapshots/admin/automation-desktop.jpg) | Automation rules | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [client-information-desktop.jpg](../assets/system-snapshots/admin/client-information-desktop.jpg) | Client information register | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1402 | Pass | Yes, form |
| [company-details-desktop.jpg](../assets/system-snapshots/admin/company-details-desktop.jpg) | Company details | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [email-outbox-desktop.jpg](../assets/system-snapshots/admin/email-outbox-desktop.jpg) | Email outbox | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [message-templates-desktop.jpg](../assets/system-snapshots/admin/message-templates-desktop.jpg) | Message templates | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1347 | Pass | Yes |
| [reports-desktop.jpg](../assets/system-snapshots/admin/reports-desktop.jpg) | Reports | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [roles-desktop.jpg](../assets/system-snapshots/admin/roles-desktop.jpg) | Roles and permissions | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1248 | Pass | Yes |
| [users-desktop.jpg](../assets/system-snapshots/admin/users-desktop.jpg) | Users | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## CRM

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [crm-communications-desktop.jpg](../assets/system-snapshots/crm/crm-communications-desktop.jpg) | Communications | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-contacts-desktop.jpg](../assets/system-snapshots/crm/crm-contacts-desktop.jpg) | Contacts | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-customer-form-desktop.jpg](../assets/system-snapshots/crm/crm-customer-form-desktop.jpg) | New customer form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [crm-customers-desktop.jpg](../assets/system-snapshots/crm/crm-customers-desktop.jpg) | Customers | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-enquiries-desktop.jpg](../assets/system-snapshots/crm/crm-enquiries-desktop.jpg) | Enquiries | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-lead-form-desktop.jpg](../assets/system-snapshots/crm/crm-lead-form-desktop.jpg) | New lead form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [crm-leads-desktop.jpg](../assets/system-snapshots/crm/crm-leads-desktop.jpg) | Leads | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-organisations-desktop.jpg](../assets/system-snapshots/crm/crm-organisations-desktop.jpg) | Organisations | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-pipeline-desktop.jpg](../assets/system-snapshots/crm/crm-pipeline-desktop.jpg) | CRM pipeline | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [crm-pipeline-mobile.jpg](../assets/system-snapshots/crm/crm-pipeline-mobile.jpg) | CRM pipeline | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 844 | Pass | Yes |
| [crm-tasks-desktop.jpg](../assets/system-snapshots/crm/crm-tasks-desktop.jpg) | Tasks | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## CMS

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [cms-content-desktop.jpg](../assets/system-snapshots/cms/cms-content-desktop.jpg) | Website content list | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1976 | Pass | Yes |
| [cms-media-desktop.jpg](../assets/system-snapshots/cms/cms-media-desktop.jpg) | Documents and media | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1497 | Pass | Yes |
| [cms-new-article-desktop.jpg](../assets/system-snapshots/cms/cms-new-article-desktop.jpg) | New article | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1514 | Pass | Yes |
| [cms-page-editor-desktop.jpg](../assets/system-snapshots/cms/cms-page-editor-desktop.jpg) | Page editor, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [cms-page-editor-full-desktop.jpg](../assets/system-snapshots/cms/cms-page-editor-full-desktop.jpg) | Page editor, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 6065 | Pass | Yes |
| [cms-redirects-desktop.jpg](../assets/system-snapshots/cms/cms-redirects-desktop.jpg) | Redirects | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Products and stock

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [product-categories-desktop.jpg](../assets/system-snapshots/products/product-categories-desktop.jpg) | Product categories | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [product-details-desktop.jpg](../assets/system-snapshots/products/product-details-desktop.jpg) | Product details and verification, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [product-details-full-desktop.jpg](../assets/system-snapshots/products/product-details-full-desktop.jpg) | Product details and verification, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 1529 | Pass | Yes |
| [product-form-desktop.jpg](../assets/system-snapshots/products/product-form-desktop.jpg) | New product form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [products-list-desktop.jpg](../assets/system-snapshots/products/products-list-desktop.jpg) | Product list | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 920 | Pass | Yes |
| [stock-desktop.jpg](../assets/system-snapshots/products/stock-desktop.jpg) | Stock levels | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [warehouses-desktop.jpg](../assets/system-snapshots/products/warehouses-desktop.jpg) | Warehouses | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Sourcing

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [sourcing-request-form-desktop.jpg](../assets/system-snapshots/sourcing/sourcing-request-form-desktop.jpg) | New sourcing request form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [sourcing-requests-desktop.jpg](../assets/system-snapshots/sourcing/sourcing-requests-desktop.jpg) | Sourcing requests | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [supplier-form-desktop.jpg](../assets/system-snapshots/sourcing/supplier-form-desktop.jpg) | New supplier form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [supplier-quotations-desktop.jpg](../assets/system-snapshots/sourcing/supplier-quotations-desktop.jpg) | Supplier quotations | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [suppliers-desktop.jpg](../assets/system-snapshots/sourcing/suppliers-desktop.jpg) | Suppliers | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Procurement

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [purchase-order-form-desktop.jpg](../assets/system-snapshots/procurement/purchase-order-form-desktop.jpg) | New purchase order form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [purchase-orders-desktop.jpg](../assets/system-snapshots/procurement/purchase-orders-desktop.jpg) | Purchase orders | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Quotations

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [quotation-form-desktop.jpg](../assets/system-snapshots/quotations/quotation-form-desktop.jpg) | New quotation form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [quotations-list-desktop.jpg](../assets/system-snapshots/quotations/quotations-list-desktop.jpg) | Quotations | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Orders

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [orders-list-desktop.jpg](../assets/system-snapshots/orders/orders-list-desktop.jpg) | Orders | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [shipments-desktop.jpg](../assets/system-snapshots/orders/shipments-desktop.jpg) | Shipments | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Support

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [support-ticket-form-desktop.jpg](../assets/system-snapshots/support/support-ticket-form-desktop.jpg) | New ticket form | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes, form |
| [support-tickets-desktop.jpg](../assets/system-snapshots/support/support-tickets-desktop.jpg) | Support tickets | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Marketing

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [marketing-calendar-april-desktop.jpg](../assets/system-snapshots/marketing/marketing-calendar-april-desktop.jpg) | 90-day calendar, April 2027 | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-calendar-entry-desktop.jpg](../assets/system-snapshots/marketing/marketing-calendar-entry-desktop.jpg) | Calendar entry with creative | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 2074 | Pass | Yes |
| [marketing-calendar-february-desktop.jpg](../assets/system-snapshots/marketing/marketing-calendar-february-desktop.jpg) | 90-day calendar, February 2027 | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-calendar-january-desktop.jpg](../assets/system-snapshots/marketing/marketing-calendar-january-desktop.jpg) | 90-day calendar, January 2027 | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-calendar-january-mobile.jpg](../assets/system-snapshots/marketing/marketing-calendar-january-mobile.jpg) | 90-day calendar, January 2027 | Web | 390 x 844, Chrome | 2027-01-01 | 982e96d | 390 x 1635 | Pass | Yes |
| [marketing-calendar-march-desktop.jpg](../assets/system-snapshots/marketing/marketing-calendar-march-desktop.jpg) | 90-day calendar, March 2027 | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 903 | Pass | Yes |
| [marketing-campaign-details-desktop.jpg](../assets/system-snapshots/marketing/marketing-campaign-details-desktop.jpg) | Campaign details | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 2625 | Pass | Yes |
| [marketing-campaigns-desktop.jpg](../assets/system-snapshots/marketing/marketing-campaigns-desktop.jpg) | Campaigns | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-creative-library-desktop.jpg](../assets/system-snapshots/marketing/marketing-creative-library-desktop.jpg) | Creative library, first view | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-creative-library-full-desktop.jpg](../assets/system-snapshots/marketing/marketing-creative-library-full-desktop.jpg) | Creative library, whole page | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 3315 | Pass | Yes |
| [marketing-report-content-plan-desktop.jpg](../assets/system-snapshots/marketing/marketing-report-content-plan-desktop.jpg) | Report: Content calendar progress | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 2270 | Pass | Yes |
| [marketing-results-desktop.jpg](../assets/system-snapshots/marketing/marketing-results-desktop.jpg) | Results | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |
| [marketing-social-accounts-desktop.jpg](../assets/system-snapshots/marketing/marketing-social-accounts-desktop.jpg) | Social accounts | Web | 1440 x 900, Chrome | 2027-01-01 | 982e96d | 1440 x 900 | Pass | Yes |

## Android app

| File | Screen | Platform | Viewport and device | Captured | Commit | JPEG size | QA | Verified feature |
|---|---|---|---|---|---|---|---|---|
| [android-dashboard.jpg](../assets/system-snapshots/android/android-dashboard.jpg) | Dashboard | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-enquiry-errors.jpg](../assets/system-snapshots/android/android-enquiry-errors.jpg) | Enquiry errors | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes, form |
| [android-enquiry.jpg](../assets/system-snapshots/android/android-enquiry.jpg) | Enquiry | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-guide.jpg](../assets/system-snapshots/android/android-guide.jpg) | Guide | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-guides.jpg](../assets/system-snapshots/android/android-guides.jpg) | Guides | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-home.jpg](../assets/system-snapshots/android/android-home.jpg) | Home | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-leads-empty.jpg](../assets/system-snapshots/android/android-leads-empty.jpg) | Leads empty | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-login.jpg](../assets/system-snapshots/android/android-login.jpg) | Login | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-product-item.jpg](../assets/system-snapshots/android/android-product-item.jpg) | Product item | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-product-range.jpg](../assets/system-snapshots/android/android-product-range.jpg) | Product range | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-products.jpg](../assets/system-snapshots/android/android-products.jpg) | Products | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |
| [android-records.jpg](../assets/system-snapshots/android/android-records.jpg) | Records | Android | 411 x 891 dp, Robolectric, Android 14 graphics (not a phone or emulator) | 2027-01-01 | 2d757e7 | 822 x 1782 | Pass | Yes |

## Not captured

| Screen | Why |
|---|---|
| Lead, customer, enquiry, supplier, sourcing comparison, purchase order, quotation, order and ticket details | They need a real record and none exists. They work, and are tested with test data that is not published here. |
| Quotation PDF, email as received | No real quotation exists, and no email provider is connected. |
| Customer area after sign-in (web and Android) | No customer has an account. |
| Enquiry confirmation | Sending one would create an invented enquiry. |
| Marketing results with figures | No post has been published, so there are no results. |
| iOS, every screen | The app has never been compiled. That needs a Mac with Xcode. |
| Android on a phone or emulator | Neither was available. |
| Supplier portal, online payment, automatic social posting | Not implemented. |
