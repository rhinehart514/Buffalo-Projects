# Spec: Project Co-Ownership (Equal Co-Owners, Hybrid Storage)

Status: Draft for build · Created 2026-06-10
Owner decisions: locked (see §2). Read `DOMAIN.md` before implementing —
this spec deliberately bends one of its load-bearing invariants.

---

## 1. Problem & gap

Today a Project belongs to exactly one Builder and is stored at
`builders/{ownerId}/projects/{projectId}`. `DOMAIN.md` states the
single-owner invariant three times ("belongs to exactly one Builder…
Collaborators do not change ownership… ownership and collaborator access
must stay separate").

The product has a collaborator layer (`ProjectCollaborator`,
`ProjectInvite`, the `collaboratorIds` denormalized array + an
`isProjectCollaborator()` Firestore rule) and a contribution-claim layer
(`ExternalProjectRef` / `ContributionRequest`). But all of it keeps the
project stored under ONE owner and rendered on ONE owner's `/b/[handle]`.

**The real gap:** when several people build one project (e.g. a hackathon
team), only the storage-home builder can show it on their record. A
teammate has no way to display that shared project on their own
`/b/[handle]` as something they built — they'd have to re-create it as a
separate project, fracturing the record and double-counting the work.

This spec lets every co-owner show ONE shared project as theirs, with
equal edit rights and per-person credit, without moving project storage
to a new top-level collection.

---

## 2. Locked decisions

| Decision | Choice |
| --- | --- |
| Ownership model | **Equal co-owners, hybrid storage.** `builderId` stays the single storage home + primary authority; `coOwnerIds[]` carries the OTHER equal owners. Project is stored once. |
| Visibility on disagreement | **Each co-owner controls their own page.** One shared content-`privacy` level governs the content; a separate per-owner "show on my record" flag governs whether it appears on each owner's `/b/[handle]`. No veto, no deadlock. |
| Authority / membership | **Equal edit, guarded membership.** Any co-owner edits content + invites others. Any owner can remove THEMSELVES (leave). Removing another owner or hard-deleting the project is storage-home (`builderId`) only. |

### Defaults set by this spec (flag if wrong — all reversible)
- **Count-once for ecosystem rollups.** A co-owned project counts once in
  any cross-builder total (deduped by canonical ref). Per-builder display
  counts (the owner's own page, JSON twin summary, page-strength) MAY
  include it — honest, because they do own it.
- **Per-person contribution is a lightweight blurb** (`ownerContributions[uid] = "Frontend + design"`), not per-WorkEntry attribution. Existing per-builder WorkEntry/Milestone attribution can layer in later.
- **Existing collaborators are NOT auto-promoted** to co-owners. Co-ownership is a new explicit tier; collaborators keep read-only access.
- **Co-ownership is established via an extended invite** (`kind: "co_owner"`), reusing the existing invite/accept flow.

---

## 3. Data model changes

`apps/web/src/types/domain.ts` — `Project` interface, add:

```ts
// The OTHER equal owners (does NOT include builderId, the storage home).
// Denormalized flat id array — required for Firestore rules + the
// collectionGroup array-contains query that surfaces the project on a
// co-owner's page.
coOwnerIds?: string[];

// Per-owner credit blurb, keyed by uid; covers builderId + every coOwnerId.
ownerContributions?: Record<string, string>;

// Uids (any owner, incl. builderId) who have hidden the project from THEIR
// OWN public /b/[handle]. Absence = shown. Hiding never affects other
// owners' pages and never changes `privacy`.
ownerPageHidden?: string[];
```

`builderId` stays the immutable storage home + delete/membership
authority. Mirror the existing `collaboratorIds` denormalization
discipline for `coOwnerIds`.

Extend the invite (same file):

```ts
// Back-compat: undefined === "collaborator".
export type ProjectInviteKind = "collaborator" | "co_owner";
// add `kind?: ProjectInviteKind;` to ProjectInvite
```

Add a Firestore composite index for
`collectionGroup("projects")` on `coOwnerIds` (array-contains) +
`order`/`createdAt` as needed. Note in `firestore.indexes.json`.

---

## 4. Storage & query strategy

Project is stored ONCE at `builders/{builderId}/projects/{projectId}`
(unchanged). "Appears on a co-owner's page" is achieved by querying, not
by duplicating the document.

### 4a. `getBuilderProjects(uid)` becomes a union
`apps/web/src/services/domainService.ts:194` — return:
1. **Owned:** `builders/{uid}/projects` (as today), `builderId = uid`.
2. **Co-owned:** `collectionGroup("projects").where("coOwnerIds", "array-contains", uid)`.
   For these, **`builderId` MUST be read from the doc's parent**
   (`doc.ref.parent.parent.id`), NOT hardcoded from the `uid` param.
   Fix the current hardcode at `domainService.ts:213`.

Merge; the two sets cannot overlap (a co-owner is never their own storage
home). Co-owned entries keep their real storage-home `builderId` so write
paths and credit resolve correctly.

### 4b. Project drill-down resolver
`/b/[handle]/[project]` currently reads
`builders/{owner.uid}/projects/{slug}`. Under a co-owner's handle the
project is not in their subcollection. Use the same union resolution
(own subcollection first, then collectionGroup by `coOwnerIds`).

### 4c. Editable-project resolver (new)
Add `resolveEditableProject(projectId, editorUid)`:
1. Try `builders/{editorUid}/projects/{projectId}` (storage-home case).
2. Else `collectionGroup("projects")` where doc id == `projectId` and
   `coOwnerIds array-contains editorUid`.
3. Authorize if `editorUid === storageOwnerId || editorUid ∈ coOwnerIds`.
4. All writes target the resolved storage-home path.

---

## 5. Touch-points to change (from the single-owner map)

### Queries / page assembly
- `apps/web/src/services/domainService.ts:194` `getBuilderProjects` → union (§4a); stop hardcoding `builderId`.
- `apps/web/app/(public)/b/[handle]/page.tsx:149` — consumes `getBuilderProjects`; after union, apply the per-owner presence filter (exclude where `pageBuilderUid ∈ ownerPageHidden`) in the public render only (workspace still shows it).
- `/b/[handle]/[project]` drill-down resolver (§4b).

### Public API serializers (must include co-owned + show credit)
- `apps/web/app/(public)/b/[handle]/json/route.ts:327` — union fetch; apply presence filter; in the project packet add co-owner credit (handles + `ownerContributions`); count-once in the agent-brief summary (§7).
- `apps/web/app/api/builders/[handle]/route.ts:52` — same union + presence filter; serialize co-owner handles.

### Edit-permission (currently owner-only via `getProject(decoded.uid, …)`)
- `apps/web/app/api/builder/projects/[projectId]/route.ts` GET (`:26`), PUT (`:71`/`:209`), DELETE (`:232`):
  - GET/PUT use `resolveEditableProject` (§4c) — any co-owner may read/edit content.
  - DELETE stays storage-home only (authority rule §6).
  - Membership mutations (`coOwnerIds`) enforced per §6.

### Storage service
- `apps/web/src/services/projectService.ts` — `updateProject` writes to the storage-home path (resolved, not `decoded.uid`). Note: encryption is keyed to `builderId` (`:258`,`:281`) = storage home; co-owner edits encrypt under the storage-home key, which is correct since the write lands there.
- `deleteProject(:310)` — unchanged signature, but only reachable by storage home.

### Establishment
- `apps/web/src/services/projectInviteService.ts`:
  - **Prereq bug fix:** `acceptInvite` (`:382`) updates `collaborators` but never `collaboratorIds` — the denormalized array the read rule depends on. Fix it (sync `collaboratorIds`) regardless; co-owner read depends on the same discipline for `coOwnerIds`.
  - Add `kind` handling: accepting a `co_owner` invite pushes `acceptedBy` into `coOwnerIds` (+ seeds an empty `ownerContributions[uid]`), instead of (or in addition to) `collaborators`.

### Security rules
- `firestore.rules:488-520` (see §6).

### Metrics
- `apps/web/src/services/discoverySearchService.ts` (`buildBuilderSearchIndexDoc:478`, `calculateProofDensity:358`) — see §7.

---

## 6. Authority & membership semantics (guarded equal)

- **Content edit/publish:** any owner (`builderId` or any `coOwnerId`).
- **Invite a new co-owner:** any owner.
- **Leave (remove self):** any owner can remove their own uid from
  `coOwnerIds`. (The storage-home builder cannot "leave" — they own the
  storage; leaving = transfer or delete, out of scope v1.)
- **Remove another owner / hard-delete:** storage-home (`builderId`) only.

### Firestore rules (`firestore.rules` projects match block)
Add a co-owner predicate and widen write, with destructive guards:

```
function isProjectCoOwner() {
  let ids = resource.data.coOwnerIds;
  return ids != null && request.auth != null && request.auth.uid in ids;
}

allow read:  if isSelf(uid) || isAccAdmin() || isProjectCollaborator()
                || isProjectCoOwner()
                || builderIsPublic(get(.../builders/$(uid)).data);

allow update: if (isSelf(uid) || isAccAdmin() || isProjectCoOwner())
                // storage home is immutable by anyone but admin
                && request.resource.data.builderId == resource.data.builderId;

allow delete: if isSelf(uid) || isAccAdmin();   // storage home only
```

Rules cannot cleanly express "a co-owner may only remove their OWN uid
from coOwnerIds." **Enforce the remove-other / membership rules in the
API layer** (`resolveEditableProject` + explicit checks), with the rules
above as the backstop (block `builderId` change + block non-home delete).
Document this split in the route handler.

---

## 7. Privacy & metrics

### Privacy (no veto)
- `privacy` (`private | link | public | encrypted`) is the single shared
  content gate — unchanged semantics.
- `ownerPageHidden[]` is per-owner page presence. Public render of builder
  X's page includes a co-owned project only if `X ∉ ownerPageHidden` AND
  the project passes `isProjectVisible(project, token)`.
- Hiding affects only the hider's page. One owner can feature it while
  another hides it. Private content never renders publicly anywhere.

### Count-once for cross-builder rollups
- **Per-builder** counts (the owner's own page list, JSON twin summary at
  `json/route.ts:249`, page-strength) may include co-owned projects — they
  own them; that's honest.
- **Any total that sums across builders** (ecosystem aggregates;
  `builderSearchIndex` if ever rolled up; proof-density if aggregated)
  MUST dedupe by canonical ref `"{builderId}/{projectId}"` so a project
  shared by N owners counts once. The per-builder index docs themselves
  stay per-builder (fine); the dedupe applies wherever they're summed.
- Add a one-line `log()`/comment wherever a rollup dedupes, so the
  count-once rule is discoverable.

---

## 8. Establishment flows

### 8a. Invite as co-owner (general)
Reuse `ProjectInvite` with `kind: "co_owner"`. UI on the project: "Add a
co-owner" alongside the existing "Invite collaborator." Accept →
`coOwnerIds` gains the uid; the new owner can set their
`ownerContributions[uid]` blurb and their `ownerPageHidden` presence.

### 8b. Hackathon-link onboarding (the origin of this primitive)
Pasting a team/hackathon URL (e.g. Devpost) during `/join`:
1. Parse the team members from the project page.
2. The paster becomes the storage home (`builderId`) of one shared
   canonical project created from the URL.
3. Generate `co_owner` LINK invites for each detected teammate
   (`createLinkInvite` with `kind: "co_owner"`).
4. As teammates accept, `coOwnerIds` grows; each shows the shared project
   on their own record with their own credit.

This is the multi-person-ownership extension of hackathon-link onboarding
the founder called out: a pasted team URL implies several real owners of
ONE project, not separate copies.

---

## 9. Migration & back-compat

- Existing projects have no `coOwnerIds` → `array-contains` matches
  nothing, the union query yields an empty co-owned set, and behavior is
  byte-for-byte today's. No data migration required.
- Existing collaborators keep read-only access; not promoted.
- The `collaboratorIds` sync fix (§5) is a standalone latent-bug fix worth
  shipping even before co-ownership.

---

## 10. Build phases (sequenced)

1. **Schema + indexes + bug fix.** Add fields; add `coOwnerIds` composite
   index; fix `collaboratorIds` sync in `acceptInvite`.
2. **Query layer.** `getBuilderProjects` union + `builderId`-from-doc fix;
   drill-down resolver; `resolveEditableProject`.
3. **Edit auth + rules.** Route GET/PUT use resolver; DELETE storage-home
   only; ship the rules change; API-layer membership guards.
4. **Serializers.** Public page + JSON twin + `/api/builders` include
   co-owned, apply presence filter, render co-owner credit.
5. **Visibility + credit UI.** Per-owner "show on my record" toggle;
   per-owner contribution blurb editor.
6. **Establishment.** Co-owner invite kind + accept logic; then wire
   hackathon-link onboarding (§8b).
7. **Metrics.** Ecosystem rollup dedupe by canonical ref.
8. **Tests** (§11).

Phases 1–4 are the spine (a co-owned project that renders + edits on both
pages). 5–6 make it usable; 7 keeps totals honest.

---

## 11. Test checklist

- Co-owner sees the shared project on their `/b/[handle]` as theirs.
- Co-owner A hides it (`ownerPageHidden`) → gone from A's page, still on B's.
- Private/`link` content never renders publicly on any owner's page.
- Any co-owner edits content; the write lands on the storage-home doc.
- Co-owner CANNOT delete; storage home CAN.
- Co-owner can remove self (leave); cannot remove another; storage home can.
- `builderId` cannot be mutated by a co-owner (rule backstop).
- Ecosystem cross-builder total counts the shared project once.
- Existing single-owner projects: unchanged in render, edit, count.
- `acceptInvite` now syncs `collaboratorIds` (read access actually works).

---

## 12. Open risks

- **collectionGroup index** on `coOwnerIds` is required before the union
  query works in prod; add it in phase 1 or queries fail.
- **Rules expressiveness:** remove-other/leave-self can't be fully
  enforced in rules; the API layer is the real guard. Keep destructive
  paths server-only (no client-direct writes to `coOwnerIds`).
- **Encryption** is keyed to the storage-home `builderId`; correct here
  because writes land on the home path, but verify `encrypted` projects
  co-edit correctly.
- **Presence filter placement:** must apply in PUBLIC serializers only —
  never in the base fetch, or co-owners lose workspace access to their own
  shared project.
</content>
</invoke>
