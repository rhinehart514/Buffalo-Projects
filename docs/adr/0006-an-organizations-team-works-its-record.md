# An Organization's team works on its record

ADR 0005 put an Organization's work on one Team but left that Team powerless over the record. Jacob decided on November 15, 2026 that the people an Organization's team owner invites can add and change its roles and events, that what they add or correct shows everywhere jobs and events show, that people can express interest the Organization sees, and that the old `/manage` workspace (Organizations, Spaces, Cohorts) is retired and deleted. This amends ADR 0005; grants stay the only authority, and team membership and grants are kept in step instead of merged.

## Authority: membership and grants move together

- Joining an Organization's team (by its invite link, or by a granted claim) issues the person an active `steward` grant on that Organization, signed `team:{teamId}`, unless they already hold an active grant. The claimant keeps the grant the claim gave (owner or steward).
- Leaving or being removed from the team revokes the grant signed `team:{teamId}`. A grant issued some other way (an owner's own claim) is left alone.
- Edits are always checked against grants (`readOrganizationAuthority`), never against team membership, so the two can drift without granting anything.
- Grant invitation emails and `organizations/team.ts`'s invitation flow go; the team's invite link replaces them.

## What a team can do to its Organization's record

- **Add a role or an event**: an Offering (`organizationsV2/{id}/offerings`, kinds `job` and `event`), published or closed by grant holders.
- **Correct a role or event read from a source**: an Adjustment (`organizationsV2/{id}/adjustments/{recordType}:{recordId}`), owned by Organizations: `{ recordType: "jobs.opening" | "events.event", recordId, closed: boolean, pay: string | null, location: string | null, note: string | null, updatedBy, updatedAt, revision }`. Pay is what the employer states, as typed; nothing is estimated.
- Both are written through team-scoped routes (`/api/teams/[teamId]/organization/...`) that resolve the team's Organization and check the caller's grant. (Superseded by ADR 0007: they are written from the Organization's own page through `/api/organizations/[id]/team`, still checked against grants.)

## Where it shows

- A published job Offering is an employer-posted opening: it joins the jobs list, the map, search, job pages and the agent tools as `organization-posted`, with the employer's own pay if stated. A published event Offering joins the events index the same way.
- An Adjustment overrides what its source says wherever the record shows: a closed role or event leaves current listings, and corrected pay or location shows as stated by the Organization, dated.
- Jobs and Events read Offerings and Adjustments by reference from Organizations at read time; they never copy them into source snapshots.

## Interest

- A signed-in person can follow an Organization, ask to be told about a role or an event, or say they're interested in one. Interest is theirs (`interest/` owns it), expires after 90 days unless renewed, and is never inferred from views.
- The Organization's team sees counts per Organization, role and event, and a person's name and note only when that person chose to share them. No contact export.

## Retired

`/manage/**`, `/api/manage/**`, the workspace shell and managed-resource navigation, Space editing and Cohort running are deleted. Public Space and Cohort pages stay read-only; joining a Cohort goes away until a Cohort runs through a Team. Operator tools that lived under `/manage` (intelligence, actions) move under `/admin`.

Accepted November 15, 2026.
