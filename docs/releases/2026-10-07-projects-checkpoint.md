# Projects and Organizations local checkpoint

October 7, 2026. Branch: `feat/project-organizations`, based on `49373fae4`. Owner asked to preserve Projects work and make the repository clean. This checkpoint is local, unmerged and undeployed.

The existing implementation connects Projects and Organizations through engagement records, proposals, confirmation, delivery, acceptance and separately consented public credits. See [the design and authority contract](../design/project-organizations.md). This task saves that work; it does not change the customer promise or claim production use.

## Verification during preservation

Pinned Node 24.18.0 and pnpm 10.33.4 were used.

- Focused Vitest: **58 tests passed across 11 files** covering engagement services, builder/organization routes, connect screens, Project workspace, Organization Projects and public credits. Existing React `act` warnings remain in the output.
- `pnpm --filter @buffalo/web typecheck`: **exit 0**.
- Standard commit hooks remain enabled; their result and final commit identity are retained with the private workspace-preservation receipt.

Focused command:

```sh
pnpm --filter @buffalo/web exec vitest run src/projectEngagements 'app/api/building/engagements' 'app/api/manage/organizations/[id]/engagements' 'app/(authenticated)/app/connect' 'app/(authenticated)/app/components/ProjectWorkspace.test.tsx' 'app/(authenticated)/manage/organizations/[id]/OrganizationProjects.test.tsx' 'app/(public)/b/[handle]/[project]/__tests__/ProjectPage.render.test.tsx' 'app/(public)/organizations/[slug]/page.test.tsx'
```

The original 34 modified/untracked paths were backed up with hashes and a binary diff under the root checkout's ignored `.cleanup-audit/workspace-preservation-20261007-123236/` directory before staging. The saved root changes remain separate on `wip/projects-workspace-20261007`.

## Remaining work

This preservation task did not run the full release gate, a real emulator persistence journey or rendered browser acceptance. It did not push, merge, deploy or write production data. Continue in `/Users/jacobrhinehart/Desktop/bp-project-orgs` on `feat/project-organizations`; finish exact-artifact release verification and review before requesting release authorization. Do not merge the root's large WIP checkpoint wholesale.
