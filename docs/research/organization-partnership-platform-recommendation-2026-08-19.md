# Buffalo Projects organization platform: strategic and technical recommendation

Date checked: 2026-08-19

This note answers how Buffalo Projects should let organizations explain what
people can come to them for, make that information useful to the Map and its
agent, and grow the resulting relationship into real partnerships. It combines
primary-source standards and software research with an inspection of the
current repository. It is a recommendation, not accepted product truth or a
deployed feature.

## The call

Build the organization truth and discovery system inside Buffalo Projects.
Operate the first campaign with lightweight external software.

The public invitation should be:

> **What should Buffalo come to you for?**
>
> Tell Buffalo Projects what your organization can help people do. We use it
> to connect local questions with the right organizations, services, places,
> and next steps.

The first organization experience is not a dashboard or an open account
system. It is a reviewed, source-backed update:

```text
Buffalo Projects shows what it currently understands
                         |
                         v
An authorized person corrects it and adds one useful service
                         |
                         v
Buffalo Projects reviews the authority, source, action, and freshness
                         |
                         v
The approved service becomes searchable through the Map
                         |
                         v
A person reaches the organization-owned next action
```

### The free boundary

Buffalo Projects is free public-benefit infrastructure. Free is a mission
constraint, not a temporary plan.

- People never pay to ask the Map, find an organization, use a public utility,
  register interest, or participate in the Incubator.
- Organizations never pay to be represented accurately, maintain their public
  information, add a current Service, receive ordinary aggregate feedback, or
  contribute useful capacity.
- Payment never changes rank, inclusion, verification, agent wording, access
  to a person, access to a Project, or access to private demand information.
- No free/pro/enterprise organization tiers belong in this product.
- Buffalo Projects may pay for internal operating software. That does not
  create a paid public product.
- Grants, donations, public funding, and transparent underwriting may fund the
  free infrastructure. Organizations may also contribute places, tools,
  information, time, funding, judgment, or introductions. A contribution does
  not purchase control, exclusivity, endorsement, or privileged discovery.

The partner proposition is not “pay to reach Buffalo.” It is “help keep a
useful door open, and let people choose whether to walk through it.”

Use:

- **Firestore and the existing Next.js application** as the canonical product
  system;
- **Airtable** as an internal campaign and relationship register for the first
  15-25 organizations;
- **a narrow Buffalo Projects route with an expiring signed link** for the
  preferred accountless review flow, with Tally as the cheapest no-code
  fallback and Fillout as the stronger multi-step fallback;
- **the existing Resend/SMTP path** for individualized, human-approved email;
- **Open Referral HSDS** as an external interchange target, not the internal
  database schema;
- **Schema.org Organization and Service JSON-LD** on visible public pages;
- **the existing source-bounded structured-intent and deterministic search**
  until a judged evaluation proves a semantic recall problem;
- **Firestore vector search** as the first semantic extension if that problem
  appears; and
- **Typesense** as the strongest later external search escape hatch if scale,
  latency, typo tolerance, facets, or partner-fed catalogs actually require it.

Do not begin with a general organization portal, Airtable Portals, HubSpot,
Salesforce, a generic directory SaaS, OpenAI File Search, Algolia, or a new
vector database.

## What this product actually is

The product is not an organization profile directory. It is a maintained map
of useful local doors.

```text
PERSON
"I am trying to make something happen"
                    |
                    v
MAP / PUBLIC INTAKE
understands the situation and searches current public information
                    |
       +------------+-------------+
       |                          |
       v                          v
Something already fits      No current service fits
       |                          |
       v                          v
Organization-owned action   A visible gap in local capacity
       |                          |
       v                          v
Person decides              Future organization contribution,
whether to continue         public utility, or Incubator support
```

An organization begins by maintaining current public services. Over time, the
relationship can deepen:

