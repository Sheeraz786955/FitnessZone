# FitZone Fitness · Phase 07 settings audit

## Findings and changes

| Area | Existing behavior | Phase 07 result |
| --- | --- | --- |
| General | Stored identity, partly hardcoded branding, no general editor | Edit name, tagline, description and compressed logo. Public pages, login, browser title, admin branding and print views read the stored identity. PKR, English, Karachi time and the theme remain fixed. |
| Contact and hours | Stored contact fields and hours lacked editors | Edit phone, WhatsApp, email, address and one daily time range. Public contact links, hours and manual message text use the relevant values. |
| Membership plans | Four fixed durations with working plan editor | Settings links directly to that editor. Changes affect public offers and future pricing. Existing subscription snapshots stay intact. |
| Admission and training | Existing fee switches, prices, obligation tracking and reasoned waivers | Reused the fee and waiver forms. Saving fees leaves previous obligations, payments and training snapshots intact. |
| Notifications | Reminder controls were separate | Both periods are editable in Settings. Notifications links to the same controls. Saving reevaluates reminders. |
| Receipts | No footer editor, incomplete contact and logo snapshots | New receipts capture the configured footer, branding and contact details. Old snapshots keep their original data. The new default footer applies to fresh settings only. |
| Public website | Built-in lists and FAQs, no public content editor | Editable facilities, benefits, FAQs and application availability. Empty lists use defaults. Default FAQ answers follow hours and rates. Custom answers are literal text. Closed applications show feedback even at a direct link. Trainer visibility stays in trainer management. |
| Data management | Storage validation and raw recovery download existed | Added capacity estimates, export, validated import preview, replacement, demo reset and confirmed clear. |

## Safeguards

Save sections individually. The shared settings and plan guard tracks edited forms, offers discard and prompts on navigation. Validation covers contact formats, daily time ordering, reminder ranges, images, required text and complete FAQ pairs. Failed writes report errors.

Backups contain the v2 gym dataset including photos, historical snapshots, settings, notifications, logs and counters. Login state and sidebar preferences are separate. Restore checks schema version, IDs, counters, relationships, financial arithmetic and snapshot consistency before replacement. Review counts and download current records first. Replacement requires confirmation and reloads the app. A temporary login ends on reload.

Reset creates fresh fictional data. Clear requires typing DELETE and confirmation. It keeps the current four plans, resets settings to defaults and leaves operational collections empty across refreshes. Storage writes check revisions and validate a draft before a single LocalStorage update.

## Verification

| Command | Result |
| --- | --- |
| npm run build | TypeScript and production Vite build passed |
| npm test | 41 of 41 passed across seven files |
| npm run e2e | 25 of 25 passed in Chrome |

Tests used fictional records in isolated browser contexts or mocked storage. Coverage included mobile settings, validation, navigation protection, discard, reload, public content and availability, plans, fees, waivers, trainer visibility, reminder settings, receipt history, JSON download and restore, invalid files, destructive confirmations and simulated quota failure. No live gym records were reset.

## Limits

Storage is local to the current browser profile and origin. Local data and downloaded JSON are unencrypted. Keep files private. Restore accepts compatible v2 files only and replaces the dataset without merging. The 3 MiB target uses an estimated UTF-16 size with a warning at 90%. Actual quotas vary. The last export time records the browser download request. Verify the saved file before replacing records because the page cannot confirm completion on disk.
