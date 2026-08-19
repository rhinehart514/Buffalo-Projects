# Buffalo Projects product context

Buffalo Projects makes it easier to make things happen in Buffalo. It is building a free incubator by first publishing useful local information and testing one beginner-safe room where people can learn or make together.

## Current public truth

The public front door is an accountless Map of Buffalo and Western New York. It combines source-attributed Jobs and Events with honest geographic coverage, synchronized results, and direct routes to the source that owns each listing.

The Map has three durable pages: `/`, `/jobs`, and `/events`. Jobs and Events keep their own URLs, page identity, and focused entry states, while all three pages use the same Map experience. Individual Job and Event details remain separate, indexable routes.

The Map accepts keywords or an ordinary description of what someone wants to find. It shows the interpreted criteria and why a result matched. Artificial intelligence (AI) can interpret the query when configured, and deterministic local search remains available when it is not. Search never invents listings, qualifications, pay, locations, or source facts.

The current public invitation is interest registration for a planned free, in-person Open Cohort for people learning and building with AI. Beginners belong. No cohort is active, no dates are announced, and no attendance, usefulness, return, Project, or community outcome has been proven. Interest is not an application, selection, invitation, membership, or confirmed seat.

The planned first format is 12 people at 469 Franklin Makerspace, twice monthly from 5 to 8 PM. Treat the location and format as plans until Buffalo Projects confirms venue authority, schedule, accessibility, capacity, facilitation, consent, equipment, conduct, arrival, and cancellation details.

## Current product shape

- **Free Public Utilities** help people find, understand, and act on useful local information without joining a program
- **Open Cohort** is the active room-first test and the first planned delivery format for the Incubator
- **Incubator** is the direction for helping a person bring an idea, question, or unfinished Project and make meaningful progress with useful information, AI, tools, working time, and people
- **Hiring Beta** is a bounded intake for one real business role, not general organization access or a hiring promise
- Authenticated workspaces, builder profiles, work records, matching, cohort administration, the command-line interface (CLI), and the Model Context Protocol (MCP) server are inherited capabilities until current evidence earns them a role in the product

The next proof is one useful room. People attend, spend meaningful time learning or making, beginners participate, some leave materially further along, promised follow-through happens, and at least one person chooses to return or continue.

## Roadmap

**Find it. Make it. Keep going.**

This is the Buffalo Projects roadmap and the simplest explanation of how the whole product fits together.

### 1. Find it

Help a person see what exists and what could help. The Map, Jobs, Events, guides, and other free Public Utilities belong here. They should be useful without an account, stay honest about their sources, and help someone take a real next action.

This part is current and live. Keep improving it, but do not expand it merely to add more layers or listings. A new utility earns its place when it helps someone complete a useful local workflow.

### 2. Make it

Help a person start something or move an unfinished Project forward. Open Cohort is the first planned way to test this. Useful information, AI, tools, working time, and people should support the Project Owner's direction rather than replace it.

The next proof is one useful room. People attend, beginners participate, some leave materially further along, and the room produces concrete work rather than only conversation or enthusiasm.

### 3. Keep going

Help the person preserve what changed, receive promised follow-through, work with useful people, and choose whether to continue. Projects are the durable home for that continuity when a one-off action is no longer enough.

This part remains unproven. Earn it by completing follow-through after the first room, seeing at least one person return or continue, and learning which repeated burdens software can safely remove. Do not restore inherited workspaces, records, matching, or administration as public product requirements before real use proves their role.

The roadmap is a sequence of abilities, not a release calendar. Earlier abilities remain useful as later ones become real. Every product surface should help someone find it, make it, or keep going. Everything else is infrastructure, inherited compatibility, a bounded experiment, or something to remove.

The accepted product architecture, module seams, transitions, supporting capabilities, and rejected alternatives are recorded in `docs/adr/0002-product-architecture.md`.

## Lifecycle and ownership