1. **Be understood.** Correct identity, sources, places, and current services.
2. **Be found.** Appear when a person's situation genuinely matches something
   the organization currently provides.
3. **Understand gaps.** Receive only privacy-safe aggregate themes about needs
   the current public system cannot answer.
4. **Contribute capacity.** Offer a place, tool, information, judgment,
   funding, or introduction for a bounded need.
5. **Partner in delivery.** Support an Incubator Session, a public utility, or
   reliable follow-through after the earlier relationship has produced real
   value.

The strategic asset is not a list of partner logos. It is a current,
source-backed understanding of:

```text
what people are trying to make happen
                     x
what local organizations can actually provide now
```

Buffalo Projects remains the public interpreter and reviewer. Organizations
control their information and next actions, but do not buy ranking, see private
queries, acquire people or Projects, or control the answer.

The organization product and every partnership layer described here remain
free. Sustainability must come from support for the shared infrastructure, not
from charging either side of the relationship for participation.

## Where TechBuffalo and other organizations fit

Organizations should not appear as one flat partner class. They occupy
different positions in the path from a person's question to a useful action,
and one organization may occupy several positions at once.

| Capacity | Representative Buffalo/WNY organizations | What the Map must preserve |
| --- | --- | --- |
| Tech workforce and ecosystem coordination | TechBuffalo; Workforce Buffalo; Invest Buffalo Niagara / Be in Buffalo | Whether the organization owns a program or job, routes to another provider, or coordinates a network |
| Small-business support | Buffalo State SBDC; WEDI; UB Center for Entrepreneurial Leadership; The Foundry | Business stage, eligibility, cost, access method, and whether the offer is advice, training, space, or capital |
| Startup mentorship, incubation, and capital | Launch NY; 43North; UB CoLab; WEDI | Open versus selective access, student or company eligibility, and any fee, investment, equity, or relocation terms |
| Learning and technical skills | TechBuffalo; Workforce Buffalo; Buffalo & Erie County Public Library; UB CoLab; The Foundry | Actual training provider, level, schedule, certification, and whether the page is only a referral |
| Place, making, and tools | The Foundry; The Tool Library; B&ECPL Launch Pad | Booking, membership or donation, safety, equipment, age limits, and live availability |
| Public information and referral | B&ECPL; 211 WNY; Empire State Development | Direct service versus navigation, jurisdiction, confidentiality, source ownership, and freshness |
| Funding and institutional capacity | Empire State Development; Community Foundation for Greater Buffalo; Ralph C. Wilson, Jr. Foundation | Grant versus investment versus incentive, eligibility, cycle, geography, and application owner |

TechBuffalo's clearest position is **tech talent and ecosystem coordination**.
It owns branded programs such as PowerUpTech and Women in Tech WNY, publishes
workforce context, and connects employers, educators, workforce partners, and
people entering tech. It also routes people to jobs, courses, events, and
programs owned by other organizations. Buffalo Projects should therefore show
TechBuffalo as a coordinator with several owned Services and several explicit
referrals. It must not silently turn every linked job, course, or event into a
TechBuffalo offer.

The same rule applies throughout the map:

- **owns** means the organization operates the Service;
- **routes** means it points to a separately owned Service or action; and
- **coordinates** means it convenes or curates a network without owning every
  item in it.

These are researched possible positions, not partnerships or expressions of
interest. The first campaign should ask each organization to review the facts
and ownership relationships before Buffalo Projects calls it a participant.

## Why this should be native to Buffalo Projects

The public organization record, its sources, its publication state, and how it
affects search are core product truth. A CRM or form product cannot safely own
that truth because Buffalo Projects still needs to implement:

- stable organization identity and alias handling;
- editor authority and revocation;
- private drafts and public projections;
- claim-level sources, dates, and withdrawal;
- editorial review and conflict resolution;
- privacy-safe serialization;
- search indexing and ranking;
- organization-owned continuation actions; and
- a visible account of why the agent returned a result.

