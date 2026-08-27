# Public Map organization lens: deeper research and divergent directions

**Checked:** 2026-08-26  
**Status:** Research and divergence only. No direction is selected, accepted, implemented, announced, or deployed by this note.  
**Scope:** The accountless Buffalo Projects public Map and its possible treatment of Organizations. This note is deliberately separate from startups, the Incubator, Open Cohort, Sessions, builders, authenticated workspaces, and private Projects.

## Why this note exists

Earlier Buffalo Projects research explored organization profiles, claim flows, stewardship, embeds, staff workflows, and an organization front door. The subsequent Jobs and Events work established a smaller shared public-data boundary: stable Organization, Place, and Source identities underneath independent verticals with different source semantics and official actions.

Research across Buffalo organizations, other nonprofits, public agencies, resource directories, map products, service standards, and public registries exposed a consequential distinction:

> An Organization can be a durable public identity without becoming another Map layer, directory product, tenant, account, partnership, or complete description of everything the organization does.

This note preserves the evidence, contradictions, and materially different directions so later work can recover them without treating exploration as adopted product truth.

## Current Buffalo Projects boundary

The current repository already separates the relevant concepts:

```text
source owners
    │
    ├──> Jobs pipeline ─────┐
    └──> Events pipeline ───┤
                            │
          shared public identity
          Organization · Place · Source
                            │
                            ▼
                  published vertical records
                            │
                 ┌──────────┼──────────┐
                 ▼          ▼          ▼
                Map       search    API / feeds
```

Observed local facts:

- `apps/web/src/publicData` owns only stable Organization, Place, and Source identities, reviewed aliases, and the bounded source-run contract.
- Jobs and Events keep separate acquisition, record meaning, lifecycle, deduplication, validation, and publication rules.
- The Map consumes published records. It does not become the source owner.
- The current Map layers are Jobs, Events, and Places. There is no Organization item kind or Organization layer.
- The Jobs organization catalog keeps a stable employer identity after its active opening count becomes zero.
- A Map organization can have several evidenced job geographies without inventing one headquarters pin.
- Public actions remain accountless and continue to the source that owns the application, registration, or other consequential decision.
- Incubator Sessions and Projects sit outside this public-source layer and have different consent, identity, privacy, and authority requirements.

Relevant local owners:

- [`apps/web/src/publicData/README.md`](../../apps/web/src/publicData/README.md)
- [`apps/web/src/organizations/jobOrganizations.ts`](../../apps/web/src/organizations/jobOrganizations.ts)
- [`apps/web/src/map/types.ts`](../../apps/web/src/map/types.ts)
- [`docs/adr/0002-product-architecture.md`](../adr/0002-product-architecture.md)
- [`STATE.md`](../../STATE.md)
- [`context/PRODUCT.md`](../../context/PRODUCT.md)
- [`context/TASTE.md`](../../context/TASTE.md)

## The central conceptual separation

For the public Map, the concepts answer different questions:

| Concept | Ordinary question | Authority |
| --- | --- | --- |
| Job | What work can I apply for? | Employer or official hiring source |
| Event | What can I attend or register for? | Host and official registration source |
| Place | Where can I truthfully go? | Place operator and location source |
| Organization | Who is responsible, and what public records belong together? | Organization identity plus field-specific sources |
| Source | How does Buffalo Projects know this? | The named publisher or official record owner |
| Official action | Where does the consequential step happen? | Employer, host, provider, agency, funder, or other owner |

Separate systems answer different questions:

| System | Result |
| --- | --- |
| Public Map | Find, understand, verify, save locally, and continue to a source-owned action without an account |
| Incubator / cohort | Consented participation in a time-bounded Buffalo Projects working Session |
| Project | Private, owner-controlled work that can be possessed and continued without becoming an Organization record |

An Organization appearing on the Map does not imply startup status, cohort participation, membership, partnership, sponsorship, endorsement, use of Buffalo Projects, access to people, or access to private Projects.

