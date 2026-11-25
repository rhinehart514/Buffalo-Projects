# Project engagements

A Project engagement records one party's role in one Project. The party is a person (a builder with a profile) or an Organization. It connects the Work, Builders and Organizations contexts without moving authority between them: a party never edits a Project, and a Project's owner never speaks for a party.

## Language

**Project engagement**:
One party's stated role in one Project, agreed by both sides. Each side acts only through its own authority: the Project's owner and co-owners for the Project; the person themself, or the owners and stewards of the Organization, for the party. Either side may propose; the other confirms.
_Avoid_: Partnership, sponsorship agreement, membership

**Project side**:
The Project's owner and co-owners, acting for the Project. A collaborator is not on it.

**Party**:
The one the engagement names: a **person** (a builder with a profile at `/b/[handle]`) or an **Organization**. A person must have a profile, and never owns or co-owns the Project they are a party to, so nobody signs for both sides. The record keeps the party's kind and id, never a copy of its name.
_Avoid_: Counterparty, partner, participant

**Engagement role**:
What the party is to the Project. Five roles, each worded from the Project's point of view on its page and from the party's own on theirs.

- **Requester** ("Built for"; on the party's page "Asked for"): the party asked for the work and decides whether the delivered work meets its brief.
- **Host** ("Supported by"; "Supported"): the party supports the work with space, equipment, a program or money.
- **User** ("Used by"; "Uses"): the party uses what the Project produced.
- **Attester** ("Confirmed by"; "Confirmed"): the party confirms that the work happened as described.
- **Contributor** ("Made with"; "Helped make"): the party helped make the work. It attaches no grant: it never lets the party edit the Project, and it is not a co-owner or a collaborator.
  _Avoid_: Client (for every role), endorsement, collaborator (that is a grant: see projects), member, staff

**Proposal**:
One side's request to record an engagement. A proposal is not the relationship; it becomes one only when the other side confirms. A person proposes from a Project's open ask, or the owner names a person who then confirms.
_Avoid_: Application, invitation (when meaning a team invitation)

**Brief**:
What a requester asked for, frozen as the builder saw it when proposing: an Organization's published project Offering, or a person's own published need ask on their own Project. Answering it is how someone claims "Built for".
_Avoid_: Contract, scope of work

**Delivery**:
The Project side's statement that requested work is ready for the requester's decision, with an optional link to the result.
_Avoid_: Shipment (the weekly production record), completion

**Acceptance**:
The requester's decision that a delivery meets its brief. Acceptance records a judgment by the requester; it does not certify quality, payment or continued use.
_Avoid_: Verification, approval to publish

**Engagement update**:
A dated note shared between the two sides of an engagement. Updates are private to the people acting for those sides.
_Avoid_: WorkEntry, public post

**Public credit**:
A public line such as "Built for {party}" on the Project's page and the party's page. It appears only while both sides keep their opt-in, the Project is public, the party is public (a person's profile, or an Organization), and the engagement has reached its credited state (accepted for requesters, active for other roles). Either side can take its opt-in back at any time, and then it shows nowhere.
_Avoid_: Endorsement, testimonial, partnership announcement

## Rules

- An Organization can propose only to a public Project. A Project's people can propose only to a public Organization that someone stewards, so a person can answer.
- A person proposes only from a published, open ask on a public Project that is not theirs. The owner can name a person by handle instead; only that person sees it until they confirm.
- A requester engagement needs its brief when the Project side proposes it: an open `project` Offering for an Organization, or the person's own published, open `need` ask for a person. A party proposing as requester needs none.
- Only the side that did not propose can confirm or decline. Only the proposing side can withdraw a pending proposal.
- Only the Project side delivers. Only the party accepts or asks for changes.
- Accepted engagements are final; their public credit can still be taken back by either side.
- A person acts for themself only while their account is active and they hold no owner or co-owner grant on that Project. An Organization is acted for by the grant holders its own policy admits, with a verified email to write.
- Engagements never expose a builder's private WorkEntries, a private Project's content, or an Organization's or a person's private records to the other side.
- A person's account deletion removes the engagements they own or are a party to.