The scarce resource in a 15-25 organization pilot is judgment, not database
scale. Buying campaign coordination is sensible. Outsourcing the product's
truth boundary is not.

## Software decision

| Need | Use now | Why | Revisit when |
| --- | --- | --- | --- |
| Canonical organization and service records | Firestore behind server APIs | Already owns identity, authorization, source-backed public behavior, and private/public boundaries | Do not replace for this product stage |
| Campaign operations | Airtable, internal only | Flexible organization/contact/source/submission relationships; forms, API, webhooks, and export are sufficient | Move relationship work to Attio if recurring email/calendar context and multiple relationship owners become the main burden |
| Organization review | Native signed Buffalo Projects route | Lowest conceptual friction and keeps the exact public draft, source, and review state together | Add Firebase-authenticated editors only after repeat use and permissions demand |
| No-code review fallback | Tally; Fillout for richer prefill and branching | Cheap, signed webhooks, exportable intake | Remove when the native route is reliable |
| Email | Existing Resend/SMTP path with human send approval | Already integrated; delivery events and domain authentication are available | Add a marketing CRM only after explicit consent and repeat campaign operations exist |
| External data standard | Open Referral HSDS | Closest public standard for Organization, Service, Location, service-at-location, schedules, eligibility, access, and provenance | Publish a pinned-version HSDS profile/export when a real partner will consume it |
| Public machine readability | Visible organization/service page plus Schema.org JSON-LD | Helps external systems interpret identity and services while keeping visible content authoritative | Add read API or feeds after a consumer exists |
| Search | Current structured intent plus deterministic candidate ranking | Source-bounded, inspectable, cheap, and already has a local fallback | Add a semantic lane only after a golden-set evaluation |
| Semantic retrieval | Firestore vectors over published search projections | Keeps the derived vector beside the canonical public record and avoids another service | Add only after measured recall gain without source/freshness regression |
| External search engine | None | A few thousand records do not justify a sync and privacy boundary | Typesense first if a migration trigger is crossed; Algolia if managed analytics clearly justify spend |
| Organization feedback | First-party, thresholded action events | Can be keyed to organization/service/action without exposing raw questions, and remains free | Add demand themes only after a reviewed privacy model and enough volume |

### Why Airtable, not a CRM portal

Airtable is the strongest first operational register because the campaign needs
linked organizations, people, sources, submissions, reviews, and follow-ups.
Its API, webhooks, CSV export, and internal permissions are adequate. Airtable
Portals starts at a cost and product commitment that is disproportionate to a
15-25 organization test. Keep it staff-only.