## What people use an Organization view for

Evidence from map products, human-service directories, government-service guidance, and fraud-prevention guidance supports a secondary but legitimate Organization view.

A person may search for an Organization when they want to:

1. Recover a referral when they remember a provider or employer name but not the exact program.
2. Resolve an acronym, former name, department, program brand, or partial name.
3. Verify that a Job, Event, recruiter, website, phone number, or application is connected to a real source.
4. Prepare to arrive at the correct branch, entrance, location, time, or accessible facility.
5. Find other current public actions from an Organization they already know or trust.
6. Distinguish the employer, host, venue, provider, referrer, funder, publisher, and decision owner.
7. Understand what Buffalo Projects currently knows, how recently it checked, and what remains incomplete.

The FTC advises job seekers to independently search and contact a company through a known legitimate website or phone number before sharing sensitive information. This makes Organization identity useful as a verification path, but it does not make organization-wide reputation proof that a particular listing is current or authorized.

Sources:

- [Google Maps search behavior](https://support.google.com/maps/answer/3092445)
- [GOV.UK: scope a service around what the user needs to do](https://www.gov.uk/service-manual/design/scoping-your-service)
- [GOV.UK: solve a whole problem](https://www.gov.uk/service-manual/service-standard/point-2-solve-a-whole-problem)
- [FTC job-scam guidance](https://consumer.ftc.gov/articles/job-scams)
- [Open Referral HSDS overview](https://docs.openreferral.org/en/3.1/hsds/overview.html)

## Why Organization, Service, and Place cannot collapse

Open Referral's Human Services Data Specification has no single top-level object. Its core objects are `organization`, `service`, `location`, and `service_at_location`. It explicitly supports organization-oriented, service-oriented, and location-oriented views.

That shape reflects real conditions:

- One Organization can operate many Services.
- One Service can be delivered at several Places.
- The same Service can have different schedules, contacts, accessibility, or availability at each Place.
- A Place can host Services or Events operated by several Organizations.
- An Organization can be virtual, mobile, regional, or multi-site.
- A mailing address can differ from a public service location.
- Eligibility, cost, required documents, capacity, language, and official intake belong to the specific Service or action, not automatically to the Organization.

The standard includes assured dates, status, schedules, service areas, costs, required documents, capacities, and provenance metadata. It is an exchange format, not a verification workflow or an operational case system.

Sources:

- [HSDS overview](https://docs.openreferral.org/en/3.1/hsds/overview.html)
- [HSDS schema reference](https://docs.openreferral.org/en/latest/hsds/schema_reference.html)
- [HSDS API reference](https://docs.openreferral.org/en/latest/hsds/api_reference.html)

## Local Buffalo and Western New York evidence

### 211 WNY

211 WNY is the strongest current local example of maintained service records rather than a simple organization link list.

- Public search begins with a keyword and ZIP code and exposes service description, hours, eligibility, intake, fees, accessibility, language, location, and contact information.
- It often separates an umbrella Organization from its Programs and Services.
- Public correction forms are editorial submissions, not direct publication authority.
- Agencies and programs are expected to review or update information at least once every twelve months, while 211 also contacts providers.
- A live navigator remains available because a directory result cannot safely replace context and judgment in every case.

The WEDI records demonstrate why Organization facts cannot be treated as one timeless profile. Its umbrella and program records have different addresses, eligibility, fees, and official-change dates. Some differences reflect separate Programs. Others expose records aging at different rates.

Sources:

- [211 WNY](https://www.211wny.org/)
- [211 WNY browse](https://www.211wny.org/browse/)
- [211 WNY accuracy and update practice](https://www.211wny.org/about/faqs/)
- [211 WNY corrections and new services](https://www.211wny.org/contact/)
- [211 WNY inclusion and exclusion criteria](https://www.211wny.org/resources/inclusion-exclusion-criteria/)

### WNY Be In Business

WNY Be In Business already provides a SourceLink-powered list and Map of entrepreneurship and small-business resources.

- People filter by assistance, business need, business stage, industry, demographics, ZIP, distance, keyword, and Organization.
- Resource partners create and maintain a profile with the initiative.
- The partner instructions ask Organizations to list Services they directly provide rather than things they merely refer to.
- Events have separate records with organizer, venue, schedule, price, and official action.
- Public profiles do not visibly expose a per-record checked date or revision history.

This is evidence against treating another provider directory as the missing Buffalo Projects product. It is also evidence that provider-maintained profiles alone do not eliminate classification, reconciliation, or freshness work.

Sources:

- [WNY Be In Business Resource Navigator](https://wnybeinbusiness.org/resources/)
- [Resource partner responsibilities](https://wnybeinbusiness.org/partners/)
- [Join the network](https://wnybeinbusiness.org/join-the-network/)
- [Community event submission](https://wnybeinbusiness.org/events/community/add)

### VolunteerWNY

VolunteerWNY is an action-specific counterexample to a general Organization directory.

- An agency maintains an Organization profile.
- Volunteer Opportunities remain separate records with schedules, requirements, and a native response action.
- The useful public unit is the Opportunity, while the Organization supplies identity and trust context.

This supports deepening a vertical around its real action instead of turning every Organization into a generic profile.

### Open Data Buffalo and Erie County

Public agencies frequently organize information around a problem, jurisdiction, program, or dataset rather than around an Organization profile.

- The Community Partnership Initiative lookup maps an address to the Community-Based Organization designated for that service area.
- Buffalo 311 maps service requests and routes action to the department responsible for resolution.
- Open Data Buffalo assigns context and update responsibility to dataset owners and data liaisons.
- Erie County topical directories and resource pages often copy Organization and Service facts into a narrower public purpose.

Sources:

- [Community-Based Organization Lookup](https://data.buffalony.gov/stories/s/CBO-Look-Up/8vh4-7acw/)
- [Buffalo 311 Call and Resolution Center](https://data.buffalony.gov/stories/s/311-Call-and-Resolution-Center/k7b6-fw5y/)
- [Open Data Buffalo](https://data.buffalony.gov/)
- [Erie County Harm Reduction Resource Library](https://www3.erie.gov/health/harm-reduction-resource-library)

### Library and civic guides

Buffalo & Erie County Public Library subject guides and other civic directories curate short Organization descriptions, then route people outward or to a human librarian. They are useful editorial paths, not universal identity or freshness systems.

Source:

- [B&ECPL small-business resources](https://www.buffalolib.org/adults/small-business-entrepreneurs)

## What the wider Organization research established

Research covered organizations operating as:

- workforce systems and trainers;
- technology and startup coordinators;
- small-business advisers, lenders, and incubators;
- public libraries and navigators;
- youth and family support providers;
- food, housing, clinical, and refugee-service operators;
- environmental field operators;
- makerspaces and shared-asset libraries;
- funders and fiduciaries;
- fiscal sponsors and shared back offices;
- coalitions, policy organizations, and institutional intermediaries.

The Organization types are not substitutes. Similar websites and forms conceal different real work.

| Operating shape | Representative examples | Scarce work that remains theirs |
| --- | --- | --- |
| Guide or coordinator | TechBuffalo, 211 WNY, United Way | Interpretation, routing, relationships, live context |
| Program operator | Workforce Buffalo, Goodwill, Per Scholas, Say Yes Buffalo | Eligibility, teaching, coaching, safeguarding, follow-through |
| Physical-service or asset operator | FeedMore WNY, Habitat Buffalo, The Foundry, Tool Library, B&ECPL, Waterkeeper | Logistics, inventory, construction, safety, facilities, field work |
| Capital allocator | WEDI, Launch NY, 43North, Community Foundation, Wilson Foundation | Underwriting, diligence, fiduciary judgment, release of scarce money |
| Shared back office | BootSector | Banking, insurance, bookkeeping, sponsor reconciliation, continuity |
| Coalition or policy organization | Partnership for the Public Good | Legitimacy, prioritization, authorship, evidence, public relationships |

### Public work that repeats

Across these Organizations, the repeated public information includes:

- canonical Organization name and useful aliases;
- official domain, contact, and correction route;
- what is being offered;
- which Organization owns or merely routes to it;
- who can use it;
- geography and exact Places;
- schedule, deadline, cohort, capacity, or availability;
- cost, fee, membership, investment, or no-charge terms;
- required documents and participation burden;
- whether the next action is call, visit, register, apply, book, or contact;
- source URL, source owner, checked date, and relevant change;
- whether an outcome number measures demand, activity, completion, placement, or a longer-term result.

### Work that may be reduced

The evidence supports investigating whether these burdens can be reduced:

- republishing the same public facts into websites, calendars, newsletters, social posts, directories, PDFs, and guides;
- resolving the same Organization under slightly different names and IDs;
- retiring expired Jobs, Events, deadlines, cohorts, and application links;
- preserving explicit relationships among employer, host, venue, provider, funder, referrer, and source;
- finding the current official action instead of routing to a generic homepage;
- reconciling conflicting copies without silently destroying their provenance;
- letting a person prepare harmless facts or a document checklist without Buffalo Projects taking custody of sensitive documents.

### Work that must remain with the responsible Organization

The following cannot safely collapse into a public Map or shared Organization profile:

- hiring decisions;
- statutory or program eligibility decisions;
- loan underwriting, guarantees, denials, terms, and servicing;
- grant review, donor restrictions, conflicts, and fiduciary approval;
- clinical care, case management, and crisis judgment;
- youth safeguarding, custody, and family consent;
- equipment, construction, facility, and field safety;
- teaching, coaching, counseling, and relationship-specific introductions;
- private financial documents, medical records, case notes, business plans, or review notes;
- claims that an outcome is causal, comparable, or durable when its definition and evidence differ.

## External product models and countermodels

### Google Maps Business Profiles

Google is strong at anonymous place discovery, directions, calls, visits, websites, reservations, orders, and owner/user corrections. It is weaker for strict source provenance and for Organizations whose important public work is regional, virtual, multi-site, program-specific, or unrelated to visiting a storefront.

Sources:

- [Claiming a Business Profile](https://support.google.com/business/answer/2911778)
- [Profile owners and managers](https://support.google.com/business/answer/3403100)
- [Posts, offers, and events](https://support.google.com/business/answer/7342169)
- [How Google obtains local information](https://support.google.com/business/answer/2721884)

### Apple Maps and Apple Business

Apple's place card is a strong model for a concise answer to “what can I do at this Place now?” Apple lets an authorized Organization manage brand and location information, temporary Showcases, and action links. The model still makes the Place primary and treats time-bound activity as promotional content rather than as independent public verticals.

Sources:

- [Apple Business Connect](https://www.apple.com/business/connect/)
- [Organization verification](https://support.apple.com/guide/business/sign-up-and-verify-your-organization-axm402206497/web)
- [Place-card actions](https://support.apple.com/en-ie/guide/business/abcba5e65376/1/web/1)

### Data Commons

Data Commons provides stable entity identity, typed relationships, provenance, and reconciliation across public datasets. Its public experience explains Places and statistics well but does not lead with current local applications, registrations, intake, capacity, or source-owned action.

Sources:

- [Data Commons](https://www.datacommons.org/about)
- [Data Commons data model](https://docs.datacommons.org/data_model.html)

### OpenStreetMap

OpenStreetMap is a strong open geographic substrate with transparent edits and community correction. It is not a complete Organization authority or a suitable home for fast-changing Jobs, Events, Program availability, eligibility, or official intake.

Sources:

- [OpenStreetMap about](https://www.openstreetmap.org/about)
- [OpenStreetMap Notes](https://wiki.openstreetmap.org/wiki/Notes)

### Findhelp and Unite Us

Both distinguish public resource discovery from identified referral coordination.

- Accountless public search can exist without creating a person record.
- A private referral introduces consent, recipient data, provider participation, status entry, access controls, and retention.
- `sent`, `received`, `accepted`, `closed`, and `got help` are different claims.
- A closed platform status does not independently establish service quality or a durable outcome.

The public Map can remain at source-backed discovery and official action. A private referral or shared client record would be a materially different product with different privacy, governance, economics, and institutional dependencies.

Sources:

- [Findhelp public network](https://company.findhelp.com/products/the-findhelp-network/)
- [Findhelp privacy model](https://company.findhelp.com/privacy-model/)
- [Unite Us public resource directory](https://uniteus.com/products/resource-directory/)
- [Unite Us closed-loop referrals](https://uniteus.com/products/closed-loop-referral-system/)

## Public Organization identity and trust evidence

Different sources can establish only narrow facts.

| Source | What it can establish | What it cannot establish |
| --- | --- | --- |
| IRS TEOS / EO BMF / Form 990 | Legal name, EIN, tax classification, posted filing, dated revocation or contribution-eligibility record | Current local activity, service quality, safety, effectiveness, endorsement |
| New York Charities Registry | State registration and reviewed filings when present | Federal exemption, current service availability, quality |
| CISA `.gov` registry | A registered official government domain and jurisdiction facts | Program availability or quality; absence is not proof an agency is unofficial |
| Candid | Combined IRS, Organization-submitted, web, and other records with source-specific fields | Government authority; Candid says its Seal is not a rating |
| ProPublica Nonprofit Explorer | Convenient journalistic access to IRS-derived filings and histories | Current federal authority or an Organization quality judgment |
| Charity Navigator | A dated third-party evaluation using its methodology | Universal coverage, identity authority, suitability, or Buffalo Projects endorsement |

Hard boundaries:

- Never translate a narrow registry fact into “verified,” “trusted,” “approved,” “safe,” “effective,” or “in good standing.”
- Never rank Organizations by overhead, revenue, assets, filing completeness, Candid Seal, Charity Navigator rating, or public-document volume.
- Never treat missing data as suspicious. Churches, group exemptions, fiscal sponsorship, government entities, 990-N filers, new Organizations, and registry exemptions create legitimate gaps.
- Never map an IRS or state-registry mailing address as a public service Place without an official location source.
- Never use an EIN as proof that a person controls an Organization.
- Never expose Schedule B donor identities or turn public officer data into a people directory without a separate purpose and privacy decision.

Sources:

- [IRS Tax Exempt Organization Search](https://www.irs.gov/charities-non-profits/exempt-organizations-select-check)
- [IRS EO Business Master File](https://www.irs.gov/charities-non-profits/exempt-organizations-business-master-file-extract-eo-bmf)
- [New York Charities Registry](https://charities-search.ag.ny.gov/)
- [CISA `.gov` registry data](https://get.gov/about/data/)
- [Candid data sources](https://candid.org/about/our-data/data-sources/)
- [ProPublica Nonprofit Explorer API](https://projects.propublica.org/nonprofits/api/)
- [Charity Navigator methodology](https://www.charitynavigator.org/content/dam/cn/cn/landing-pages/Rating%20Methodology%20Guide%20%28Updated%20March%202026%29.pdf)

## The main contradiction

### Argument for an Organization surface

- Known-name search and alias recovery are real user needs.
- Organization identity can help verify whether a Job, Event, or source is legitimate.
- A stable identity can gather current Jobs, Events, and evidenced Places without duplicating them.
- The Organization can explain role distinctions: employer, host, venue, provider, referrer, or source publisher.
- Current activity across verticals can be more useful than a static mission profile.
- Source history and correction can strengthen trust in the Map.

### Argument against an Organization surface

- People generally need an action before they need an institution.
- Organization-first navigation makes people learn Buffalo's institutional structure.
- A broad Organization page built only from Jobs and Events would privilege employers and event hosts while misrepresenting direct-service Organizations.
- Many Organizations have no single truthful coordinate.
- A polished profile can transfer reputation too broadly to a stale Job, expired Program, inaccessible branch, or unrelated referral.
- Existing local and national Organization directories already cover general descriptions.
- A new surface creates another permanent concept and maintenance obligation.

The contradiction should not be resolved by adding more fields to one generic profile.

## Divergent Map directions

These branches remain deliberately unselected.

### 1. Organization as a Map lens

**Public action:** Search an Organization name or select it from a Job or Event. The existing Map narrows to current Jobs, Events, and evidenced Places belonging to that stable identity.

**What it adds:** Known-name retrieval, alias resolution, cross-vertical continuity, and source verification without another pin layer.

**Boundary:** The view says “What Buffalo Projects currently knows,” not “Everything this Organization does.”

**Risk:** A user may still mistake partial Buffalo Projects coverage for a complete Organization description.

### 2. Current activity page

**Public action:** Open a stable URL such as `/organizations/{id}` and see current applications, registrations, visits, and official sources grouped around the Organization.

**What it adds:** A durable, indexable public page whose value comes from live activity rather than mission copy.

**Boundary:** Jobs and Events remain their own records and official actions. The page does not become their owner.

**Risk:** It can decay into a static profile, SEO directory, or public relations page.

### 3. Explicit responsibility view

**Public action:** Inspect a record and see plain-language roles such as `Hiring organization`, `Event host`, `Venue`, `Service provider`, `Referring organization`, `Funder`, and `Official application`.

**What it adds:** Prevents a linked page, coordinator, venue, or funder from being mistaken for the decision owner.

**Boundary:** The interface expresses only relationships that have public evidence.

**Risk:** A visible network graph or relationship taxonomy could leak internal complexity and become harder to understand than the original record.

### 4. Organization footprint

**Public action:** Select an Organization and see exact offices, branches, service Places, event Places, job geographies, virtual access, and regional service area as different geographic claims.

**What it adds:** A truthful picture of multi-site, mobile, virtual, or regional activity.

**Boundary:** Physical Place, area served, mailing address, and inferred geography remain visibly different.

**Risk:** Sparse sources may produce an incomplete footprint, while broad areas can overwhelm a precise Map.

### 5. What changed

**Public action:** Save an Organization locally and later see new Jobs, newly announced Events, moved Places, closed sources, or corrected facts.

**What it adds:** Turns stable Organization identity into useful continuity without requiring an account.

**Boundary:** “Removed from source,” “expired,” “closed,” “unavailable,” and “could not be checked” remain different states.

**Risk:** Reliable change history requires stronger source cadence and tombstone semantics than a current snapshot alone.

### 6. Source receipt

**Public action:** Open “How we know” to see official URLs, source owner, checked dates, aliases, conflicting copies, and the correction route.

**What it adds:** Trust and auditability when a Job, Event, Place, or identity appears questionable.

**Boundary:** Evidence attaches to a claim or record. There is no universal Organization verification badge.

**Risk:** Exposing raw provenance by default can make the public experience feel technical and defensive.

### 7. Ask about this Organization

**Public action:** Ask an ordinary question such as “Does WEDI help businesses in Niagara County?” or “Does this Library branch have an event tonight?”

**What it adds:** A short source-backed answer and the direct official action without requiring a person to understand the underlying directory structure.

**Boundary:** Interpretation can connect published facts but cannot invent eligibility, capacity, or Organization approval.

**Risk:** Natural language can sound more complete or certain than the sources deserve.

### 8. Who handles this here?

**Public action:** Enter a need and location, then see the specific Service, responsible Organization, service area, and official intake.

**What it adds:** A responsibility map similar to the Buffalo CBO lookup or human-service navigation.

**Boundary:** This likely requires a distinct Services vertical with its own source semantics, availability, eligibility, privacy, lifecycle, and evidence. It is not earned merely by adding Organization fields.

**Risk:** It can duplicate 211, imply live capacity, or expand Buffalo Projects into referral coordination without permission or evidence.

### 9. Public-records drawer

**Public action:** Open a secondary disclosure linking to exact IRS, New York, `.gov`, Candid, ProPublica, or Charity Navigator records where applicable.

**What it adds:** Narrow legal and public-record context for people doing diligence.

**Boundary:** Every row names the source type and checked date. No score or broad trust claim is generated.

**Risk:** Annual filings and legal status can distract from the current public action and unfairly advantage Organizations with extensive reporting capacity.

### 10. Organization as invisible infrastructure

**Public action:** Continue using Jobs, Events, Places, search, and official actions. Organization identity only deduplicates, groups, and attributes records underneath the interface.

**What it adds:** Nothing new to learn and no permanent Organization destination.

**Boundary:** Known-name queries can still resolve to relevant public records without a dedicated Organization surface.

**Risk:** Buffalo Projects misses an opportunity for verification, cross-vertical continuity, source correction, and understandable responsibility.

### 11. Dedicated Organizations pin layer

**Public action:** Turn on an Organizations filter and browse Organization pins.

**What it adds:** A familiar directory-like browse mode.

**Boundary required:** It would need truthful handling for multi-site, virtual, mobile, regional, and no-public-location Organizations.

**Evidence against it:** It makes the institution primary, can amplify familiar brands, encourages invented headquarters pins, and does not answer what the person can do. Current research weighs against this branch, but it remains recorded rather than silently erased.

## A possible Organization inspector, not a decision

If an Organization lens earns a public interface, the smallest coherent inspector could contain:

1. Public Organization name and useful aliases.
2. A plain statement of what the current Buffalo Projects records establish.
3. Current Jobs actually owned by the employer.
4. Upcoming Events actually hosted or co-hosted by the Organization.
5. Evidenced Places with exact, approximate, virtual, and regional geography distinguished.
6. Explicit roles such as employer, host, venue, provider, referrer, or source publisher.
7. One official action for the selected record.
8. Checked date and correction path.
9. A visible limit: Buffalo Projects may not list everything this Organization offers.

This should not contain a partner badge, startup label, cohort state, builder profile, private Project, Organization dashboard, generic intake form, follower count, sponsor rank, impact score, or Buffalo Projects endorsement.

## Organization stewardship branches preserved from earlier research

Earlier research proposed a public Organization front door where a representative could find a pre-existing record, preview it, establish authority only when control mattered, connect authoritative sources, correct public facts, and reuse a public view elsewhere.

That branch remains possible but unearned. It is distinct from the Organization lens:

| Organization lens | Organization stewardship product |
| --- | --- |
| Serves the public person finding or verifying an action | Serves a representative maintaining public facts |
| Can exist entirely from source-backed records | Requires authority verification, permissions, conflicts, and withdrawal |
| No Organization account required | Scoped identity appears only when publication authority matters |
| Deepens the existing Map | Creates an Organization-side workflow and operational obligation |

The current evidence supports accountless public correction suggestions and source health more strongly than a general claim, dashboard, embed, or staff product.

Related dated research:

- [`organization-public-front-door-and-launch-primary-2026-08-25.md`](organization-public-front-door-and-launch-primary-2026-08-25.md)
- [`techbuffalo-horizontal-primary-2026-08-23.md`](techbuffalo-horizontal-primary-2026-08-23.md)
- [`organization-platform-standards-primary-2026-08-19.md`](organization-platform-standards-primary-2026-08-19.md)
- [`organization-campaign-software-primary-2026-08-19.md`](organization-campaign-software-primary-2026-08-19.md)
- [`buffalo-organization-capacity-map-primary-2026-08-19.md`](buffalo-organization-capacity-map-primary-2026-08-19.md)

## Hard separation from startup, cohort, and building systems

The following are not consequences of an Organization appearing on the public Map:

- startup, nonprofit, employer, partner, or ecosystem-member status unless a specific source supports the relevant narrow fact;
- Open Cohort interest, registration, selection, attendance, or outcome;
- Incubator participation or staff-workflow adoption;
- builder identity, founder identity, or a public people profile;
- creation, possession, sharing, or publication of a Project;
- Organization access to searches, saves, people, applications, registrations, referrals, or private work;
- purchased ranking, donor influence, sponsorship prominence, or endorsement;
- authority to edit a Job, Event, Service, or Place owned by another source.

Startup support Organizations remain ordinary public Organizations in this layer. Their investment, selection, cohort, and founder workflows remain source-owned actions, not Buffalo Projects product structure.

## What is not established

The research does not establish:

- demand for an Organization lens, page, layer, source receipt, or correction tool;
- how often Buffalo Projects users search by Organization name;
- whether people would complete more official actions with Organization context;
- whether Organizations would authorize syndication, feeds, APIs, or correction workflows;
- internal staff time lost to public-data duplication in Buffalo;
- whether an Organization view would reduce calls, failed referrals, fraud exposure, or stale applications;
- complete Map coverage of any Organization's current public work;
- live program capacity, eligibility decisions, or service outcomes;
- a right to republish proprietary Candid, Charity Navigator, Findhelp, Unite Us, SourceLink, or other vendor data;
- that a successful ingestion, visible route, shipped interface, or public record proves use or adoption.

## Cheapest serious contacts with reality, preserved but not authorized

These are possible future probes, not actions authorized by this note:

### A. Shadow Organization lens

Generate a private, temporary view from existing records for six structurally different cases:

- TechBuffalo: coordinator and event host;
- ACV Auctions: multi-location employer;
- Buffalo & Erie County Public Library: branch system and event host;
- WEDI: lender, trainer, place operator, and referral source;
- FeedMore WNY: direct-service and logistics Organization;
- City of Buffalo: public agency.

Evaluate whether the view produces a current action, distinguishes Organization from Place and Program, exposes incomplete coverage honestly, and avoids misleading geography.

### B. Known-name query audit

Without collecting private search histories, test a bounded set of Organization names, acronyms, former names, departments, and program brands against current Map search. Measure whether the intended current Jobs, Events, Places, and official sources are recovered.

### C. Source contradiction trace

For a small number of public offers, record every current copy across the provider, 211, WNY Be In Business, library or government guides, event calendars, and Buffalo Projects. Compare owner, action URL, eligibility, place, deadline, price, and checked date.

### D. Source receipt usability test

Show a person a questionable Job or Event with and without Organization/source context. Observe whether the context improves correct verification without overwhelming the primary action.

### E. Services disqualifier test

Attempt to describe FeedMore, Jericho Road, WEDI, and a Library branch using only existing Jobs and Events. If the Organization lens is predictably misleading without Service records, preserve that as evidence against broad Organization pages until a Services vertical is independently earned.

## Discussion frontier

The current evidence supports one bounded understanding without choosing the full product direction:

> Stable Organization identity is necessary underneath the Map. A dedicated Organization destination is optional. The Organization becomes publicly useful when it helps someone recover a known name, verify responsibility, gather current actions, understand truthful geography, or inspect sources. It should not ask the person to understand the local institutional system before finding what they can do.

The strongest currently supported branch is Organization as a cross-cutting Map lens rather than a permanent pin layer. The invisible-infrastructure branch remains coherent. A broader responsibility or Services Map remains meaningfully different and would need its own evidence. Organization stewardship, accounts, claims, embeds, staff operations, and private referrals remain separate possibilities rather than implied next steps.
