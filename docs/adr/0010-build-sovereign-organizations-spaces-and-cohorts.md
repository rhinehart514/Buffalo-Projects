# Build portable, owner-controlled Organizations, Spaces, and Cohorts

**Status:** Accepted product and architecture direction; initial implementation is in progress.

**Implementation boundary (2026-09-05):** The worktree contains the first
versioned Organization, Space, and Cohort contracts and repositories; public
Organization reads; private management and public-summary route seams; the
public read-only MCP network surface; dedicated embed responses; and a dry-run
migration command. Organization claim intake, reviewed status, an admin review
API with transactional steward grants, and account-only management signup also
exist locally. These are local implementation capabilities, not evidence
of deployment, operator acceptance, a completed production claim, a configured OAuth
provider, an active Space, an active Cohort, or outside adoption. Production
release remains gated on the release checks in the implementation
specification.

## Context

Buffalo Projects already represents Organizations underneath source-backed Jobs
and Events. The public Map collapses current Jobs into stable employer
identities, Events retain their host Organizations, and shared public identity
code distinguishes Organizations, Places, and Sources. This is a useful base,
but an Organization is still only a thin identity inferred from a source. It
cannot steward its public information, connect its own sources, operate a
Space, convene a Cohort, embed Buffalo Projects technology, or move its records
to another installation.

The first Spaces implementation made a different mistake. It hard-coded a
Buffalo Projects description of 469 Franklin, treated Buffalo Projects as the
owner of the working format and follow-through, and made Buffalo Projects'
own page the evidence for the relationship. That protects against overstating
469 ownership, but it still puts Buffalo Projects in control of describing how
469 operates. The new implementation treats that page as compatibility
context while a separately operated Space remains the authority for its own
facts and operations.

The historical Cohort implementation was account-first and application-first.
It required a Builder identity and detailed Project context before a person
could enter a matched group. The replacement Open Cohort flow correctly
reduced collection and added double opt-in, but it is an interest list for one
possible room rather than technology for groups that choose to continue.

Jacob confirmed a broader direction:

- Organizations connect the Map, Jobs, Events, Spaces, Cohorts, and future
  Buffalo Projects releases;
- a Space and its operator retain their identity, rules, information, and
  operating authority;
- a Cohort may emerge from real participation, begin or continue virtually,
  and later meet through one or more Spaces;
- Buffalo Projects should provide embeddable operational technology without
  turning Organizations into tenants or participants into an owned audience;
  and
- the foundational technology should be open source, portable, and capable of
  being self-hosted while Buffalo Projects operates the strongest hosted and
  compiled Buffalo network.

## Decision

Buffalo Projects will build three distinct, connected domain objects:

1. **Organization** is a durable local actor. It can publish information, own
   Sources and decisions, operate Spaces, convene or support Cohorts, employ
   people, host Events, and publish Jobs. It is not an account, tenant, or
   universal profile containing every fact about the Organization.
2. **Space** is an independently operated, physically anchored environment
   whose operator chooses to make its access, capabilities, availability, and
   participation routes legible. A Space references a canonical Place and one
   or more operator Organizations or authorized people. Buffalo Projects does
   not need to own the format or maintain a permanent physical role for the
   Space to exist.
3. **Cohort** is a group of people who intentionally continue together around
   a shared reason, rhythm, or responsibility. A Cohort can be independent or
   Organization-convened, remains private by default, can meet virtually, and
   can request or use Spaces without becoming property of a Space operator.

These are not three account types or mandatory navigation tabs. Jobs and
Events keep their independent source semantics, lifecycles, and legitimate
actions. The Map, object pages, embeds, feeds, APIs, and MCP are authored
projections and distribution adapters over the domain objects and published
vertical records.

### Product relationships

```text
Organization ──publishes────> Job
Organization ──hosts────────> Event
Organization ──operates─────> Space ──located at──> Place
Organization ──convenes─────> Cohort
Cohort ──requests / uses────> Space
Cohort ──meets virtually or physically over time
```

An Organization can operate no Spaces or several Spaces. Several
Organizations can share responsibility for one Space. A Cohort can exist
without an Organization and use no Space, one Space, or several Spaces. These
distinctions remain in the data even when one public page presents a simple
case such as 469 Franklin as one coherent presence.

### Authority

- Named people and approved service identities authenticate. An Organization
  never shares one login.
- Resource roles are stored and checked against the specific Organization,
  Space, or Cohort. Dynamic resource membership is not encoded into Firebase
  custom claims.
- Organization stewards control Organization-authored fields and connected
  Sources. They cannot erase or rewrite source-observed Jobs, Events, or other
  independently supported public facts.
