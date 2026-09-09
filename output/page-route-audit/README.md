# Page route audit

Checked locally on September 9, 2026.

## Results

- 69 page definitions: 49 fixed paths and 20 parameterized route families.
- 191 literal navigation references resolve to 37 existing internal destinations.
- 34 template references reviewed; the image reference resolves to static assets, and the job collection route uses the existing employer/location/sector routes.
- 120 normal URL requests completed with HTTP 200 after redirects, including current job/event/organization records and legacy URLs.
- All 20 parameterized route families checked with a missing record: no server errors; routes return their unavailable state, 404, or sign-in handoff.

## Corrections

- `/cohorts` now redirects to `/?cohorts=1`, the current Cohorts introduction, instead of `/open-cohort`.
- Navigation browser tests now use “Our first space” and verify the dropdown → Cohorts → Back to map route.
- Earlier fixes in this session made Cohorts and Saved reloadable and restored the correct panel when using browser Back.

## Validation

- 25 middleware tests and 4 account-menu tests passed.
- 21 navigation browser scenarios passed: 20 in the full Chrome run, with the remaining mobile scenario passing after its test was updated to wait for map hydration before clicking.
- Typecheck and middleware lint passed.
- T3 browser audit verified the `/cohorts` redirect, desktop and mobile Cohorts views, Saved switching, browser Back, and Back to map.
- Initial browser timeouts occurred under development-server load; checks were rerun after restarting the server and reducing concurrency.

## Coverage limits

Protected routes were checked for correct sign-in handoffs. This does not certify every private record or permission combination. Dynamic pages were checked with representative published records and invalid-record states; arbitrary records require their own data. No forms were submitted and no records were created.

## Registered pages

