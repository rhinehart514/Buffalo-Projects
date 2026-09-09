# September 9 production release

Cohorts begin October 13, 2026. Meeting times and participation remain unconfirmed.

## Email

Buffalo Projects uses the existing Resend Pro workspace with its own verified sending domain, `mail.buffaloprojects.com`. The `Buffalo Projects production` key has sending-only permission restricted to that domain. The key is stored only as a sensitive production `SMTP_PASS` variable in Vercel project `buffaloprojects`. No new subscription was created and existing Strelva keys were not changed.

Production SMTP uses `smtp.resend.com:465`, username `resend`, and sender `"Buffalo Projects" <hello@mail.buffaloprojects.com>`. `COHORT_INTEREST_ENABLED=true` is a readable operational setting; `COHORT_INTEREST_ID_SECRET` remains unchanged. Email delivery must be checked against the deployed release.

## Verification

- Production build succeeds with Next.js 15.5.25.
- Unit suite: 308 files; 2,197 passed, one skipped. Statement/line coverage 70.52%, branch coverage 76.51%, function coverage 84.06%.
- Changed executable files meet the coverage gate.
- Lint, type checks, architecture boundaries, design checks, and isolated Firebase rules checks pass.
- Connected discovery and owner publication journeys: seven browser tests pass against Firebase emulators.
- Production dependency audit reports no known vulnerabilities.
- MapLibre 6 uses the package's matching worker and shared module, copied into public vendor assets during Next configuration. Generated vendor code is excluded from source lint and coverage.
- Browser verification and production promotion are still in progress; this document does not assert email delivery or a live release.

Dependency references: [MapLibre 6 migration](https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/), [Resend SMTP](https://resend.com/docs/send-with-smtp).
