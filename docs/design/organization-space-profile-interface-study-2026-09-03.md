# Organization, Space, and Profile interface study

**Status:** exploratory design evidence, not adopted product truth
**Date:** September 3, 2026
**Interactive study:** `/design/network-launch`

**Local implementation note:** the September 3 worktree now includes the public Organization index, a reviewed stewardship-request journey, account-only signup routing for resource access, explicit Profile publication routing, managed-resource entry points, sitemap coverage, and the interactive study. This does not establish deployment or change the production evidence recorded below.

## The call

Buffalo Projects should not launch three new CRUD products or add three equal destinations to the navigation.

It should launch one coherent presence system with three surface roles:

1. **The living record** is the public foundation. An Organization, Space, or owner-published Builder profile gets one calm, source-aware page that explains what it is, what is current, what it is connected to, and who can change it.
2. **The network lens** is discovery. The Map reveals Organizations, Spaces, and people in local context, then opens the same record in an attached inspector. It is not a second profile system.
3. **The publishing desk** is private operation. A verified or invited steward sees what needs attention, edits owner-controlled fields, reviews an exact public preview, and publishes only when the resource's gates are satisfied.

The living record should ship first. The other two attach where their jobs begin.

This preserves the existing product model:

- Organization is a sovereign actor with source-observed and owner-authored facts.
- Space is a sovereign operating environment with a real operator, place, rules, and publication lifecycle.
- Profile is an optional public view of a Builder. It is not a new top-level domain noun, an account type, or a prerequisite for using Buffalo Projects.
- Accounts remain access infrastructure, not public identity.

## Why this composition

The current local Organization page already points toward the right public answer: editorial hierarchy, source attribution, current activity, and a quiet stewardship action. The current Map already owns local discovery. The management screens already contain the beginnings of authority, readiness, and publication state.

The failure is not missing capability alone. The capability is split across unrelated compositions:

- the public Organization page reads like a record;
- the public Builder route reads like a wall of proof tiles;
- Profile publication is scattered across identity, account, and privacy settings;
- `/manage` reads like a generic resource-card dashboard;
- Organization and Space management expose many controls before presenting one clear next decision;
- exact public consequences are difficult to compare with the draft being edited.

The new composition makes the product legible without flattening its domains. Public presence, network discovery, and private stewardship are different jobs and should remain different surfaces.

## Direction exploration

The interactive study holds the same subjects and facts constant while changing the center of gravity. This isolates interface judgment from content novelty.

### Direction 1 — The living record

**Core idea:** a composed public document, not a dashboard. Identity and current state lead; activity and relationships follow; source and ownership controls appear where they are relevant.

**Best fit:** the canonical public presence for Organizations, Spaces, and profiles.

**Strengths**

- Fastest public comprehension.
- Closest to the strong existing Organization detail composition.
- Works without geography, account context, or owner access.
- Gives all three subjects a family resemblance without erasing their differences.
- Can hold observed facts and owner-authored facts apart without turning the page into a compliance screen.

**Risks**

- Long activity can collapse into a directory dump.
- A subtle ownership action may be missed unless it is attached to the record state.
- Profiles could regress into portfolio theater if evidence and current work do not govern the hierarchy.

**Mobile contract:** a single reading sequence. State, source, and owner action move directly below identity. Activity is progressively disclosed. No desktop rail is squeezed beside the document.

### Direction 2 — The network lens

**Core idea:** Organizations, Spaces, and people are actors in the same local network. A selected actor opens in an attached inspector without losing place or relationship context.

**Best fit:** Map discovery and cross-record navigation.

**Strengths**

- Makes Buffalo's local relationships tangible.
- Extends the existing Map instead of creating another top-level directory.
- Gives users a way to move from an opening or event to the Organization, Space, or person behind it.
- Can reveal connection and density that a standalone page cannot.

**Risks**