[Airtable documents](https://airtable.com/pricing) a Team plan at $20 per
editor per month billed annually as of this review, along with a
[Web API](https://support.airtable.com/articles/6292134965-getting-started-with-airtable-s-web-api),
[webhooks](https://support.airtable.com/articles/7385030819-airtable-webhooks-api-overview),
and CSV/API portability. Pricing and plan limits must be rechecked before
purchase.

Attio is the better later internal CRM if the work becomes ongoing relationship
management. It has a company/person model, activity timelines, email/calendar
sync, APIs, signed webhooks, and exports. It is weaker as a public editorial
projection, and its full-workspace visibility on the free plan makes it a bad
organization portal. HubSpot is credible for consented outbound operations but
its lead/deal/campaign model can pull Buffalo Projects toward sales machinery.
Salesforce is disproportionate at this stage.

### Why a signed review link before an account

The first action is one bounded review, not durable organization membership.
An expiring, single-use link can show the organization its current public
representation and accept a private proposal. Control of that inbox is one
piece of authority evidence, not a universal verification badge.

Add Firebase Auth and persistent organization membership when at least one of
these becomes true:

- five organizations complete a second review;
- three organizations independently ask for ongoing self-service;
- multiple contacts need different permissions;
- manual coordination repeatedly exceeds roughly two hours a week or 10-15
  minutes per organization; or
- a published correction or service repeatedly produces useful source-owned
  actions and continued maintenance becomes the bottleneck.

## Standards to borrow without inheriting a giant system

Open Referral's [Human Services Data Specification](https://docs.openreferral.org/en/latest/hsds/overview.html)
is the closest established model. It separates four core records:

```text
Organization
Service
Location
Service at Location
```

It also models service areas, schedules, eligibility, costs, languages,
contacts, access, identifiers, and metadata. Crucially, HSDS describes itself
as an exchange format that complements rather than replaces an internal
database. Buffalo Projects should borrow the relationships and later publish a
compatible profile, not recreate every HSDS table in Firestore now.

The 211 model adds useful operating lessons: local data owners maintain their
records, public search and authorized export are distinct, editors have roles,
and freshness is continuing work rather than a permanent verified state. The
Google Business Profile model usefully separates adding a location, claiming
authority, verification, owner/manager roles, editing, and performance. Google
Business Profile itself is not the right identity layer because many Buffalo
organizations are virtual, community-based, or not eligible storefronts.

Schema.org provides the right public web vocabulary. Use
[`Organization`](https://schema.org/Organization),
[`Service`](https://schema.org/Service), area served, access channels, and
visible next actions. Do not use `knowsAbout` as proof that an organization
offers help. Google also says organization structured data can help it
disambiguate organizations, but structured data is not a guarantee of search
appearance or a trust protocol. The marked-up facts must also remain visible
and current on the page. See [Google's Organization structured-data guidance](https://developers.google.com/search/docs/appearance/structured-data/organization)
and [general quality rules](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

## Recommended internal model

Use ordinary product language. The interface asks what people can come to the
organization for. Internally, model that repeatable public thing as a Service.
A later, bounded piece of help given to a particular Project is a Contribution,
not a Service.

| Record | Responsibility |
| --- | --- |
| `Organization` | Opaque stable ID, public name, aliases, website/domain, identifiers, parent if needed, public status |
| `Service` | What people can come for, who it is for, area, availability, access channel, source-owned next action, review dates |
| `Place` | Exact, approximate, regional, rotating, or virtual access without inventing a physical address |
| `Source` | URL, publisher/owner, source type, observed date, publication date, rights/attribution, which fields it supports |
| `Referral` | Referring organization, actual provider or host, direct action, relationship text, and freshness; never silently converts a link into an owned Service |
| `OrganizationMember` | Person, role, authority method, granted/revoked dates; never public by default |
| `Submission` / `Revision` | Proposed change, previous and new values, actor, time, sources, review outcome, publication state |
| `OrganizationSearchDocument` | Public derived text and filters for one published Service, with organization/source IDs, revision, and optional vector metadata |

The public search document must never contain Firebase UIDs, private drafts,
raw contact details, internal relationship notes, API keys, rejected proposals,
or individual search history.

### Identity

Start from organizations already observed through Jobs, Events, Places, and
official public sources, but assign opaque stable IDs. Preserve every source
identity and reviewed alias. Do not make the normalized display name the final
identity.

Authority verification grants editing access. It does not certify the
organization's quality, legal status, capacity, or outcomes. Accept several
authority methods:

- official-domain email;
- a signed invitation sent to a known official contact;
- confirmation through an official website or phone channel; and
- manual review for community groups without a suitable domain.

Keep at least owner and editor roles. Owners can manage editor access. Editors
can propose updates. Neither directly mutates the public projection.

### Publication and freshness

Use separate states instead of a universal verified badge:

```text
discovered -> authority claimed -> submitted -> reviewed -> published
                                                    |
                                                    +-> declined / needs source

published -> needs confirmation -> refreshed / paused / withdrawn / closed
```

Each public Service minimally needs:

- a plain statement of what people can come for;
- intended audience or situation;
- area served and access mode;
- current availability;
- one organization-owned next action;
- source kind and URL or explicit organization attribution;
- submitted, reviewed, assured, and next-review dates;
- optional expiration; and
- published status and revision.

Publishing should be atomic or resumable. The current opportunity-proposal
pattern in the repository can leave a proposal confirmed before its served
projection is successfully updated. The organization workflow should use a
Firestore transaction where possible or an explicit
`pending -> publishing -> published` state with retry, prior version, reviewer,
and audit record.

## Search and agent architecture

Keep query interpretation and truth retrieval separate.

```text
ordinary question
       |
       v
typed intent
situation, requested help, area, mode, audience, time
       |
       v
hard gates
published, public, current, geography, explicit constraints
       |
       v
deterministic lexical retrieval and ranking
       |
       +---- optional later semantic retrieval over the same public records
       |
       v
rank fusion plus source, freshness, and exact-fit checks
       |
       v
structured results with organization, service, reason, source, date, action
       |
       v
optional wording generated only from those retrieved records
```

OpenAI [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
is useful for turning the question into a narrow typed intent. It should not
create organizations, availability, prices, credentials, or facts. The local
parser remains the fallback.

For the first corpus, precompute one compact search document per Service. Rank
names, exact service terms, situation language, areas, access mode, audience,
source quality, and freshness deterministically. A model may explain a match
only after retrieval.

Build a versioned golden set of 100-200 judged questions before adding vector
search. Include exact names, ordinary situation language, synonyms, geography,
audience, accessibility, no-result cases, stale services, duplicate identities,
source conflicts, and prompt-injection text from submissions. Track Recall@3,
MRR or NDCG, no-result precision, citation coverage, stale-result rate, source
link validity, latency, and cost.

Add a Firestore vector lane only if it materially improves judged situation-
language recall without degrading source coverage, freshness, latency, or
no-result honesty. Firestore supports K-nearest-neighbor vector queries but
does not generate embeddings. See [Firestore vector search](https://firebase.google.com/docs/firestore/vector-search).
Generate embeddings only for published search documents, store the model,
dimensions, input hash, and projection revision, and keep lexical fallback.

Do not use OpenAI File Search as the public catalog. It is a hosted file corpus,
not the ownership, revision, action, source, and freshness model this product
needs.

## Current repository findings

The repository already contains useful pieces:

- [`apps/web/src/organizations/jobOrganizations.ts`](../../apps/web/src/organizations/jobOrganizations.ts)
  builds a durable-looking catalog from changing job openings;
- [`apps/web/src/data/job-organizations-snapshot.json`](../../apps/web/src/data/job-organizations-snapshot.json)
  currently contains 106 job-derived organizations;
- [`apps/web/src/map/publicMap.ts`](../../apps/web/src/map/publicMap.ts) collapses
  openings under one organization-shaped result;
- [`apps/web/src/map/publicSearchAi.ts`](../../apps/web/src/map/publicSearchAi.ts)
  interprets intent into a strict structure;
- [`apps/web/src/map/publicSearchImplementation.ts`](../../apps/web/src/map/publicSearchImplementation.ts)
  owns deterministic ranking;
- [`apps/web/app/api/map/search/handler.ts`](../../apps/web/app/api/map/search/handler.ts)
  validates, bounds, rate-limits, and returns `private, no-store`; and
- the Jobs model already carries stronger source tiers, checked dates, and
  evidence boundaries than the Events model.

The current implementation cannot simply add a description field:

- organization IDs are derived from normalized names, so a meaningful rename
  can change identity;
- `PublicMapItemKind` only supports `job`, `event`, and `venue`;
- organization is currently presentation inside a job-shaped item;
- the `make` search path excludes job-kind items, so it can hide an
  organization from the exact "who can help me do this?" question;
- Map data and search currently compose synchronously from checked-in data,
  while organization submissions would be in Firestore; one shared cached
  public-index loader must serve both rendering and search; and
- the Map flattens provenance into one source per item, while organization
  Services need their own claim-level sources.

The repository also has organization-shaped legacy that must not be reused
without an explicit migration:

- an accelerator-era `Organization` interface and `/organizations` rules;
- unused partner-employer and partner-university token claims;
- chapters, sponsors, partner agreements, employer matching, and operator
  interactions; and
- a separate `orgs` collection for API-key-authenticated discovery MCP clients
  with plans and quotas.

That `orgs` collection means API customer, not a local organization people can
find. The new public registry must not import its commercial and operator
assumptions. Inspect any live `/organizations` documents before assigning that
collection new meaning.

### Immediate privacy issue

The current Map writes raw questions into the `q` URL parameter. Public page
analytics may therefore receive a URL containing a person's full question, and
PostHog autocapture/session recording is enabled without the search input being
explicitly masked. The search API itself does not persist queries.

Before promising organizations any demand insight:

1. audit or remove raw `q` exposure to third-party analytics;
2. mark the input and any rendered question as sensitive;
3. create first-party events keyed only to public organization ID, Service ID,
   action, coarse date, and safe outcome;
4. never put raw questions or query hashes in partner-visible analytics; and
5. release demand themes only after a reviewed minimum-group, retention,
   contribution-limit, and repeated-query policy exists.

The existing [privacy-preserving demand research](./privacy-preserving-demand-intelligence-capabilities-2026-08-18.md)
already recommends coarse fixed-vocabulary buckets, short retention, local or
structured interpretation, and a later differentially private publication
boundary. Use that work before exposing aggregate patterns.

## The founding-organization campaign

Invite a reviewed group of 15-25 organizations already represented through
Jobs, Events, Places, or official public sources. Include a mix of workforce,
small-business support, education, public service, community organizations,
places, and potential Incubator support.

A representative first set is TechBuffalo, Workforce Buffalo, Buffalo State
SBDC, WEDI, Buffalo & Erie County Public Library, 211 WNY, The Foundry, The
Tool Library, UB CoLab, Launch NY, and one or two institutional or funder
records. Add 43North and UB CEL only with their selective or fee-based terms
clearly visible. The purpose is to learn which facts organizations correct and
which contributions become real, not to collect logos.

Each invitation should contain:

```text
Here is how Buffalo Projects currently understands your organization.

Known from:
- official source
- current jobs or events
- observed place or coverage

People may currently find you when they ask:
- representative synthetic question
- representative synthetic question

Is this accurate?

[Review and add what people can come to you for]
```

The review flow should:

1. show the exact current public information and sources;
2. permit correction, addition, removal, or withdrawal;
3. ask for one or two current Services, not a broad company biography;
4. collect audience, area, availability, source, and next action;
5. show an AI-assisted structured draft for organization review;
6. preview synthetic questions where the Service could appear;
7. submit privately to Buffalo Projects review;
8. publish only accepted fields with attribution and dates; and
9. return a public preview and ask for confirmation.

Synthetic preview questions must be generated from the proposed Service, not
taken from private user searches.

### Campaign operating base

Use these internal Airtable tables or equivalent views:

| Table | Purpose | Public? |
| --- | --- | --- |
| Organizations | Stable ID, canonical site, current public representation, relationship stage | Selected fields only through Buffalo Projects |
| People | Contact, role, authority evidence, consent, preferences | No |
| Sources | URL, source owner/type, checked date, rights, current/expired | Selected source metadata |
| Services | Proposed public help, audience, area, action, dates, review state | Published projection only |
| Submissions | Raw review payload, token, reviewer, decision, reason | No |
| Interactions | Human-approved messages, replies, follow-up, meetings | No |
| Contributions | Later offers of place, tools, funding, expertise, or introductions | No until separately reviewed and accepted |

Suggested campaign states are `identified`, `invited`, `reviewing`, `proposed`,
`needs source`, `approved`, `published`, `withdrawn`, and `stale`.

## Proof, gates, and failure conditions

Do not optimize for organization signup count. The first useful proof is:

- an authorized organization corrects or adds a current Service;
- Buffalo Projects reviews and publishes it;
- a representative question retrieves it with the right source and next
  action;
- a person recognizes it as useful and continues to the organization-owned
  action; and
- the organization considers the representation accurate enough to maintain.

Measure during the pilot:

- invitation-to-review and review-to-publication rates;
- time required from the organization and reviewer;
- percentage of submissions with a usable source, current availability, and a
  real next action;
- correction, conflict, rejection, and withdrawal rates;
- search Recall@3 and citation/freshness coverage on the golden set;
- source continuation clicks or other safe actions by organization and Service;
- whether the organization completes a second confirmation; and
- which repeated work Jacob or another reviewer must reconstruct manually.

Pause or reduce the product if:

- organizations mostly submit positioning copy rather than actionable current
  Services;
- source refreshes remain more accurate and cheaper than organization editing;
- review burden grows without producing useful public actions;
- organizations expect paid rank, individual leads, or endorsement;
- stale information cannot be kept out of confident answers;
- the Map does not generate enough useful questions to justify maintenance; or
- public organization participation distracts from running the first useful
  Open Cohort room.

## Long-term sequence

### 1. Founding organizations

Run the reviewed campaign manually. Learn the data, authority, language, and
maintenance burdens before building a portal.

### 2. Maintained public services

Add the native editor, review queue, public organization pages, structured
data, and source-bounded Map retrieval. Keep organization accounts optional
until repeated editing earns them.

### 3. Privacy-safe local gaps

Only after enough real usage, show organizations broad unanswered themes and
source-action patterns. Do not expose raw questions, individuals, or narrow
segments, and do not put this ordinary feedback behind a paid tier. The useful
question is not "who is searching for us?" It is "where are people still
unable to find a useful door?"

### 4. Bounded contributions

Let organizations offer a place, tool, information, judgment, funding, or
introduction for a defined period and scope. Keep this separate from an
evergreen public Service and require human acceptance before it touches a
person or Project.

### 5. Incubator partnerships

Use organizations to support a real Session or follow-through only after the
public relationship has proved accurate and reliable. Record what was promised,
what was completed, and what changed without turning participation into a
ranking or ownership claim. Partner support may underwrite the room or
contribute capacity, but participation remains free and the partner receives no
privileged access to people or Projects.

### 6. Interoperability

When a real partner needs to exchange data, publish a pinned HSDS-compatible
profile, read-only endpoint, or export. Keep Firestore canonical and validate
the export against the selected HSDS JSON Schema. The public pages and JSON-LD
remain useful even when no partner consumes the full feed.

## Supporting research

- [Primary-source standards research](./organization-platform-standards-primary-2026-08-19.md)
- [Campaign software comparison](./organization-campaign-software-primary-2026-08-19.md)
- [AI search architecture comparison](./organization-ai-search-architecture-primary-2026-08-19.md)
- [Buffalo/WNY organization capacity map](./buffalo-organization-capacity-map-primary-2026-08-19.md)
- [Privacy-preserving demand capabilities](./privacy-preserving-demand-intelligence-capabilities-2026-08-18.md)
- [TechBuffalo organization and ecosystem research](./techbuffalo-ecosystem-2026-08-18.md)

## Evidence boundary

This recommendation is based on the repository and primary-source product,
standards, and vendor documentation checked on 2026-08-19. It does not prove
that organizations will participate, maintain their records, value aggregate
insight, contribute capacity, or improve a person's outcome. Vendor prices,
plan limits, preview status, API access, and HSDS versions can change and must
be rechecked before procurement or implementation. The next evidence is a
small reviewed campaign and one public Service that produces a useful,
source-owned action.
