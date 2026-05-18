# Buffalo Projects Launch Readiness

Last updated: 2026-05-16

## Current Status

Buffalo Projects is in late beta / launch-candidate shape. The product builds around a clear core loop:

```text
join/signup -> drop a project -> review density gaps -> publish /b/[handle] or /b/[handle]/[project] -> request/receive vouch -> send/use the project -> inspect signals
```

The current patch focuses on making routing, design language, and launch-surface guardrails match the canonical `/app` IA rather than expanding scope.

The production posture is now an open-source project accelerator: public surfaces show the project workflow and real project signals; operator attention remains private until real partners exist.

## Completed In This Pass

| Requirement                        | Evidence                                                                                                                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page-by-page launch analysis       | `docs/product/LAUNCH_PAGE_AUDIT.md` maps every launch-facing public/auth/app/internal/legal page to its job, value prop, status, keep/fix guidance, audience message, and verification coverage.                          |
| First-launch value prop alignment  | Landing and compressed home copy now lead with "Get seen for what you build."; hero CTAs and public nav point cold visitors into creating a live page and seeing active builders.                            |
| Core loop audit and implementation | Signup now routes builders toward their first project readiness view; GitHub import defaults projects to private; project workspace adds visibility controls, share links, and vouch request creation.       |
| `/b/[handle]` flagship hardening   | Public project pages and JSON output now show public projects, plus token-matched link-only projects only. Private project metadata is not exposed.                                                          |
| First-time builder polish          | Join flow reports builder setup failures and sends successful signups directly into readiness/project work.                                                                                                  |
| Data contract hardening            | Project visibility PATCH validates privacy values; builder creation returns the default project; vouch and opportunity application routes now have route-level tests.                                        |
| Fake/placeholder production risk   | Imported GitHub projects are private by default so raw imports do not publish automatically. Remaining placeholder-like strings found by grep are mostly input placeholders or docs.                         |
| Production readiness               | `apps/web/.env.example` and `apps/web/scripts/verify-env.mjs` now cover Firebase Admin, cron, OAuth state/encryption, and webhook/integration secrets.                                                       |
| Security review fixes              | Link-only project access now requires the exact share token. Vouch links now reject expired tokens and mark successful submissions as redeemed.                                                              |
| Launch-critical tests              | Added/updated route tests for builder creation, GitHub import, project visibility, project JSON visibility, project metadata privacy, vouch token creation/redeem/expiry, and opportunity apply/check flows. |
| Launch surface reduction           | Removed placeholder employer/university page groups and orphaned B2B request/candidate/roster APIs from the built route tree; legacy `/employer` and `/university` URLs redirect to active surfaces.         |
| Open-source trust layer            | Root contribution, governance, roadmap, issue/PR templates, project rubric, and examples define how contributors can improve the product without widening the public promise into premature protocol work.   |
| Canonical app routing              | Legacy `/dashboard/...` and removed standalone `/app/...` routes now redirect into `/app`, `/app/projects`, `/app/sources`, `/app/use`, `/app/signals`, and `/app/settings`.                                 |
| Design source-of-truth cleanup     | `docs/product/DESIGN.md` and `docs/archived/planning/TODO-A-GRADE.md` now reflect the evidence-workspace surface strategy and no longer point at deleted dashboard files.                                                    |

## Verification Commands

Use these as the minimum gate before cutting a launch candidate:

```bash
pnpm check
pnpm --filter @buffalo/web verify:production-env
pnpm --filter @buffalo/web verify:launch-surface
pnpm build:skip-verify
pnpm --filter @buffalo/web exec vitest run 'app/api/builder/__tests__/route.test.ts' 'app/api/builder/me/vouch-tokens/__tests__/route.test.ts' 'app/api/builder/projects/[projectId]/__tests__/route.test.ts' 'app/api/builder/projects/github-import/__tests__/route.test.ts' 'app/api/opportunities/apply/__tests__/route.test.ts' 'app/api/opportunities/apply/check/__tests__/route.test.ts' 'app/api/vouch/[token]/__tests__/route.test.ts' 'app/(public)/b/[handle]/[project]/__tests__/page.test.ts' 'app/(public)/b/[handle]/json/__tests__/route.test.ts'
```

Current verification results from 2026-05-05:

