# Project engagements

A Project engagement records one role someone has in one Project. That someone is a person (a builder with a profile) or an Organization. It connects the Work, Builders and Organizations contexts without moving authority between them: the other side never edits a Project, and a Project's owner never speaks for them.

## Language

**Project engagement**:
One person's or Organization's stated role in one Project, agreed by both sides. The two sides are the Project's owners (its owner and co-owners; a collaborator is not one) and the other side (the person themself, or the owners and stewards of the Organization). Each acts only through its own authority. Either side may propose; the other confirms. A person must have a profile, and never owns or co-owns the Project they are engaged with, so nobody signs for both sides. The record keeps the other side's kind and id, never a copy of its name, and no title of the Project: it reads the name as it stands.
_Avoid_: Partnership, sponsorship agreement, membership, counterparty, partner, participant

_In code_: `side` is `"project"` for the Project's owners and `"party"` for the other side, and `partyKind`/`partyId` name them. These are identifiers, not domain words; don't use them in copy or docs.

**Engagement role**:
What the other side is to the Project. Five roles, each worded from the Project's point of view on its page and from the other side's own on theirs.

- **Requester** ("Built for"; on their page "Asked for"): the other side asked for the work and decides whether the delivered work meets its brief.
- **Host** ("Supported by"; "Supported"): the other side supports the work with space, equipment, a program or money.
- **User** ("Used by"; "Uses"): the other side uses what the Project produced.
- **Attester** ("Confirmed by"; "Confirmed"): the other side confirms that the work happened as described.
- **Contributor** ("Made with"; "Helped make"): the other side helped make the work. It attaches no grant: it never lets them edit the Project, and it is not a co-owner or a collaborator.
  _Avoid_: Client (for every role), endorsement, collaborator (that is a grant: see projects), member, staff

**Proposal**:
One side's request to record an engagement. A proposal is not the relationship; it becomes one only when the other side confirms. A person proposes from a Project's open ask, or the owner names a person who then confirms.
_Avoid_: Application, invitation (when meaning a team invitation)

**Brief**:
What a requester asked for, frozen as the builder saw it when proposing: an Organization's published project Offering, or a person's own published need ask on their own Project. Answering it is how someone claims "Built for".
_Avoid_: Contract, scope of work

**Delivery**:
The Project owners' statement that requested work is ready for the requester's decision, with an optional link to the result.
_Avoid_: Shipment (the weekly production record), completion

**Acceptance**:
The requester's decision that a delivery meets its brief. Acceptance records a judgment by the requester; it does not certify quality, payment or continued use.
_Avoid_: Verification, approval to publish

**Engagement update**:
A dated note shared between the two sides of an engagement. Updates are private to the people acting for those sides.
_Avoid_: WorkEntry, public post

**Public credit**:
A public line such as "Built for {name}" on the Project's page and the other side's page. It appears only while both sides keep their opt-in, the Project is public and on its owner's page, the other side is public (a person's profile, or an Organization), and the engagement has reached its credited state: accepted for a requester; for other roles, active, or ended after having been active (that it happened stays true). One declined or withdrawn is never credited. Either side can take its opt-in back at any time, and then it shows nowhere.
_Avoid_: Endorsement, testimonial, partnership announcement

## Rules

- An Organization can propose only to a public Project. A Project's owners can propose only to a public Organization that someone stewards, so a person can answer.
- A person proposes only from a published, open ask on a public Project that is not theirs. The owner can name a person by handle instead; only that person sees it until they confirm.
- A requester engagement needs its brief when the Project's owners propose it: an open `project` Offering for an Organization, or the person's own published, open `need` ask for a person. The other side proposing as requester needs none.
- Only the side that did not propose can confirm or decline. Only the proposing side can withdraw a pending proposal.
- Only the Project's owners deliver, and they can end delivered work the requester never answers. Only the other side accepts or asks for changes.
- Collaborators can edit a Project but cannot read what the two sides said to each other.
- One record per person or Organization, Project and role: answering a second brief in the same role reopens it once it is closed.
- Nobody acts for both sides: someone who owns or co-owns the Project cannot answer for an Organization they hold a grant on, and the other way round.
- Accepted engagements are final; their public credit can still be taken back by either side.
- A person acts for themself only while their account is active and they hold no owner or co-owner grant on that Project. An Organization is acted for by the grant holders its own policy admits, with a verified email to write.
- Engagements never expose a builder's private WorkEntries, a private Project's content, or an Organization's or a person's private records to the other side.
- A person's account deletion removes the engagements they own or are the other side of.
