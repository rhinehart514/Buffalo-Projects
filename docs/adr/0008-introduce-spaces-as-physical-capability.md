# Introduce Spaces as Buffalo Projects' physical capability

**Status:** Accepted product direction. Public activation remains gated by confirmed operating authority and delivery.

## Context

Buffalo Projects already helps people find source-backed Events across Buffalo and Western New York. It is also planning its first in-person working room with 469 Franklin Makerspace. Those two activities have different meanings and authority:

- Events are source-owned occurrences that Buffalo Projects makes easier to find.
- 469 Franklin is an independently operated Place where Buffalo Projects may make its own Capability available in person.

Treating every event venue as a Buffalo Projects place would imply relationships and operating authority that do not exist. Treating 469 only as the venue for one Event would miss the larger possibility: dependable physical places can distribute Buffalo Projects technology, working formats, and help without Buffalo Projects owning the building or the surrounding institution.

The product needs a public name for that second relationship while preserving the existing Place, Host, Event, Session, and operator boundaries.

## Decision

Buffalo Projects will introduce **Spaces** as the public family of physical places where Buffalo Projects has an explicit, current, and continuing role in making useful Capability available in person.

The public model is:

> Events are things people can attend. Spaces are places where people can build with Buffalo Projects Capability.

The first intended instance is **Buffalo Projects at 469 Franklin**. 469 Franklin may be described as the planned first and flagship Space while delivery remains unproved. It becomes an active Space only after its operator, Buffalo Projects' role, access, operating responsibilities, and at least one real Session are confirmed. “Flagship” describes the depth and example-setting role of the Buffalo Projects presence; it never implies ownership of the property or authority over independently hosted activity.

Spaces is a first-party product and distribution concept, not a new peer in the native company grammar, a replacement for Place, or a claim that Buffalo Projects operates every participating location.

## Domain boundary

A Space is an earned public designation over existing objects and relationships:

```text
Place + independent operator + explicit Buffalo Projects role
      + current access and operating facts + source evidence
      = Space

Space + bounded time + Host + participation terms = Session
Host invitation + occurrence + registration authority = Event
```

- **Place** remains the stable, evidence-scoped geographic identity. A venue or address is not automatically a Space.
- **Operator Organization** retains authority over the property, ordinary access, building rules, and the capabilities it owns.
- **Buffalo Projects' role** states exactly what Buffalo Projects provides, such as technology, a working-room format, facilitation, or follow-through.
- **Host** identifies who is responsible for a particular Session's access, schedule, conduct, safety, resources, promises, cancellation, and communication. Space operator and Session Host may differ.
- **Session** remains a bounded period of work. Working room remains a Session format.
- **Event** remains a source-owned occurrence or series. A Session may have a public Event representation without collapsing the two records or their operational responsibilities.

An implementation may store a versioned Space participation record or compile a public Space projection, but it must reference the canonical Place and Organization identities. It must not create a competing geographic identity or infer a relationship from co-location.

At minimum, an active Space representation needs attributable and current facts for:

- Place and operator identity;
- Buffalo Projects' role and the operator's acknowledged relationship;
- planned, active, paused, or ended state with effective dates;
- access, cost, schedule or availability, capacity, accessibility, and relevant equipment or Capability;
- conduct, safety, cancellation, emergency, communication, and follow-through responsibility;
- the legitimate booking, registration, or participation action; and
- Sources, observation times, uncertainty, and correction paths.

## Events and Spaces remain independent

Events remains the broad, source-neutral discovery release. A qualifying Event is published under the same source, freshness, and quality rules whether or not it occurs at a Space. Space participation cannot buy inclusion, improve hidden ranking, transfer participant data, or imply Buffalo Projects endorsement.

A Space surface may show two clearly separated streams:

1. **Buffalo Projects at this Space** — Sessions and Capability for which Buffalo Projects has an explicit role.
2. **Happening at this Place** — source-backed Events occurring there, each under its own organizer and registration authority.

Every Event continues to state who organizes it, where it occurs, and who owns registration and attendance decisions. When Buffalo Projects contributes to an Event or Session, the interface names the exact contribution. Listing an Event, locating it at a Space, or making it easier to find does not make it a Buffalo Projects Event.

The current Map's Place projections are not Spaces. They may include venues and other geographic identities inferred from published Jobs and Events. Do not rename the Place layer, add a Space badge to an unconfirmed relationship, or treat every event venue as participating.

## Public and navigation boundary

While only one unconfirmed room exists:

- `/open-cohort` remains the honest interest and compatibility path;
- public language may describe the planned first Space at 469 Franklin but cannot imply an active schedule, delivered Session, recurring program, or Buffalo Projects ownership;
- 469 remains independently owned and operated; and
- Spaces does not need a permanent top-level navigation item or Map filter.

A planned `Buffalo Projects at 469 Franklin` surface and `/spaces` explanation may publish the model and its honest activation state before delivery. Active discovery, a Space Map layer, and permanent primary navigation are earned only after sustained useful cadence at 469 or a second credible Space demonstrates that the family is real.

Open Cohort storage and consent remain scoped to communication about the planned first working room. A route or naming migration cannot broaden that Permission into general Spaces news, marketing, or unrelated event communication.

## Evidence and activation gates

Before calling a Space active, Buffalo Projects must establish:

1. operator-confirmed identity, naming, and permission to describe the relationship;
2. the operator's and Buffalo Projects' respective roles;
3. access, date or cadence, capacity, equipment, accessibility, conduct, safety, cancellation, emergency, communication, and follow-through responsibility;
4. the Host, registration owner, and participation terms for the first Session;
5. a current, source-backed public representation and correction path; and
6. at least one confirmed Session.

A delivered Session proves only delivery. Attendance, useful Project progress, voluntary return, repeated availability, host burden, and failure recovery must be measured separately before claiming usefulness, recurrence, or a repeatable Spaces model.

## Consequences

- Spaces gives Buffalo Projects a physical distribution layer without making real estate or a venue network the company model.
- 469 Franklin can become the fullest first expression while retaining its own identity and operating authority.
- Events can remain comprehensive in intent and neutral in treatment while Spaces remains deliberately small and earned.
- The same Buffalo Projects Capability may later appear through a makerspace, library, school, business, or other independently operated Place under a specific relationship rather than a generic partnership claim.
- Any later Space module must follow ADR 0007: preserve deep Place, Event, Session, Organization, and source semantics; reuse shared Capability and projection contracts; and earn a public surface instead of multiplying directories.
- Individual access to Buffalo Projects Capability remains free. Future operator, sponsor, or organization economics cannot purchase Event treatment, participant access, private Project context, or authority over another owner's work.

## Rejected alternatives

- **Make Spaces a venue directory.** This duplicates Place, creates another shallow portal, and implies relationships Buffalo Projects cannot support.
- **Call every Event venue a Space.** Co-location does not establish Buffalo Projects Capability, permission, responsibility, or endorsement.
- **Make 469 a Buffalo Projects location.** Buffalo Projects does not own or operate 469 Franklin and must not borrow that authority.
- **Treat a Space as an Event series.** The durable relationship, physical Capability, access facts, and operating responsibilities outlive any one occurrence.
- **Give Space Events preferred treatment.** This would corrupt the source-neutral Events product and turn physical relationships into pay-to-play distribution.
- **Launch a chapter, franchise, or membership network.** Participation does not create ownership of a Place, Person, Project, audience, or community.