- Geography is weak or irrelevant for some people and remote organizations.
- It cannot carry full stewardship or a long public record.
- Too many entity types can turn the Map into an unlabeled ontology browser.

**Mobile contract:** the Map remains the field; the selected record becomes a draggable or stepped sheet with a visible return to the map. It is not rendered as a tiny split pane.

### Direction 3 — The publishing desk

**Core idea:** owners work from a revision queue, not a generic settings form. The interface names the one blocking issue, distinguishes observed from authored facts, and keeps an exact public preview beside the draft.

**Best fit:** verified Organization stewardship, invited Space operation, and deliberate Profile launch.

**Strengths**

- Makes authority, readiness, and publication consequences explicit.
- Replaces a card dashboard with a work surface organized by attention.
- Gives nervous owners confidence that they know exactly what will change.
- Supports distinct resource gates without inventing three management products.

**Risks**

- It is too operational to become anyone's public identity.
- A permanent checklist would feel bureaucratic after launch; completed work should collapse.
- An “exact preview” is harmful if it diverges from the production renderer.

**Mobile contract:** Draft and Preview are two explicit modes with a persistent status/action bar. The preview uses the production public renderer, not a miniature approximation.

### Rejected compositions

- **Three equal dashboard modules:** creates a second product taxonomy and makes account ownership look like Buffalo's main value.
- **A bento profile system:** turns evidence into decorative tiles and makes profiles feel like a separate portfolio product.
- **One universal shell:** the Map, public reading, and private operation have different spatial jobs.
- **Self-serve “create any resource”:** confuses account possession with authority over an Organization or Space.
- **Glass-heavy or card-heavy administration:** adds visual surface without clarifying the next decision.

## The full interface topology

```text
Map / Jobs / Events
        │
        ├── select an actor ──> Network inspector
        │                            │
        │                            └── open full record
        │
        └──────────────────────> Living record
                                      │
                         ownership-aware action
                                      │
                                      v
                               Publishing desk
                           Draft ─ Preview ─ Publish
```

The three public record types share a skeleton, not identical content.

| Region           | Organization                                    | Space                                      | Profile                                      |
| ---------------- | ----------------------------------------------- | ------------------------------------------ | -------------------------------------------- |
| Identity         | Name, kind, owned description                   | Name, place, operating description         | Name, chosen public introduction             |
| State line       | Source-backed, stewardship state, last observed | Draft/active/paused/closed, operator state | Private/link-only/public                     |
| Current          | Jobs, events, source-observed activity          | Programs, requests, operating status       | Public Projects, capabilities, contributions |
| Relationships    | Jobs, places, sources, Spaces                   | Operator, programs, Organizations, place   | Projects, collaborators, vouches             |
| Authority action | Correct, claim, or manage this record           | Request access or manage this Space        | Create, preview, edit, or withdraw my page   |
| Evidence         | Credited sources and observation dates          | Operator-authored rules plus sources       | Owner-selected evidence and provenance       |

## Journeys

### Public discovery

1. A person finds work, an event, a place, or an actor on the Map.
2. Selecting an actor opens a compact network inspector in context.
3. The inspector shows identity, current state, one useful fact cluster, and `Open full record`.
4. The living record gives the complete public account.
5. The final action adapts to the viewer and record: `Suggest a correction`, `Request stewardship`, `Manage`, or no action.

The system should never require an account merely to read public facts.

### Organization launch

1. Search before creation. The system finds or provisions one source-backed Organization record.
2. The requester reviews the existing record, credited sources, and what stewardship permits.
3. They request stewardship or accept a controlled invitation.
4. Buffalo verifies authority manually for the first release, recording who decided and why.
5. The steward adds only owner-authored fields; observed facts remain visibly separate.
6. The publishing desk shows the exact public page and any blocking check.
7. Publishing changes the stewardship state and owned fields. It does not silently overwrite observed facts.
8. Corrections and disputes remain available after publication.