- `pnpm check`: passed.
- `pnpm --filter @buffalo/web verify:production-env`: passed against the pulled Vercel production environment after adding `CRON_SECRET`, `OAUTH_ENCRYPTION_KEY`, and `OAUTH_STATE_SECRET`; validates required vars, HTTPS production URL, Firebase Admin service account shape, admin email format, secret formatting, and minimum secret lengths. Local development values are expected to fail this gate when production secrets are absent or `NEXT_PUBLIC_SITE_URL` points at localhost.
- `pnpm --filter @buffalo/web verify:launch-surface`: should pass; placeholder B2B routes/APIs are absent, legacy redirects are present, and stale active route references are blocked.
- `pnpm check:deep`: passed; 57 Vitest files / 785 tests passed, 8 emulator-backed rules tests skipped.
- `pnpm build:skip-verify`: passed; Next.js generated 130 static pages after removing placeholder B2B routes.
- Targeted launch-critical Vitest command above: passed, 9 files / 36 tests.
- `pnpm test -- <targeted files>`: test assertions passed, but the command is not suitable for targeted runs because global coverage thresholds fail on partial-file coverage. Use `pnpm --filter @buffalo/web exec vitest run` for targeted checks.
- Playwright E2E launch subset: passed with `PLAYWRIGHT_SKIP_WEB_SERVER=1` against a running local dev server, 36 passed / 2 skipped.
- `tests/navigation-and-redirects.next.spec.ts`: passed after B2B route removal, 15/15, including `/employer` -> `/opportunities` and `/university` -> `/cohorts`.
- Vercel production deploy: passed on 2026-05-05. Deployment `dpl_5q9miUhmPxCBiABmPyx844wjzMaF` is Ready, aliased to `https://buffaloprojects.com` and `https://www.buffaloprojects.com`, and the remote build ran production `apps/web/scripts/verify-env.mjs` successfully before generating 130 static pages.
- Live production browser smoke checks: passed from headless Chromium. `/` returned 200 with the Buffalo Projects title, `/employer` resolved to `/opportunities`, and `/university` resolved to `/cohorts`. Raw `curl` from this agent environment still receives Vercel challenge responses, so browser-based smoke checks are the reliable live probe here.
- Live production public API smoke checks: passed from headless Chromium. `/api/opportunities/public` and `/api/builders/public` both returned `200` JSON responses.

Run Playwright against a local dev server before a public launch:

```bash
PORT=3100 pnpm dev
PLAYWRIGHT_SKIP_WEB_SERVER=1 PORT=3100 BASE_URL=http://localhost:3100 pnpm test:e2e -- --project=chromium --workers=1 --reporter=line tests/public-pages.next.spec.ts tests/navigation-and-redirects.next.spec.ts tests/auth-guard.next.spec.ts tests/builder-project-page.next.spec.ts
```

## Required Production Configuration

Required for basic app behavior:

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_SITE_URL`

Required for production-grade server behavior:

- `FIREBASE_SERVICE_ACCOUNT_BASE64`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `SESSION_SECRET`
- `CRON_SECRET`
- `OAUTH_ENCRYPTION_KEY`
- `OAUTH_STATE_SECRET`
- `ADMIN_EMAILS`

Required only when enabling those integrations:

- GitHub sync: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI`, `GITHUB_WEBHOOK_SECRET`
- Email events: `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`, `RESEND_WEBHOOK_SECRET`, `INBOUND_EMAIL_SECRET`
- Instagram evidence: `META_APP_ID`, `META_APP_SECRET`
- Square evidence: `SQUARE_APP_ID`, `SQUARE_APP_SECRET`, `SQUARE_WEBHOOK_SIGNATURE_KEY`
- Twilio SMS evidence: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_WEBHOOK_URL`, `TWILIO_STATUS_WEBHOOK_URL`

## Manual QA Checklist

- Create a new account and confirm a builder profile plus first project are created.
- Confirm signup lands on the first project readiness page or project home.
- Import one GitHub repo and confirm it is private before manual publishing.
- Change project visibility to link-only, copy the project URL, and verify the tokenized URL renders.
- Confirm the same link-only project does not render without its token and does not leak in metadata or JSON.
- Change project visibility to public and confirm it appears on `/b/[handle]`.
- Create a vouch link, submit it once, then confirm repeat submission is blocked.
- Confirm expired vouch links show an expired state.
- Open an opportunity while signed in, copy the project page link, and confirm application tracking is saved.
- Confirm analytics page loads view/click/application-facing signals without crashing when counts are zero.
- Confirm `/dashboard/log`, `/dashboard/profile`, `/dashboard/integrations`, `/dashboard/opportunities`, `/dashboard/analytics`, and `/dashboard/cohort` redirect into canonical `/app` spaces.
- Confirm removed `/app/log`, `/app/profile`, `/app/project`, `/app/integrations`, `/app/opportunities`, `/app/analytics`, and `/app/cohort` redirect into canonical `/app` spaces.
- Confirm admin/operator routes are not reachable by a normal builder.
- Confirm public project visibility rails show real builders when data exists and clearly labeled examples when it does not.
- Confirm public copy does not claim an active operator network; operator attention remains behind `/operator` and admin roles.
- Confirm root `CONTRIBUTING.md`, `GOVERNANCE.md`, `ROADMAP.md`, `SECURITY.md`, `LICENSE`, project rubric, and examples are present before making the GitHub repository public.

## Remaining A+ Risks

- Full browser E2E for the complete signup-to-application loop still needs a seeded local auth/Firebase path.
- Live production environment now has credential-backed verification for core Firebase Admin, Upstash, `SESSION_SECRET`, OAuth state/encryption, cron secret, `ADMIN_EMAILS`, and HTTPS site URL through Vercel CLI access on 2026-05-05. Optional webhook integrations remain intentionally warning-only until enabled: GitHub webhooks, Resend events, inbound email, Square, and Twilio.
- Bundle/performance has not yet been optimized beyond build validation; `/b/[handle]` remains a high-value route to profile.
- The product surface is broad. Keep launch navigation focused on project pages, projects, vouches, analytics, and opportunities.
