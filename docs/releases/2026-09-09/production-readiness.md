# September 9 production release

Cohorts begin October 13, 2026. Meeting times and participation remain unconfirmed.

## Email

Buffalo Projects uses the existing Resend Pro workspace with its own verified sending domain, `mail.buffaloprojects.com`. The `Buffalo Projects production` key has sending-only permission restricted to that domain. The key is stored only as a sensitive production `SMTP_PASS` variable in Vercel project `buffaloprojects`. No new subscription was created and existing Strelva keys were not changed.

Production SMTP uses `smtp.resend.com:465`, username `resend`, and sender `"Buffalo Projects" <hello@mail.buffaloprojects.com>`. `COHORT_INTEREST_ENABLED=true` is a readable operational setting; `COHORT_INTEREST_ID_SECRET` remains unchanged. The live signup form sent a confirmation email on September 9 at 3:30 p.m. Eastern. Resend recorded delivery from the Buffalo sender (email ID `f04f87ad-0a3b-4b02-aa57-371e53375488`). The confirmation link activated the test registration and recorded consent in production Firestore. The test registration was then unsubscribed through the existing removal service so it will not receive cohort updates.

## Verification

- Production build succeeds with Next.js 15.5.25.
- Unit suite: 308 files; 2,197 passed, one skipped. Statement/line coverage 70.52%, branch coverage 76.51%, function coverage 84.06%.
- Changed executable files meet the coverage gate.
- Lint, type checks, architecture boundaries, design checks, and isolated Firebase rules checks pass.
- Connected discovery and owner publication journeys: seven browser tests pass against Firebase emulators.
- Production dependency audit reports no known vulnerabilities.
- MapLibre 6 uses the package's matching worker and shared module, copied into public vendor assets during Next configuration. Generated vendor code is excluded from source lint and coverage.
- Production is live at https://buffaloprojects.com. Deployment `dpl_53BPXD4zRRenp9W6Z2VPkm4wSHmr` serves the signup fix from `c98bc5019defc33906e4b204472b2f9432f296e0`.
- Staged and canonical production smoke checks pass: public routes, redirects, sitemap, and hydrated map/jobs/events searches with no browser errors.
- The production signup success state was inspected in the T3 collaborative browser at desktop and 390px widths. The delivered email confirmation flow was verified in Chrome.
- Signup fix checks: 28 focused tests pass; TypeScript, ESLint, dependency-cycle checks, and the reviewed lint ratchet pass. A real Firestore emulator concurrency check accepted exactly three of five simultaneous requests with a limit of three. A production limiter transaction also passed.
- The latest full GitHub CI rerun remains pending; earlier CI failures were traced to a missing organization-offerings test mock and six reviewed lint fingerprints. Those fixes are committed. No full remote CI success is asserted here.

Dependency references: [MapLibre 6 migration](https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/), [Resend SMTP](https://resend.com/docs/send-with-smtp).

## Firebase and request protection

The owner account created all seven missing composite indexes. All 11 indexes required by `firestore.indexes.json` are now READY. Deployed Firestore and Storage rules match repository source; their production releases were verified through the Firebase Rules API.

The old Upstash hostname no longer resolves. Public routes that send email, write state, or invoke paid work now use a shared Firestore sliding window. Transactions serialize the per-caller budget across production instances; unavailable protection returns 503. Stored identifiers are HMAC digests rather than IP addresses. Each document is reused and carries an `expiresAt` timestamp; automatic TTL deletion is not configured by this release.

Release automation reads the existing Firebase credential from Vercel production environment access, verifies required indexes, and publishes rules using the Rules API before staging/promotion. Missing future indexes stop the release with an owner-action message. This avoids granting the application service account broader Service Usage or index administration permissions.
