# Organization stewardship verification

> **History, not current layout.** The `/manage` workspace and `/api/manage/organizations/**` routes named below, `team.ts` and the team and workspace tests were deleted on November 15, 2026 (ADR 0006). What still holds: claim approval and its ownership rule (`claimRequests.ts`), the verified-email helper (`managementErrors.ts`), and the claim journey test, which now ends at the owner grant. The people on an Organization's team work its record through grants from `/app/team`.

Prepared on `fix/org-ownership`, October 7, 2026. This is local implementation and verification evidence, not a deployment receipt.

## Result and authority

An approved claimant receives an owner grant when the organization has no active owner at the transaction's read time. Otherwise the claimant receives a steward grant. The organization revision records the assigned role. Repeating an approval returns its original grant without creating another revision or changing its role.

Pending claims from different people remain reviewable. Rejecting one preserves pending stewardship while another claim is pending. Once an approval establishes stewardship, later queued claims can still be approved or rejected without removing that stewardship.

Unverified members can sign in to the exact organization workspace and load grant-authorized offerings and information. Team reads retain their verification requirement; the Team section displays “Verify your email to see the team.” Team loading or failure no longer blocks offerings. Organization writes require the same verified-email helper used by team management.

## Changed files

Paths below are relative to `apps/web`.

| Responsibility                                         | Implementation                                                                                                                                                                 | Tests                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Transactional ownership, competing claims, idempotency | `src/organizations/claimRequests.ts`                                                                                                                                           | `src/organizations/claimRequests.test.ts`                                                    |
| Claim availability                                     | `app/api/organizations/[idOrSlug]/claim/handler.ts`                                                                                                                            | Neighboring `route.test.ts`                                                                  |
| Requested organization journey                         | Existing request handler retained                                                                                                                                              | `app/api/organizations/requests/handler.test.ts`, new `journey.test.tsx`                     |
| Organization ID/slug lookup                            | `src/organizations/capabilities.ts`                                                                                                                                            | Neighboring `capabilities.test.ts`                                                           |
| Independent team loading and verification state        | `app/(authenticated)/manage/organizations/[id]/OrganizationWorkspace.tsx`                                                                                                      | Neighboring `OrganizationWorkspace.test.tsx`                                                 |
| Unverified workspace entry                             | `src/lib/resourceAccessRedirect.ts`, `app/(authenticated)/layout.tsx`, `app/(auth)/signin/screen.tsx`                                                                          | Redirect, layout and sign-in tests                                                           |
| Shared email gate                                      | `src/organizations/team.ts`, `src/organizations/offerings.ts`, `app/api/manage/organizations/_shared.ts`                                                                       | Organization domain and access-route tests                                                   |
| Verified-email writes                                  | `app/api/manage/organizations/[id]/route.ts`, `activate/route.ts`, `publish/route.ts`, `withdraw/route.ts`, `sources/handler.ts`, `event-sources/handler.ts`, `embed/route.ts` | `access-routes.test.ts`, source and event-source tests, new activate and publish route tests |
| Actual route storage fixture                           | New `src/test/organizationRouteFixture.ts`                                                                                                                                     | Used by activate, publish and journey tests                                                  |

## Automated evidence

Use Node 24 by prefixing commands with `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`.

| Command                                                                                                               | Result                                                                      |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                                                                                      | Passed; no dependency or lockfile changes                                   |
| `pnpm --filter @buffalo/web typecheck`                                                                                | Passed, exit 0                                                              |
| Focused Vitest command below                                                                                          | 32 files passed; 232 tests passed, 0 failed, 1 opt-in emulator test skipped |
| Follow-up Vitest for layout and claim transactions after removing the test mock and simplifying the stewardship guard | 2 files passed; 19 tests passed, 0 failed                                   |
| Final layout test after explicit cleanup                                                                              | 1 file passed; 3 tests passed, 0 failed, no React warnings                  |
| Emulator Vitest command below                                                                                         | 1 file passed; 2 tests passed, 0 failed                                     |
| `pnpm lint:anti-slop`                                                                                                 | Passed, exit 0; baseline unchanged, no new suppression                      |
| `pnpm --filter @buffalo/web lint`                                                                                     | Passed, exit 0, zero warnings                                               |
| `git diff --check`                                                                                                    | Passed                                                                      |

```sh
pnpm --filter @buffalo/web exec vitest run src/organizations \
  'app/api/organizations' 'app/api/admin/organization-claims' \
  'app/api/manage/organizations/[id]' \
  'app/(authenticated)/manage/organizations/[id]' \
  'app/(public)/organizations/[slug]/page.test.tsx' \
  'app/(authenticated)/layout.test.tsx' \
  'app/(auth)/signin/__tests__/screen.test.tsx' \
  src/lib/__tests__/resourceAccessRedirect.test.ts

ORGANIZATION_EMULATOR_JOURNEY=1 NEXT_PUBLIC_FIREBASE_EMULATOR=1 \
  FIRESTORE_EMULATOR_HOST=127.0.0.1:8180 \
  FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  pnpm --filter @buffalo/web exec vitest run \
  app/api/organizations/requests/journey.test.tsx
```

The emulator test creates isolated users and an organization in `demo-buffalo`, approves through the real admin route, previews and activates, then previews and publishes. It checks public lookup by both ID and slug and renders the actual public page. It deletes only its own records. It bypasses the request rate limiter and existing-public-directory duplicate lookup; those are outside this storage/auth journey. `scripts/seed-emulator.mjs` was not run because it clears shared emulator data.

The broad run reported React `act` warnings in existing public-page tests. New layout cleanup was corrected and checked separately. The emulator run reported a Firebase metadata lookup warning; both tests passed. Earlier Vitest attempts failed while loading suites with `ENOSPC`; after removing this task's generated Next cache, the relevant runs passed. An initial anti-slop attempt rejected a new mock suppression; the test now mounts Next's real router contexts, and no exception or baseline change was retained.

## Browser evidence

Using the worktree's Next server on port 3106 and the local Auth/Firestore emulators:

- Add returned 201; admin approval returned 200 with an owner grant.
- The owner signed in, previewed activation, activated, edited authored information, previewed publication and published. The public slug page rendered the authored information. Public lookup by requested ID also returned 200.
- After the fixture's email became unverified and it signed in again, the workspace loaded. Offerings returned 200, team returned 403, and the Team section displayed its verification state.
- Rendered review covered desktop 1280×800 and phone 390×844. The workspace fit both sizes.
- Browser fixture records and users were removed, and the worktree's dev server was stopped. Pre-existing emulators were left running.

## Limits and next action

Previously approved ownerless organizations retain their historical steward grants. Idempotent approval deliberately does not rewrite those grants; repairing historical authority needs a separately reviewed migration or explicit owner assignment. No production data was inspected or changed.

Production behavior, full release gates (`check:deep`, full build, all tests and rules checks), real external event feeds and production email delivery were not verified. No other unresolved defect was found within this path. Requested module `CONTEXT.md`, root `OUTPUT.md`, `PRODUCT_MODEL.md` and `state.md` were absent in this worktree, so no parallel product ledger was created.

Next: review the local commit, decide how existing ownerless records should be repaired, then use the normal authorized release process.