| Status | Surfaces and concepts | Owner and visibility | Disposition |
| --- | --- | --- | --- |
| Current | Map at `/`, focused `/jobs` and `/events` views, source-owned Job and Event details, guides, methodology, and local saving | Map, Jobs, and Events modules; public and accountless | Keep one public utility journey. Listings remain source-attributed and geographic precision stays explicit. |
| Current | `/open-cohort` and Interest Registration | Incubator module; public and accountless, with private registration data | Keep one canonical intake. Registration permits cohort communication only and makes no scheduling, selection, seat, or outcome promise. |
| Planned | The first Open Cohort Session and the Incubator's deeper Project support | Incubator; no active Session or participant delivery surface | Confirm the room and run it before publishing a schedule or claiming attendance, usefulness, continuation, or reusable incubator software. |
| Inherited | `/signin`, token or account handoffs at `/join`, `/app`, `/b/*`, invitations, vouches, cohort administration, `/developers`, the CLI, and the account-record MCP package | Authentication, workspace, builder services, CLI, and MCP packages; protected, explicitly shared, direct-link, or noindex depending on the surface | Preserve authorization, privacy, existing-user access, and compatible reads. Do not use these routes as public intake or evidence that the current Incubator requires accounts. |
| Experimental | Hiring Beta and the organization-authenticated discovery MCP at `/api/mcp` | Bounded operations and discovery services; not part of public navigation or the current offer | Keep isolated from public claims and expansion. Promote only after an explicit product decision and observed use justify a current workflow. |
| Experimental | `/design/*` studies and prototypes | Design environment; local and non-indexed, redirected away in production | Use for inspection and comparison only. A prototype does not establish public behavior. |
| Retired | Application, program, cohort-administration, dashboard, gallery, workspace, target, and similar legacy route names handled in middleware | Compatibility redirects only | Keep the smallest useful redirect while old links may exist. Do not restore the retired noun or route as a parallel product surface. |

## Proof and remaining boundary

Fresh local evidence observed on 2026-08-19 shows one implemented route spine: the shared Map at `/`, `/jobs`, and `/events`; source-owned detail continuations; and the planned Open Cohort explanation and Interest Registration at `/open-cohort`. The normal repository check and an isolated production build passed. The built standalone application passed 32 selected Chromium journeys with one intentional skip, plus focused narrow-width and accessibility checks. Nineteen focused Map, Interest Registration, and discovery-metadata tests also passed. Inherited account and developer routes remain reachable for existing users but are outside public navigation and search indexing unless a Project Owner deliberately shares a public record.

This is local implementation evidence, not proof of deployment or participant value. Production deployment of the current uncommitted work, venue authority, Session readiness, successful Interest Registration persistence against production services, attendance, usefulness, follow-through, and return remain unproved. The next product proof is still one useful room, not another software surface.

## Shared language

- **Project**: an effort by one or more people to make something happen. A Project Owner controls its direction
- **Project Owner**: the person who decides what a Project becomes and which help, participation, or action fits
- **Collaborator**: a person who contributes to a Project without taking control from its Project Owner
- **Contribution**: useful work, information, judgment, access, or support given to a Project
- **Project Update**: a dated account of what changed in a Project
- **Result**: something that became true because of the work
- **Open Cohort**: the planned free, beginner-safe room for learning and making together. It is not a membership gate
- **Participant**: a person taking part in a Session. Participation does not imply selection, membership, public identity, or an obligation to return
- **Host**: a person responsible for welcome, conduct, and a usable room
- **Facilitator**: a person who helps Participants understand the Session and access useful support without directing their Projects
- **Session**: a scheduled period when Participants can learn or make together
- **Map**: the accountless surface that combines public local information with an operable list and honest geographic presentation
- **Organization**: a stable entity that may publish changing openings, host Events, or contribute other public information
- **Opening**: one current source-owned role under an Organization. Buffalo Projects routes people to the source and never becomes the employer or application owner
- **Event**: an independently organized activity shown with source and host attribution. It is not Buffalo Projects programming unless stated
- **Place**: a verified physical location. City, regional, rotating, approximate, and remote labels remain honest coverage instead of becoming false addresses
- **Interest Registration**: consent to receive Open Cohort communication. It does not permit publication of a person's identity or work
- **Human Approval**: the person's explicit decision before consequential communication, publishing, payment, or another action that should remain under their control

Avoid invented stages or machinery when an ordinary noun or action works. Do not use Intent, Preparation, Evidence, Next Move, Work Receipt, Work Note, Intent Thread, Passport, Capability Contract, Capability Ledger, Open Project Room, Project Pathway, proof profile, ecosystem operator, capability provider, or need owner as product language.