- Space managers control Space-authored facts, availability, access terms,
  imagery, embeds, and whether a Cohort may use the Space.
- Cohort conveners control invitations, schedule, declared purpose, and the
  minimum information shared in a Space request. Participants control their
  own identity, participation, work, and visibility.
- Buffalo Projects controls its software, compilation, security, editorial
  review, source attribution, network admission, and first-party distribution.
  Hosting or compiling a record does not transfer the owner's authority.

### Identity and accounts

An account is an access mechanism, not a product noun. Public discovery stays
accountless. A verified email or expiring invitation can support a first
private interaction. Durable authentication is required only when a person
needs recovery, repeated private access, or management authority.

The current Builder account and public handle are not prerequisites for an
Organization, Space, or Cohort. Existing Builder and Project capability
remains compatibility and is not silently migrated.

### Open source and portability

The contracts, domain validation, permission model, public projections,
embeddable clients, import/export formats, MCP implementation, and reference
operator experience will be open source under the repository's MIT license.
Organizations may use Buffalo Projects hosting or operate a compatible
installation. Participation in Buffalo Projects' compiled public network is
separate from running the software and requires explicit admission, source
quality, and correction boundaries.

The durable advantage is the maintained Buffalo intelligence, entity
resolution, integrations, operational reliability, evaluation, relationships,
and quality of the hosted products, not captive public facts or private data.

## Relationship to earlier decisions

- This decision supersedes [ADR 0008](./0008-introduce-spaces-as-physical-capability.md)
  where that decision requires a continuing Buffalo Projects role, a Buffalo
  Projects-owned working format, or a confirmed Session before an
  independently operated Space can exist. It preserves the separation of
  Space, Place, Organization, Event, source authority, and operator ownership.
- It supersedes [ADR 0002](./0002-product-architecture.md) where Cohorts are
  only bounded sequences of Buffalo Projects Incubator Sessions. It preserves
  accountless public information, minimum necessary consent, optional
  continuity, and the independence of Jobs and Events.
- [ADR 0005](./0005-build-the-shared-intelligence-and-capability-layer.md)
  continues to govern shared Intelligence, institutional competition,
  openness, and owner control.
- [ADR 0006](./0006-use-buffalo-projects-native-company-grammar.md)
  continues to govern company language. Organization, Space, and Cohort are
  domain objects and product language where useful, not new peer company
  layers.
- [ADR 0007](./0007-compile-deep-modules-through-shared-capability-and-surface-runtimes.md)
  governs the implementation: deep modules keep distinct semantics and
  compile through shared identities, projections, capabilities, and authored
  surfaces.
- [ADR 0009](./0009-operate-the-result-to-capability-production-loop.md)
  continues to require bounded promises, evidence, follow-through, and honest
  claims. Network activity, claims, embeds, attendance, and accounts do not by
  themselves prove Capacity or outcomes.

## Consequences

- Organization becomes a deep module and the stable actor joining current and
  future public records. It does not become a generic container that owns
  every related record.
- The existing source-derived Organization catalog becomes migration input,
  not the canonical writable store.
- The 469 Franklin migration seed is a draft operator-controlled Space record,
  not a Buffalo Projects-authored priority claim. Activation and public facts
  require 469 authority, but Space existence does not require Buffalo Projects
  to run its operations. The seed is not applied to production by this
  implementation.
- Cohorts must be rebuilt from a new versioned store. Historical memberships
  and Open Cohort interest consent are not general Cohort membership.
- Public embeds and private operational controls require separate security
  boundaries. Buffalo Projects will not weaken framing protections for the
  entire application.
- Open source makes exit and independent operation credible. Federation starts
  with documented exports and signed public feeds rather than premature
  real-time distributed state.

## Rejected alternatives

- **Space and Organization are the same record.** This fails for multi-site,
  virtual, shared, and no-location Organizations and corrupts Place authority.
- **Every Organization is a tenant.** This makes the account hierarchy define
  the product and treats source-derived public identities as empty customer
  workspaces.
- **Organizations directly edit all related Jobs and Events.** Claiming an
  identity does not transfer authority over independently sourced records.
- **Buffalo Projects owns every Cohort.** Convening, hosting, funding, and
  providing technology grant different, bounded authority.
- **Everything is federated immediately.** Real-time multi-node permissions,
  revocation, encrypted group state, and conflict resolution add risk before
  export, signed feeds, and one self-hosted reference installation prove need.
- **Open source only the client widget.** Portability is not credible unless
  contracts, server behavior, permissions, and import/export are also usable.