**Do not allow:** unrestricted Organization creation from a signed-in account, unverifiable ownership language, or silent merging of duplicate records.

### Space launch

1. Buffalo provisions or invites the operator to a candidate Space. General self-serve creation stays closed initially.
2. The operator confirms the place, operating authority, public contact, and what the Space actually offers.
3. The publishing desk distinguishes required facts, optional capabilities, rules, and allowed external origins.
4. Readiness names the exact blocker: authority, place, operator contact, public description, or publication state.
5. The operator previews the full public Space record.
6. Publishing moves the Space to active only when the operator and the underlying activity are real.
7. Pausing or closing preserves the historical record while removing active invitations and requests.

The planned 469 concept stays visibly draft until a real operator has confirmed it. A beautiful page is not proof of an operating Space.

### Profile launch

1. A signed-in person chooses `Create public page`. Account creation alone does not create or publish a profile.
2. If no Builder exists, the system creates the private Builder record deliberately at this point.
3. The person claims a handle and sees conflicts or public URL consequences immediately.
4. They choose which identity fields, current Projects, capabilities, contributions, and vouches are public.
5. The exact public preview shows only the selected evidence.
6. They choose `Link only` or `Public`, then launch.
7. They can withdraw the page without deleting the account or private work.

Replace the current generic tile wall with the living-record hierarchy. A profile should answer “what is this person building or useful for now?” before it inventories their proof.

## State model the interface must expose

### Organization

| State                   | Public behavior                                      | Steward behavior              | Primary action                           |
| ----------------------- | ---------------------------------------------------- | ----------------------------- | ---------------------------------------- |
| Provisional / unclaimed | Source-backed record; no owner language              | No editing                    | Suggest correction / request stewardship |
| Claim pending           | Public record unchanged                              | Read-only claim receipt       | View request status                      |
| Verified draft          | Public record unchanged                              | Owned fields editable         | Resolve next blocker                     |
| Publicly stewarded      | Owned and observed facts visibly distinct            | Draft revisions available     | Publish revision                         |
| Disputed                | Neutral dispute notice where necessary               | Editing constrained by policy | Resolve dispute                          |
| Withdrawn               | Observed public facts may remain; owner copy removed | Revision history retained     | Request restoration                      |

### Space

| State   | Public behavior                         | Operator behavior              | Primary action                     |
| ------- | --------------------------------------- | ------------------------------ | ---------------------------------- |
| Draft   | Not indexed; preview only               | Facts and authority incomplete | Complete next requirement          |
| Blocked | Not publishable                         | Exact blocker visible          | Resolve blocker                    |
| Ready   | Previewable                             | All required gates satisfied   | Publish Space                      |
| Active  | Full living record and allowed requests | Operational controls           | Review requests / publish revision |
| Paused  | Clearly unavailable; history preserved  | New requests closed            | Resume                             |
| Closed  | Historical record only when appropriate | No active operation            | Archive/export                     |

### Profile

| State                  | Public behavior                                | Owner behavior                      | Primary action         |
| ---------------------- | ---------------------------------------------- | ----------------------------------- | ---------------------- |
| Absent                 | No route                                       | Account and private work unaffected | Create public page     |
| Private draft          | Owner-only preview                             | Selection and handle editable       | Finish preview         |
| Link only              | Resolves by URL; not promoted in discovery     | Fully editable                      | Make public / withdraw |
| Public                 | Living record and eligible network discovery   | Draft revisions available           | Publish revision       |
| Suspended or withdrawn | Public route unavailable or neutral per policy | Private data retained per policy    | Resolve / restore      |

Loading, empty, error, conflict, permission, and stale-data states need their own authored treatment. They should not fall through to a generic card or spinner.

## Composition changes

### Public records

