# Profile and organization integration

Status: in progress, local preparation only. No push, merge, deployment, production writes or real email authorized.

Objective: complete the full profile and organization map from October 7, including the expanded editor and every existing flow. Implementation, test coverage, rendered behavior and delivery are separate evidence.

## Acceptance inventory

| Requirement | Required evidence | Current evidence |
| --- | --- | --- |
| First approved claimant becomes owner; later claimants remain stewards | Transaction/concurrency and idempotency tests; owner controls visible | Pending org-fixes task |
| Add organization → approve → activate → publish | Local persisted journey and public read | Pending |
| Existing profile can finish join | Route and rendered join regression | Pending profile task |
| Optional vouch field can remain empty | Rendered submit and route acceptance | Pending profile task |
| Request/list/revoke vouch links; received vouches | Project/skill entry controls and local witness journey | Pending |
| Unverified members read workspace; every write requires verified email | Authenticated route matrix and rendered read-only state | Pending org-fixes task |
| Second claimant can submit while a claim is pending | Claim screen and route regression | Pending org-fixes task |
| Invitations email, resend and copy fallback | Injected mail delivery/failure tests, token rotation/expiry and acceptance; no real email | Pending invite task |
| Skills suggestions, confirm/reject/undo, three audiences, public/JSON/preview | Source-revalidation/privacy tests and rendered flows | Pending skills task |
| Skills failures preserve job matches | Route failure regression and rendered degraded state | Pending skills task |
| All profile fields editable | Save/read tests and rendered editor: bio, links, theme, open to, availability, roles, school/year, AI tools, metric, discovery, directory | Pending profile task |
| Directory opt-out and private profiles excluded | Public directory tests | Pending profile task |
| Share token works in preview image; no-store/noindex | OG route/token tests | Pending profile task |
| Project briefs and organization relationship lifecycle | Propose/confirm/update/deliver/accept/request-changes/withdraw; authority tests and local journey | Engagement branch prepared, verification pending |
| Public Built for credits on profile, project and organization | Both-side opt-in and withdrawal/private-source tests; rendered projection | Pending engagement task |
| Jobs and matching briefs in For you | Public/open brief filtering, own-work matching, failure isolation, correct take-on link; rendered list | In progress |
| Profile order: Identity, Proof, Projects, For you, Room | Rendered desktop/mobile and reading order | Pending integration |
| P1–P13 existing flows | Join, home, editor, visibility/token replacement, preview, public page/owner tools, project page, JSON, witness vouch, request/revoke, admin moderation, account deletion constraints | Pending combined regression audit |
| O1–O7 and management existing flows | Directory, public page, offering redirect/deadline, corrections, JSON/embed, claim/add; overview, information preview/publish, offering lifecycle, calendar source/admin approval, connections/embed, team roles/remove/accept, activation/withdraw/export | Pending combined regression audit |

## Working artifacts

Integration: `/Users/jacobrhinehart/Desktop/bp-pp-integration`, branch `feat/profile-org-integration`, base `f8f9019c6`.
Independent branches: `fix/org-ownership`, `fix/profile-vouches`, `feat/shown-skills-v2`, `feat/project-organizations-v2`, `feat/org-invite-email`. Existing root WIP remains separate.

## October 7 local checks

Pinned Node 24.18.0 and pnpm 10.33.4; frozen-lockfile installation completed without dependency changes.

- `pnpm --filter @buffalo/web exec vitest run src/organizations/briefMatches.test.ts app/api/builder/briefs/route.test.ts`: 7 tests passed. Covers matching, expired/non-project offerings, weak overlap, exact connect URL, caller-only input, authentication before reads, no-store, rate limiting and explicit public-read failure.
- `pnpm --filter @buffalo/web typecheck`: passed on the initial integration working tree, before other branches are integrated.
- `pnpm lint:anti-slop`: passed its ratchet; 1,615 inherited findings remain. This is not a clean lint claim.
- `git diff --check`: passed.

The collaborative browser opened successfully. No application journey has run yet. Public brief reading uses the existing public offerings projection, but persisted lifecycle/withdrawal and rendered recommendation evidence remain pending. Initial matching uses shared words in the caller's projects/introduction; confirmed-skill composition remains to be integrated. These focused checks do not establish the combined release gate.

## Continuation

Recover completed task results, integrate only finished local commits, finish opportunity composition and page ordering, then run current-script checks and synthetic emulator/browser journeys for every row. Preserve failures and unavailable checks. The durable conversation goal remains active until all requirements are proved.