| Page route | Response checked |
| --- | --- |
| `/` | 200 — Buffalo Projects / Make things happen in Buffalo |
| `/about` | 200 — About Buffalo Projects |
| `/admin` | 200 → /signin?redirect=%2Fadmin&source=middleware |
| `/app` | 200 → /signin?redirect=%2Fapp&source=middleware |
| `/app/[projectId]` | 200 → /signin?redirect=%2Fapp%2Froute-audit-missing&source=middleware (missing-record check) |
| `/app/next` | 200 → /signin?redirect=%2Fapp%2Fnext&source=middleware |
| `/app/private` | 200 → /signin?redirect=%2Fapp%2Fprivate&source=middleware |
| `/app/profile` | 200 → /signin?redirect=%2Fapp%2Fprofile&source=middleware |
| `/app/profile-preview` | 200 → /signin?redirect=%2Fapp%2Fprofile-preview&source=middleware |
| `/app/projects/new` | 200 → /signin?redirect=%2Fapp%3Fnew%3D1&source=middleware |
| `/app/settings` | 200 → /signin?redirect=%2Fapp%2Fsettings&source=middleware |
| `/b/[handle]` | 200 — Page not found / Buffalo Projects (missing-record check) |
| `/b/[handle]/[project]` | 200 — Project Not Found — Buffalo Projects / Buffalo Projects (missing-record check) |
| `/cli/login` | 200 — Connect Buffalo CLI • Buffalo Projects / Buffalo Projects |
| `/cohorts/[slug]` | 200 — Cohort unavailable — Buffalo Projects / Buffalo Projects (missing-record check) |
| `/cohorts/interest` | 200 — Register interest in Cohorts / Buffalo Projects |
| `/design/experience-study` | 200 — Experience comparison — Buffalo Projects |
| `/design/frontier-lab` | 200 — Product system interface study — Buffalo Projects / Buffalo Projects |
| `/design/layout-lab` | 200 — Layout transition studies — Buffalo Projects / Buffalo Projects |
| `/design/layout-lab/city-field` | 200 — City Field interface study — Buffalo Projects / Buffalo Projects |
| `/design/layout-lab/living-score` | 200 — Living Score interface study — Buffalo Projects |
| `/design/layout-lab/object-theater` | 200 — Object Theater — Buffalo Projects layout study |
| `/design/network-launch` | 200 — Organization, Space, and Profile launch study — Buffalo Projects |
| `/design/organizations-start` | 200 — Organizations — release layout study |
| `/design/release-sections` | 200 — Release sections — Buffalo Projects |
| `/design/rocket-loading` | 200 — Buffalo Projects |
| `/developers` | 200 — Developers / Buffalo Projects |
| `/early-access` | 200 — More to work with · Buffalo Projects early access |
| `/events` | 200 — Events in Buffalo |
| `/events/[eventId]` | 404 — not found (missing-record check) |
| `/field` | 200 — Buffalo Projects |
| `/guides/ai-events-buffalo` | 200 — AI and technology events in Buffalo and Western New York |
| `/guides/buffalo-jobs` | 200 — How to find current jobs across Buffalo and Western New York |
| `/guides/learn-ai-buffalo` | 200 — Where beginners can learn AI with other people in Buffalo |
| `/guides/wny-ai-resources` | 200 — Western New York AI learning and community resources |
| `/invite/[token]` | 200 — Project invitation / Buffalo Projects (missing-record check) |
| `/jobs` | 200 — Jobs across Buffalo and Western New York |
| `/jobs/[jobId]` | 404 — not found (missing-record check) |
| `/jobs/employer/[employer]` | 200 — Employer jobs not found / Buffalo Projects (missing-record check) |
| `/jobs/location/[location]` | 200 — Location jobs not found / Buffalo Projects (missing-record check) |
| `/jobs/sector/[sector]` | 200 — Sector jobs not found / Buffalo Projects (missing-record check) |
| `/join` | 200 → /open-cohort |
| `/legal/privacy` | 200 — Privacy Policy • Buffalo Projects / Buffalo Projects |
| `/legal/terms` | 200 — Terms of Service • Buffalo Projects / Buffalo Projects |
| `/linkedin-complete` | 200 — Buffalo Projects |
| `/manage` | 200 → /signin?redirect=%2Fmanage&source=middleware |
| `/manage/cohorts` | 200 → /signin?redirect=%2Fmanage%2Fcohorts&source=middleware |
| `/manage/cohorts/[cohortId]` | 200 → /signin?redirect=%2Fmanage%2Fcohorts%2Froute-audit-missing&source=middleware (missing-record check) |
| `/manage/cohorts/[cohortId]/invitations/[invitationId]` | 200 → /signin?redirect=%2Fmanage%2Fcohorts%2Froute-audit-missing%2Finvitations%2Froute-audit-missing&source=middleware (missing-record check) |
| `/manage/organizations` | 200 → /signin?redirect=%2Fmanage%2Forganizations&source=middleware |
| `/manage/organizations/[id]` | 200 → /signin?redirect=%2Fmanage%2Forganizations%2Froute-audit-missing&source=middleware (missing-record check) |
| `/manage/organizations/[id]/invitation` | 200 → /signin?redirect=%2Fmanage%2Forganizations%2Froute-audit-missing%2Finvitation&source=middleware (missing-record check) |
| `/manage/spaces` | 200 → /signin?redirect=%2Fmanage%2Fspaces&source=middleware |
| `/manage/spaces/[spaceId]` | 200 → /signin?redirect=%2Fmanage%2Fspaces%2Froute-audit-missing&source=middleware (missing-record check) |
| `/methodology/jobs-and-events` | 200 — Jobs and events publishing methodology — Buffalo Projects |
| `/open-cohort` | 200 — A free working room in Buffalo / Buffalo Projects |
| `/organizations` | 200 — Organizations in Buffalo / Buffalo Projects |
| `/organizations/[slug]` | 200 — Organization not found / Buffalo Projects (missing-record check) |
| `/organizations/[slug]/claim` | 200 — Organization not found / Buffalo Projects / Buffalo Projects (missing-record check) |
| `/organizations/[slug]/corrections` | 200 — Organization not found / Buffalo Projects / Buffalo Projects (missing-record check) |
| `/organizations/add` | 200 — Register your organization / Buffalo Projects |
| `/reports/buffalo-jobs-august-2026` | 200 — Buffalo and WNY jobs snapshot — August 2026 |
| `/signin` | 200 — Sign in • Buffalo Projects / Buffalo Projects |
| `/signup` | 200 — Buffalo Projects |
| `/spaces` | 200 — Spaces in Buffalo / Buffalo Projects |
| `/spaces/469-franklin` | 200 — 469 Franklin Space |
| `/spaces/[slug]` | 200 — Space not found / Buffalo Projects / Buffalo Projects (missing-record check) |
| `/spaces/register` | 200 — Register your Space / Buffalo Projects / Buffalo Projects |
| `/vouch/[token]` | 200 — Vouch link / Buffalo Projects / Buffalo Projects (missing-record check) |