- Create one route-owned record anatomy: identity, state/authority line, current activity, connections, evidence, and contextual action.
- Reuse its spatial rules across Organization, Space, and Profile renderers without introducing a universal data component.
- Use open field, typographic grouping, rules, and whitespace. Reserve containers for interaction or a meaningful inset.
- Lead with one sentence and one current fact cluster. Do not lead with counts, badges, or metadata.
- Keep source, owner, and observation date attached to the claim they qualify.
- Make the owner action quiet but findable. It must describe the actual state, not default to `Claim`.

### Map inspector

- Add explicit actor results only after their map projection is truthful and useful.
- Keep one inspector anatomy across Jobs, Events, Organizations, Spaces, and people: kind, title, one context line, current state, and one continuation.
- Preserve a synchronized list and keyboard path.
- On narrow screens, use a sheet with stable partial and expanded states.

### Publishing desk

- Replace `/manage` resource cards with an attention queue: `Needs you`, `Ready to publish`, and `Live`.
- Enter a resource at its next unresolved decision, not at a summary dashboard.
- Make observed, imported, and owner-authored values visually and semantically distinct.
- Use one production renderer for the exact preview.
- Keep publication state and the primary action visible while scrolling.
- Collapse completed setup checks after launch; do not turn ongoing stewardship into permanent onboarding.
- Put export, deletion, allowed origins, and other infrequent controls in secondary operations, not the main reading path.

## Launch-today boundary

On September 3, 2026, the reachable production routes `/organizations/arca`, `/spaces`, and `/manage` return 404. Local implementation is ahead of deployment. The release should describe only what can be verified after deployment.

### Safe to launch after checks and deployment

- Source-backed public Organization records, explicitly provisional when no steward is verified.
- Owner-published Builder profiles for existing or deliberately created Builders, with a real privacy/publication choice.
- A public Spaces explanation or registry containing only truthful draft/active states.
- Invite-only or manually provisioned Organization stewardship and Space operation.
- The living-record public composition and a publishing-desk preview of it.

### Do not claim today

- General self-serve verified Organization ownership.
- An active 469 Space without a real operator and operating facts.
- Working embeds while embed delivery is disabled or unconfigured.
- Broad multi-manager invitations before their authorization and revocation boundary is proven.
- A public profile for every account.
- Deployment, use, demand, or operating outcomes based only on local code.

## Work required

### P0 — release truth and safety

1. Decide the first release mode for Organization stewardship: controlled invitations or a named manual verifier. Do not auto-approve claims.
2. Exercise the Organization claim, correction, dispute, and withdrawal paths against the actual authorization policy.
3. Keep Space creation invite-only; record operator authority and the reason a Space is publishable.
4. Add a deliberate Builder/profile creation and publication action independent of account signup.
5. Confirm public serializers exclude UIDs, tokens, raw work events, private Projects, private registrations, and internal claim evidence.
6. Verify rules and API authorization, rate limiting, idempotent claim/request behavior, and audit evidence.
7. Align public machine descriptions only with routes and capabilities that are reachable after deployment.

### P0 — public interface

1. Extract the Organization page's best hierarchy into route-local living-record composition rules.
2. Recompose `/b/[handle]` around current work and chosen public evidence; retire the bento wall as the primary hierarchy.
3. Bring `/spaces/[slug]` into the same public family while preserving Space-specific status, place, operator, rules, and requests.
4. Add contextual `Correct`, `Request stewardship`, `Manage`, and `Edit my page` actions.
5. Author full empty, loading, error, unavailable, disputed, and permission states.
6. Verify desktop and narrow-screen reading order, focus order, line length, overflow, and reduced-motion behavior.

### P0 — publishing interface

1. Recompose `/manage` as an attention queue instead of a grid of resource cards.
2. Create a shared spatial contract for draft/preview/status while leaving domain fields and policies in their feature modules.
3. Render the production public view in preview mode with draft data so “exact preview” is true.
4. Give Organization, Space, and Profile one named blocker and one primary continuation at a time.
5. Move advanced controls behind deliberate secondary disclosure.
6. Add a persistent mobile mode switch and publication action.

