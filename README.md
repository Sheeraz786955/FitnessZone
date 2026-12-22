# FitZone Fitness · Phase 03

Use Node 26 and npm 11 (tested versions). Run `npm ci`, then `npm run dev`. Open the URL Vite prints and choose Administrator login, or append `#/login`.

Demo account **admin@fitzone.com** / **FitZone@123**. Remember me saves a boolean in fitzone_auth_v2. Otherwise refreshing signs you out. Logout leaves records and the sidebar preference (fitzone_ui_v2) intact. Anyone with browser access can bypass this demonstration. Never enter sensitive information.

## Checks and deployment

- `npm test` runs Vitest with isolated storage.
- `npm run build` checks TypeScript and creates dist. Serve that directory on HTTPS or localhost for crypto.randomUUID. Hash routing needs no rewrite rules.
- `npm run preview` serves the build locally. Stop preview before running `npm run e2e`, which starts its own preview on port 4187 and uses installed Google Chrome with isolated contexts.

## Data

src/schemas and src/types define version 2. src/data creates fictional Karachi-relative records only when fitzone_data_v2 is absent. The Zustand store calls src/services/storage to validate a draft, check the revision and persist one JSON value before publishing changes. Use nextCode on drafts. Revisions detect stale edits but cannot lock simultaneous writes.

LocalStorage is unencrypted and scoped to this browser profile and origin, including port. No cross-device sync or backend exists. If storage is blocked, allow site storage and retry. For invalid JSON or unsupported data, download the original before any manual repair. Do not clear site storage to troubleshoot. Full restore, migration and reset workflows are deferred.

The public website reads saved settings and uses demo content for empty facility, benefit and FAQ lists. Use Membership plans to edit prices and availability, and Settings for admission waivers and training fees. Choose Subscribe Now to submit a pending request. Open Requests in the administrator dashboard in the same browser profile and origin. Refresh an already open tab before reviewing. Select a matching member or create one, check the fees and confirm approval. Members also supports walk-in registration with an optional initial manual payment, photo editing, archive and restore. Approval and registration leave activation dates unset until Phase 04. No online payments or member accounts are available. Prices are stored in paisa. Admission utilities operate on a draft and distinguish outstanding balances from amounts already billed. All prices, contacts and hours are fictional defaults.

## Local photography

Images are bundled under src/assets and require no network requests at runtime. [Unsplash license](https://unsplash.com/license).

- [gym0.jpg](https://images.unsplash.com/photo-1517836357463-d25dfeac3438)
- [gym1.jpg](https://images.unsplash.com/photo-1534438327276-14e5300c3a48)
- [gym2.jpg](https://images.unsplash.com/photo-1517963879433-6ad2b056d712)
- [gym3.jpg](https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e)
- [gym4.jpg](https://images.unsplash.com/photo-1538805060514-97d9cc17730c)
- [gym5.jpg](https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b)

