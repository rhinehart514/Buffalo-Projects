# Shown skills: implementation handoff

Prepared locally on `feat/shown-skills-v2`, based on fetched `origin/main` at `f8f9019c6394d9dc066c2b5716fe610a95b8525b`. This is implementation and local acceptance evidence, not a deployment or customer shipment receipt. Source work in `/private/tmp/buffalo-shown-skills` remained read-only.

## Result

A Builder can confirm a skill suggested from an exact line of their own WorkEntry, dismiss it, withdraw it, and choose one sharing audience. The choices are Only me, People in my projects and my room, and My public profile. Public HTML, JSON and owner preview render admitted evidence with its date and Shown/Vouched status. Current profile privacy, link tokens, Project access, WorkEntry visibility and audience membership determine each read.

Legacy project-people/cohort decisions map to community; profile consent remains profile consent. Retired asker/application decisions become Only me. Legacy combinations remain readable until the Builder chooses a current audience. Membership never grants access to a private WorkEntry. Witnesses must be visible and associated with accessible supporting work. Organization acceptance remains separate work.

Profile loads skills through the existing opportunities request. A skills failure leaves word-based opportunities available. Unchanged ledger reads skip persistence. WorkEntry mutation refreshes are fault-isolated. JSON responses are uncached so the next read rechecks withdrawal and source privacy; signed-in public HTML obtains its community projection through authenticated JSON. This trades CDN caching for current authorization.

## Verification

All commands ran inside `/Users/jacobrhinehart/Desktop/bp-pp-skills` with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`.

| Command or observed journey                   | Final result                   | Scope                                                                             |
| --------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`              | Passed                         | Existing dependencies; lockfile unchanged                                         |
| `pnpm --filter @buffalo/web typecheck`        | Passed                         | Web TypeScript                                                                    |
| Focused Vitest command below                  | 179 passed, 0 failed; 27 files | Skills, jobs matching, changed routes, profile, public builder record and preview |
| `pnpm lint:anti-slop`                         | Passed; 0 new findings         | 1,614 inherited findings; baseline unchanged                                      |
| `pnpm --filter @buffalo/web lint`             | Passed                         | Whole web ESLint, zero warnings                                                   |
| `git diff --cached --check`                   | Passed                         | Staged whitespace                                                                 |
| Isolated emulator HTTP acceptance script      | 16 passed, 0 failed            | Actual Auth, Firestore, commands and JSON reads                                   |
| Collaborative browser: `/app/profile`         | Rendered at 1280 × 800         | Suggestion, exact quote, confirmation POST, three-choice share sheet              |
| Collaborative browser: `/b/skills-fixture`    | Rendered at 390 × 844          | Confirmed public quote, Shown badge, date; no horizontal overflow                 |
| Collaborative browser: `/app/profile-preview` | Rendered at 390 × 844          | Same public evidence, Shown badge and date; no horizontal overflow                |

```sh
pnpm --filter @buffalo/web exec vitest run \
  src/projects/skills \
  src/jobs/__tests__/skillMatches.test.ts \
  src/jobs/__tests__/projectMatches.test.ts \
  src/jobs/__tests__/facts.test.ts \
  src/jobs/__tests__/factsEval.test.ts \
  app/api/builder/skills app/api/builder/opportunities \
  app/api/builder/work-entries \
  'app/(authenticated)/app/profile/Profile.test.tsx' \
  'app/(public)/b' src/composition/publicBuilderReads.test.ts \
  app/api/builder/me/profile-preview
```

The emulator project was `demo-shown-skills`, with isolated Auth/Firestore/Storage ports 29099/28180/29199 and Next on 3022. The ignored local fixture and acceptance scripts are `apps/web/tmp/seed-shown-skills.mjs` and `apps/web/tmp/check-shown-skills.mjs`. No production records or existing emulator datasets were used. Acceptance checked command persistence; exact public quote; unchanged ledger update time on repeated GET; hiding a private entry; link-token rejection/admission; private-profile rejection even with a token; community admission for a collaborator on a private Project; anonymous exclusion; and immediate exclusion after collaborator removal.

Unit tests additionally cover vouch rendering, witness filtering, legacy audiences, opportunities fallback, active room members, closed rooms, weekly membership and membership revocation. Initial verification exposed fixture/schema mismatches, an omitted cohort constant import, and anti-slop findings in ported tests; these were corrected before the final runs. Default emulator startup encountered occupied ports, so isolated ports were used. Local disk exhaustion interrupted the dev server; removing generated webpack cache packs from this worktree and restarting restored the preview.

## Integration facts and limits

The fetched base still has `@/lib/clientRequest`, `@/lib/projectEvents`, `@/lib/networkAuth` and `@/utils/logger`. The requested `@/auth/*`, `@/projects/browserEvents` and `@/infrastructure/logger` modules do not exist at that revision. The port uses the actual base modules. `@/services/firebaseAdmin`, `vouchService`, `workEntryService` and `domainService` also exist on this base and were checked. Retarget these imports if integration lands on the later module migration.

No new dependency, push, PR, merge, deployment, secret change or production-data operation was performed. Full `pnpm check`, `pnpm check:deep`, production build and the complete contributor/security-rules journeys were not run. Browser vouch and live room-membership journeys were not exercised; those behaviors have unit coverage. Existing Firebase browser configuration assumes the default Auth emulator port, so the local browser harness redirected its Auth requests to the isolated port. This did not change application configuration.

No known unresolved implementation defect was found by these checks. Legacy combinations can display both sharing choices until the Builder selects one; reads preserve the earlier explicit consents rather than silently widening them. The public page remains accessible only under its existing profile privacy contract, including for collaborators.

## Owning files and next action

The skills module (`apps/web/src/projects/skills/README.md`) documents commands, storage and reader authority. New `ShownSkillsTile.tsx` owns public presentation; `RecordBento.tsx` only accepts the new props and mounts that tile. Profile changes load skills, handle their commands and mount `ShownInYourWork`/`BuffaloHasThis`; existing identity, room and Project layout remain intact.

Integrate this commit with the organization-credits branch, preserve both standalone tiles, apply section ordering in the planned integration step, and run the owning release gates on the combined revision. Accepted delivery is not implemented here.

This base lacks `PRODUCT_MODEL.md`, `state.md` and repository `OUTPUT.md`. Proposed parent-ledger delta: record this prepared capability and its scoped evidence; mark prior five-audience claims stale; preserve WorkEntry authority and independent participation/publication permissions. No competing model was created. Customer use, delivery status, matching usefulness and room behavior in the deployed application remain unproven.

The technical boundary is projection: decisions describe the Builder's consent, while a read combines that consent with current access to the original evidence. The derived ledger accelerates matching; it cannot grant permission or replace the WorkEntry.