### P0 — release proof

1. Run `pnpm check:deep` because ownership, privacy, and public serialization cross trust boundaries.
2. Run the Firebase rules suite for any rules change.
3. Run `pnpm build` and the relevant Chromium journeys.
4. Smoke-test production routes unauthenticated, as an unverified requester, as a verified Organization steward, as a Space operator, and as a Profile owner.
5. Confirm every public state at desktop and narrow width.
6. Add analytics for record view, ownership-action start, claim/request completion, preview, publish, withdraw, and return-to-edit. Do not treat page views as successful launches.

### P1 — after the first trustworthy release

- Duplicate Organization resolution and steward disputes.
- Multi-manager invitations with revocation and least-privilege roles.
- Embeds only after origin policy and delivery configuration are active.
- Profile discovery controls and network eligibility.
- Space requests and programs with operator-proven response handling.
- Portable export/import receipts after end-to-end behavior is proven.
- Publication history and side-by-side revision diffs when revision volume justifies them.

## Implementation ownership

| Work                         | Current owner or starting point                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Organization public record   | `apps/web/app/(public)/organizations/[slug]/page.tsx`                                                       |
| Space public record          | `apps/web/app/(public)/spaces/[slug]/page.tsx`                                                              |
| Profile public record        | `apps/web/app/(public)/b/[handle]/components/RecordBento.tsx` and its route                                 |
| Management entry             | `apps/web/app/(authenticated)/manage/ManageScreen.tsx`                                                      |
| Organization stewardship     | `apps/web/app/(authenticated)/manage/organizations/[id]/screen.tsx`                                         |
| Space operation              | `apps/web/app/(authenticated)/manage/spaces/[spaceId]/screen.tsx`                                           |
| Profile creation/publication | authenticated settings plus Builder API; consolidate the journey rather than adding another account setting |
| Public Organization policy   | `apps/web/src/organizations/policy.ts`, contracts, capabilities, and public handler                         |
| Space policy                 | `apps/web/src/spaces/contracts.ts`, capabilities, and public/request handlers                               |
| Public Builder projection    | `apps/web/src/composition/publicBuilderProjection.ts`                                                       |
| Map projection and inspector | `apps/web/src/map`                                                                                          |
| Design proof                 | Retired; this document preserves the dated conclusions                                                      |

The shared layer should own behavior and spatial relationships, not Organization, Space, or Profile meaning. Do not introduce a universal `ResourcePage`, `Profileable`, or `PublishableEntity` abstraction merely because the screens share anatomy.

## Acceptance criteria

The first release is ready only when:

- A visitor can distinguish an Organization, Space, and person within the first screen without learning Buffalo's data model.
- Every public claim indicates whether it is observed, owner-authored, or system-derived when the distinction changes trust.
- An unclaimed Organization cannot look verified.
- A draft Space cannot look operational.
- An account cannot become a public profile without an explicit owner action.
- A steward can identify the next blocker and the exact public consequence without reading a settings manual.
- Draft and public renderers do not materially diverge.
- The complete journeys work by keyboard and at narrow width without horizontal overflow.
- Withheld and private data never appears in public HTML, API responses, metadata, or machine descriptions.
- Production routes, not local screenshots, prove that the launch happened.

## Success after launch

Measure the system as an operating loop, not an artifact count:

- percentage of public records with a current credited source;
- stewardship requests that reach a verified decision;
- time from verified invitation to first truthful publication;
- published records that receive a useful return visit or correction;
- Spaces that respond to allowed requests while active;
- profile owners who deliberately publish and later maintain current work;
- disputes, withdrawals, stale records, and permission failures resolved safely.

The strongest near-term result is not “three new page types.” It is a coherent path from discovery, to trustworthy public understanding, to authorized stewardship, with no false claim of ownership or operation.
