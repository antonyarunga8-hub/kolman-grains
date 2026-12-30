# Screenshot inventory

117 JPEG pictures of the software running. `node platform/test/shots.mjs` takes the website, admin and customer pictures and writes this list.

- People, companies, quotations, orders, suppliers and tickets named TEST are test data in a throwaway database. They are not customers, sales or results.
- The product list and the 90-day calendar are the real imports. Products stay hidden from visitors until the client confirms them.
- For the website, admin and customer pictures, "Pass" means that, when the picture was taken, the screen had no script error, no sideways scrolling, no broken picture and no automatic WCAG 2.2 AA finding. It does not prove the workflow behind it. That evidence is in [QA_REPORT.md](../docs/QA_REPORT.md).
- Android pictures come from the real app code drawn by Robolectric against the real server. For them "Pass" means the screen test that drew the picture passed. No automatic accessibility check ran on them, and no phone or emulator was used.
- There are no iOS pictures. They need a Mac, see [IOS_GUIDE.md](../docs/IOS_GUIDE.md).

## admin

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Audit log | [audit-log.jpg](admin/audit-log.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Client information register | [client-information.jpg](admin/client-information.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Company details | [company-details.jpg](admin/company-details.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Admin dashboard on a phone | [dashboard-phone.jpg](admin/dashboard-phone.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Admin dashboard | [dashboard.jpg](admin/dashboard.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Staff sign-in | [login.jpg](admin/login.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Reports | [reports.jpg](admin/reports.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Search across records | [search.jpg](admin/search.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Users and roles | [users.jpg](admin/users.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## android

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Account | [account.jpg](android/account.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Documents | [documents.jpg](android/documents.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Enquiries | [enquiries.jpg](android/enquiries.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Enquiry errors | [enquiry-errors.jpg](android/enquiry-errors.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Enquiry received | [enquiry-received.jpg](android/enquiry-received.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Enquiry | [enquiry.jpg](android/enquiry.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Guide | [guide.jpg](android/guide.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Guides | [guides.jpg](android/guides.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Home | [home.jpg](android/home.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Offline | [offline.jpg](android/offline.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Order | [order.jpg](android/order.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Products | [products.jpg](android/products.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Quotation | [quotation.jpg](android/quotation.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Quotations | [quotations.jpg](android/quotations.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Range storage item | [range-storage-item.jpg](android/range-storage-item.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Range storage | [range-storage.jpg](android/range-storage.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Settings | [settings.jpg](android/settings.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Sign in | [sign-in.jpg](android/sign-in.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Staff lead | [staff-lead.jpg](android/staff-lead.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Staff leads | [staff-leads.jpg](android/staff-leads.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Staff records | [staff-records.jpg](android/staff-records.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Staff work | [staff-work.jpg](android/staff-work.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Support request | [support-request.jpg](android/support-request.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |
| Support | [support.jpg](android/support.jpg) | 411 x 891 dp | Robolectric, Android 14 graphics, no phone or emulator | bafef33 | 2026-12-29 | Pass |

## cms

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Website content list | [content.jpg](cms/content.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| New article | [new-article.jpg](cms/new-article.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Page editor | [page-editor.jpg](cms/page-editor.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Publishing workflow, after “Save draft” | [publishing-1.jpg](cms/publishing-1.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Publishing workflow, after “Send for review” | [publishing-2.jpg](cms/publishing-2.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Publishing workflow, after “Approve” | [publishing-3.jpg](cms/publishing-3.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Publishing workflow, after “Publish now” | [publishing-4.jpg](cms/publishing-4.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## crm

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Customer details | [customer.jpg](crm/customer.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Enquiries | [enquiries.jpg](crm/enquiries.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Lead details | [lead.jpg](crm/lead.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Lead list | [leads.jpg](crm/leads.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| CRM pipeline on a phone | [pipeline-phone.jpg](crm/pipeline-phone.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| CRM pipeline | [pipeline.jpg](crm/pipeline.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## marketing/analytics

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Report: Content calendar progress | [content-plan.jpg](marketing/analytics/content-plan.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Report: Marketing results | [marketing-results.jpg](marketing/analytics/marketing-results.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## marketing/campaigns

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Campaign details | [campaign.jpg](marketing/campaigns/campaign.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Campaigns | [list.jpg](marketing/campaigns/list.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## marketing/content-calendar

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| 90-day calendar, April 2027 | [april.jpg](marketing/content-calendar/april.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Calendar entry with creative | [entry.jpg](marketing/content-calendar/entry.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| 90-day calendar, February 2027 | [february.jpg](marketing/content-calendar/february.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| 90-day calendar on a phone | [january-phone.jpg](marketing/content-calendar/january-phone.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| 90-day calendar, January 2027 | [january.jpg](marketing/content-calendar/january.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| 90-day calendar, March 2027 | [march.jpg](marketing/content-calendar/march.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## marketing/creative-library

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Creative library | [library.jpg](marketing/creative-library/library.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## orders

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Order list | [list.jpg](orders/list.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Order with shipment | [order.jpg](orders/order.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## procurement

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Purchase order awaiting approval | [purchase-order.jpg](procurement/purchase-order.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Purchase orders | [purchase-orders.jpg](procurement/purchase-orders.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## products

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Product list | [list.jpg](products/list.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Product with verification | [product.jpg](products/product.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Stock levels | [stock.jpg](products/stock.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## quotations

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Quotation list | [list.jpg](quotations/list.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Quotation | [quotation.jpg](quotations/quotation.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## sourcing

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Sourcing request with supplier comparison | [comparison.jpg](sourcing/comparison.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Sourcing requests | [requests.jpg](sourcing/requests.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Supplier with evidence | [supplier.jpg](sourcing/supplier.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Supplier list | [suppliers.jpg](sourcing/suppliers.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## support

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| Support tickets | [list.jpg](support/list.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Support ticket conversation | [ticket.jpg](support/ticket.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## website/desktop

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| About | [about.jpg](website/desktop/about.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn article | [article.jpg](website/desktop/article.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Enquiry form with missing answers | [contact-errors.jpg](website/desktop/contact-errors.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Contact and enquiry form | [contact.jpg](website/desktop/contact.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer area | [customer-area.jpg](website/desktop/customer-area.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer sign-in | [customer-login.jpg](website/desktop/customer-login.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer quotation | [customer-quotation.jpg](website/desktop/customer-quotation.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain analysers range | [grain-analysers.jpg](website/desktop/grain-analysers.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain drying range | [grain-drying.jpg](website/desktop/grain-drying.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain monitoring range | [grain-monitoring.jpg](website/desktop/grain-monitoring.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain storage range | [grain-storage.jpg](website/desktop/grain-storage.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Homepage | [home.jpg](website/desktop/home.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn | [learn.jpg](website/desktop/learn.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Page not found | [not-found.jpg](website/desktop/not-found.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Sustainability | [sustainability.jpg](website/desktop/sustainability.jpg) | 1440 x 900 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## website/mobile

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| About | [about.jpg](website/mobile/about.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn article | [article.jpg](website/mobile/article.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Enquiry form with missing answers | [contact-errors.jpg](website/mobile/contact-errors.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Contact and enquiry form | [contact.jpg](website/mobile/contact.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer area | [customer-area.jpg](website/mobile/customer-area.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer sign-in | [customer-login.jpg](website/mobile/customer-login.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer quotation | [customer-quotation.jpg](website/mobile/customer-quotation.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain analysers range | [grain-analysers.jpg](website/mobile/grain-analysers.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain drying range | [grain-drying.jpg](website/mobile/grain-drying.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain monitoring range | [grain-monitoring.jpg](website/mobile/grain-monitoring.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain storage range | [grain-storage.jpg](website/mobile/grain-storage.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Homepage | [home.jpg](website/mobile/home.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn | [learn.jpg](website/mobile/learn.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Page not found | [not-found.jpg](website/mobile/not-found.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Sustainability | [sustainability.jpg](website/mobile/sustainability.jpg) | 390 x 844 | Chrome | 8de8c98 | 2026-12-29 | Pass |

## website/tablet

| Screen | File | Viewport | Device | Commit | Date | Result |
|---|---|---|---|---|---|---|
| About | [about.jpg](website/tablet/about.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn article | [article.jpg](website/tablet/article.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Enquiry form with missing answers | [contact-errors.jpg](website/tablet/contact-errors.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Contact and enquiry form | [contact.jpg](website/tablet/contact.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer area | [customer-area.jpg](website/tablet/customer-area.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer sign-in | [customer-login.jpg](website/tablet/customer-login.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Customer quotation | [customer-quotation.jpg](website/tablet/customer-quotation.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain analysers range | [grain-analysers.jpg](website/tablet/grain-analysers.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain drying range | [grain-drying.jpg](website/tablet/grain-drying.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain monitoring range | [grain-monitoring.jpg](website/tablet/grain-monitoring.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Grain storage range | [grain-storage.jpg](website/tablet/grain-storage.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Homepage | [home.jpg](website/tablet/home.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Learn | [learn.jpg](website/tablet/learn.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Page not found | [not-found.jpg](website/tablet/not-found.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
| Sustainability | [sustainability.jpg](website/tablet/sustainability.jpg) | 768 x 1024 | Chrome | 8de8c98 | 2026-12-29 | Pass |
