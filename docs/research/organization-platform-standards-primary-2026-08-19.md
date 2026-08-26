# Organization discovery platform: primary-source standards research

Date checked: 2026-08-19

This note answers a narrow question: what should Buffalo Projects borrow when
organizations claim a stable presence, describe what people can come to them
for, and keep those facts findable by the Map and its agent? It covers data
model, identity, authority, provenance, freshness, and editor behavior. The
sources below are specifications or first-party documentation. The product
recommendations are design inferences, not deployed product behavior.

## Recommendation

Use Open Referral's Human Services Data Specification (HSDS) as the external
interchange shape, not as Buffalo Projects' internal database schema. Build a
small organization-owned editor into the existing Buffalo Projects web stack.
Keep the current stable `Organization` identity separate from the records that
change under it: public services or ways to help, places, service areas,
schedules, actions, and source-backed revisions.

The public question can remain ordinary:

> What should people come to your organization for?

The data model underneath should be explicit enough to answer who, what, where,
when, how, and how recently. Every answerable fact needs its own source and
freshness state. An organization can control its facts and proposed actions,
but cannot buy ranking, inspect private searches, or turn a self-description
into Buffalo Projects' endorsement.

The first implementation should not be Google Business Profile, a generic
directory SaaS, or a full HSDS server. HSDS explicitly describes itself as an
exchange format and says internal storage is an implementation choice. A thin
Firestore-backed editor and a source-bounded search index fit the existing
Map, privacy boundary, and human review needs. Add an HSDS-shaped export or API
only when a real partner needs interoperability.

## What the primary sources say

### 1. Open Referral HSDS is the closest model to the problem

[HSDS overview and normative documentation](https://docs.openreferral.org/en/latest/)
defines a common vocabulary for organizations, services, and locations. The
[schema reference](https://docs.openreferral.org/en/latest/hsds/schema_reference.html)
models an `organization` as the entity that delivers services, a `service` as
what it provides, and a `service_at_location` relationship for the same service
at a specific place. It also has objects or fields for:

- organization names, descriptions, websites, logos, parent organizations, and
  third-party identifiers;
- service status, description, access/application process, eligibility, fees,
  languages, alerts, schedules, and the date information was last checked;
- physical or virtual locations, addresses, coordinates, accessibility,
  contacts, phones, and languages;
- service areas, including named areas and optional geometry;
- metadata recording a changed field, old value, new value, date, and updater.

The model is deliberately relational rather than a single profile blob. A
service can have multiple locations and a location can host multiple services.
That is the right shape for an organization saying “people can come to us for
this,” while keeping its website, jobs, events, places, and services from
collapsing into one mutable description.

HSDS's design principles are [simplicity, factuality, fidelity, provenance, and
accessibility](https://docs.openreferral.org/en/latest/about/design-principles.html).
Its `assured_date` and `last_modified` fields are especially useful for the
agent. Its identifier guidance distinguishes an internal record ID from legal,
registry, third-party, and local identifiers, and supports one-to-many external
identifiers. Its conformance guidance allows local profiles and extensions.

Two boundaries matter:

1. HSDS is an exchange format, not a required internal schema. The
   [database-schema guidance](https://docs.openreferral.org/en/latest/hsds/database_schemas.html)
   explicitly says systems may use any internal design as long as published
   data matches the exchange format.
2. HSDS does not prescribe a taxonomy, a referral workflow, or service quality.
   The [FAQ](https://docs.openreferral.org/en/latest/hsds/hsds_faqs.html)
   says taxonomy, actual referral/follow-up, and feedback about service quality
   are intentionally outside the core. That supports retaining the
   organization's own language and adding a small Buffalo search vocabulary
   later, rather than forcing every organization into a premature category
   tree.

HSDS 3.0 uses JSON Schema as its canonical format and includes an API reference
for read and read/write access. The current docs expose a 3.2.x changelog while
the rendered docs carry a 3.0/3.0.1 label and the API reference points to a 3.2
OpenAPI file. Pin the exact schema/API version before implementing an export;
do not mix examples from versions casually.

### 2. 211 shows how to make the data trustworthy without making one platform the owner

The [211 National Data Platform API portal](https://apiportal.211.org/) exposes
separate search, query, export, and suggestion capabilities over organizations,
services, locations, and contacts. The [integration documentation](https://register.211.org/Home/IntegrationsOverview)
states that data is not created or directly managed in the national platform:
local 211s maintain resource directories in their own systems and export or
push records into the platform.

The [211 FAQ](https://register.211.org/Home/FAQs) describes a useful freshness
pattern: participating local organizations choose their update cadence, from
daily to monthly, with weekly recommended for most directories. The platform
also distinguishes a public search API from authorized exports and protects
access with authentication and role-based controls.

The [211 registration flow](https://register.211.org/Home/) does not let any
service provider silently create or edit a national record. Official 211
organizations register through a reviewed process; service providers contact
their local 211 to create or edit their listing. This is a deliberate editorial
boundary. The older but still useful [211 Technology Framework](https://register.211.org/files/211%20Technology%20Framework.pdf)
describes resource data as locally curated, AIRS-compliant data managed by
trained resource specialists. New Jersey 211's [description of its resource
database](https://www.211.org/about-usblog/closing-loop-new-jerseys-kids)
also names an inclusion policy, style guide, verification process, and certified
resource staff.

Borrow:

- Data owners retain ownership and can withdraw or correct their data.
- Keep source ingestion, organization editing, public search, and authorized
  export as distinct capabilities.
- Treat freshness as an explicit operational responsibility, not a one-time
  “verified” flag.
- Use role-based editor access and a review queue for new organizations,
  high-risk changes, and unresolved conflicts.
- Return stable records and useful filters to consumers, rather than forcing
  every consumer to understand the editorial system.

Reject:

- Do not require every Buffalo organization to go through a central 211-like
  gatekeeper. Buffalo Projects serves a broader set of employers, universities,
  community groups, governments, and places.
- Do not copy the assumption that a trained referral specialist has validated
  every public claim. Label what was organization-submitted, source-derived,
  or Buffalo-reviewed.
- Do not collect or expose individual search or referral data merely because a
  partner directory model does. Aggregate demand can be a separate,
  privacy-preserving product decision.

### 3. Schema.org is the public web vocabulary, not a trust protocol

The canonical [Schema.org Organization](https://schema.org/Organization)
vocabulary covers stable identity, `name`, `alternateName`, `url`, `logo`,
`contactPoint`, `location`, `sameAs`, `identifier`, parent and sub-organization
relationships, and `makesOffer`. The [Service](https://schema.org/Service)
type adds `provider`, `serviceType`, `areaServed`, `audience`,
`availableChannel`, `hoursAvailable`, and `hasOfferCatalog`. The
[ServiceChannel](https://schema.org/ServiceChannel) type represents a way to
access a service, such as a phone number, website, or physical location.

These map well to public structured data and search indexing:

```text
Organization
  └── Service
        ├── areaServed
        ├── availableChannel
        ├── hoursAvailable
        └── action URL / contact / location
```

Use `Offer` only when the thing is genuinely an offer with availability or a
transaction. Schema.org says an `Offer` defaults to a sell business function,
which is a poor fit for a free community contribution or public information
service. Use `Service` plus a clear action URL for “come to us for help,” and
use `Offer` where price, availability, or booking actually matters.

The [knowsAbout property](https://schema.org/knowsAbout) is tempting for the
campaign language, but Schema.org explicitly treats it as a topic an
organization may know about, suggesting expertise without implying a skill
level or credential. It is not proof that the organization offers help. Store
the organization's “what people can come to us for” as a service or public
offering with an action and evidence; optionally use `knowsAbout` as a secondary
search hint.

Schema.org provides useful identity and source-adjacent properties such as
[`sameAs`](https://schema.org/sameAs), [`isBasedOn`](https://schema.org/isBasedOn),
and structured-data publisher/date terms ([`sdPublisher`](https://schema.org/sdPublisher)
and [`sdDatePublished`](https://schema.org/sdDatePublished)). It does not provide
an editor authorization workflow, a required source hierarchy, a freshness
SLA, a field-level revision log, or a guarantee that a marked-up claim is true.
Do not treat valid JSON-LD as verification.

### 4. Google Business Profile is a useful claim UX, but not the platform

Google's [eligibility and ownership guidelines](https://support.google.com/business/answer/13763036)
require an eligible business to make in-person contact with customers during
stated hours, and exclude brands, organizations, artists, and online-only
businesses in many cases. That alone makes Google Business Profile unsuitable
as the identity or verification layer for Buffalo Projects' full organization
set.

The UX and governance lessons are still valuable:

- [Verification](https://support.google.com/business/answer/7107242) is a
  separate step from adding or claiming a listing, and methods depend on the
  business, region, and available public information.
- Only the owner or an authorized representative may manage the profile.
- [Owners and managers](https://support.google.com/business/answer/3403100)
  have distinct permissions; owners can manage access while managers can make
  day-to-day edits.
- Google tells authorized representatives not to claim without express consent,
  to keep the business owner informed, and to return control on request.
- The [Verifications API](https://developers.google.com/my-business/reference/verifications/rest)
  exposes verification state and verification operations, but it verifies a
  Google location, not the truth of every service claim an organization makes.

Borrow the separation between identity claim, authority, editor role, and
content edit. Reject the use of storefront ownership, phone/postcard/video
verification, or the Google API as a universal test for Buffalo organizations.
Offer a Buffalo-specific fallback for virtual organizations, community groups,
and organizations without a public storefront.

### 5. W3C provenance and public-sector catalog standards clarify the source layer

[W3C PROV-O](https://www.w3.org/TR/prov-o/) models provenance with three basic
classes: Entity, Activity, and Agent. It supports relationships such as
`wasDerivedFrom`, `wasGeneratedBy`, `wasAttributedTo`, and `hadPrimarySource`.
Buffalo Projects does not need an RDF graph to benefit from this distinction:
the organization or service is the entity, an import/editor/review is an
activity, and the organization, source publisher, or Buffalo Projects is an
agent.

[W3C DCAT 3](https://www.w3.org/TR/vocab-dcat-3/) adds an especially useful
distinction between a resource and the catalog record that describes it. A
catalog record can carry who listed a resource and when, while the underlying
resource keeps its own identity and publication history. The federal
[DCAT-US guidance](https://resources.data.gov/standards/catalog/dcat-us-3/dataset/)
similarly treats identifier, contact point, provenance, rights, version, and
liability as explicit catalog metadata.

Borrow the concepts, not the full serialization:

- stable `Organization`, `Service`, and `Place` records;
- separate source/catalog records and editor submissions;
- field-level source URLs, retrieved/observed time, and revision activity;
- explicit rights, attribution, and withdrawal behavior;
- versioned published snapshots when a partner later needs an export.

## Recommended Buffalo Projects model

This is an implementation target, not an instruction to recreate all HSDS
tables now.

| Record | What it means | Minimum useful fields |
| --- | --- | --- |
| `Organization` | Stable public identity, including organizations already found through Jobs or Events | `id`, name, alternate names, type, website, `sameAs` links, logo, parent, public status, stable source links |
| `Service` or public way to help | What a person can come to the organization for | title, plain description, organization ID, audience, area served, channel, status, action URL, location/service-area IDs, `assuredAt`, `reviewDueAt` |
| `Place` / location | Where the organization or service can actually be reached | physical/virtual type, address or coverage, geographic precision, external identifier when available, source URL |
| service-at-place link | A specific service at a specific place or coverage area | service ID, place ID, local hours, contact, access notes, service area |
| `Source` | Where a particular fact came from | URL, source type, publisher, retrieved/observed time, publication date if known, rights/attribution, field or record references |
| editor access | Who may propose or publish organization changes | organization ID, person ID, role, authority method, status, verified/revoked time, audit events |
| revision / review event | What changed and why | field, previous value, new value, activity, actor, timestamp, review outcome, publication state |

The current Buffalo Projects `Organization` should remain the stable identity;
changing Jobs (`Opening`) and Events should remain their own source-owned
records. A job listing is not an organization's service offering. A claimed
organization may add service offerings without changing the employer or event
source boundary.

### Authority and publication states

Use separate states instead of one universal verified badge:

1. **Discovered:** Buffalo Projects found the organization in a public source.
2. **Authority claimed:** an authorized representative has been checked and
   given editor access.
3. **Source-backed:** each published fact has an official or organization-owned
   source, or is labeled as an explicit organization submission.
4. **Current:** the organization or source confirmed the fact within its review
   window.
5. **Needs confirmation:** the review window passed; retain the record for
   correction and audit, but reduce or remove it from confident agent answers
   according to risk.
6. **Withdrawn or closed:** the organization, source owner, or Buffalo Projects
   removed the record, with the reason retained privately.

The first claim can use an official-domain email, an invitation from a known
organization contact, or manual confirmation through an official phone or
website. Keep a human fallback for organizations without a matching domain.
Authority verification should grant access to edit, not certify service
quality, legal status, capacity, or outcomes.

For the first campaign, invite organizations that already appear on the Map and
show them a draft assembled from public sources. Ask them to correct the draft,
add one or two services, attach the source or action URL, and preview example
questions where they could appear. Publish after an initial review and let
subsequent edits carry clear organization attribution. This preserves the
quality of the public Map without making Buffalo Projects the owner of an
organization's description.

### Freshness and provenance rules

Store freshness per service and per volatile field, not only on the parent
organization. At minimum:

```text
sourceUrl
sourceType                  // official website, organization submission, public record, other
observedAt                  // when Buffalo Projects saw the source
submittedAt                 // when an editor submitted the value
assuredAt                   // when a person or source last confirmed it
reviewDueAt                 // next requested confirmation
publishedAt
lastModifiedAt
status                      // active, paused, closed, needs_confirmation, withdrawn
```

Start with policy thresholds as experiments, not claims of a standard: stable
identity facts may be reviewed less often than service availability, office
hours, event-like programs, or capacity. At the due date, ask for
confirmation. Do not silently turn an old claim into a current fact. Show a
plain “last confirmed” or “source checked” date when it affects a decision.

The public agent should return a source-bounded result:

```text
Organization
What it says it can help with
Why this matches the person's question
Where/how to access it
Last confirmed
Source and next action
```

When the record is only source-derived, say that the organization's published
information says it offers the service. When the organization has edited it,
say the organization maintains the information. Neither label should imply
Buffalo Projects endorses the organization or guarantees an outcome.

### Taxonomy and agent behavior

Keep the organization's own sentence as the primary search text. Add a small,
versioned Buffalo vocabulary only when actual Map questions reveal recurring
language. Keep its URI/version and preserve the original words. HSDS's decision
not to prescribe a taxonomy and Schema.org's warning that `knowsAbout` is not a
credential both argue against letting the agent invent expertise from tags.

The agent may interpret a person's ordinary question into matching terms, area,
audience, channel, and timing. It may rank current records by fit, geography,
accessibility, and freshness. It must not infer capacity, eligibility, legal
authority, quality, or willingness from an organization's name, logo, job
listing, `knowsAbout` tags, or unverified marketing language.

## Software decision and sequence

1. **Now:** Extend the existing Next.js/Firebase product with an organization
   claim and editor flow. Keep a lightweight operator review queue and field-
   level sources. Use the existing public Map serializer/search path, adding
   only published services and locations after review.
2. **First pilot:** Work with a small invited set of organizations already
   represented by Jobs, Events, or public sources. Measure whether richer
   organization information changes answers and whether organizations return to
   keep it current. Do not begin with an open blank directory.
3. **After observed demand:** Add reminders, role delegation, corrections,
   stale-state handling, and a preview of the questions where an organization
   appears. Add import adapters only for sources that have a stable owner and
   permitted reuse.
4. **Interoperability milestone:** Publish an HSDS-shaped JSON export or a
   read-only HSDS-compatible endpoint once a real partner needs it. Pin the
   schema version, validate with the official JSON Schema, and document the
   Buffalo profile/extensions. Do not make internal Firestore documents mirror
   every HSDS object before the export requirement exists.
5. **Later partnership layer:** Add organization-provided places, tools,
   expertise, funding, or introductions as explicit contributions only after
   the service-discovery loop is useful. Keep those contributions separate from
   a public service claim and require the organization's stated availability,
   action, source, and expiration/review date.

The strategic test is not “how many organizations joined.” It is whether a
person's real question reaches a more useful door, whether the organization
recognizes the description as accurate and worth maintaining, and whether the
next action remains owned by the organization and the person rather than by
Buffalo Projects.

## Primary sources

- [Open Referral Data Specifications](https://docs.openreferral.org/en/latest/)
- [HSDS schema reference](https://docs.openreferral.org/en/latest/hsds/schema_reference.html)
- [HSDS design principles](https://docs.openreferral.org/en/latest/about/design-principles.html)
- [HSDS identifiers](https://docs.openreferral.org/en/latest/hsds/identifiers.html)
- [HSDS conformance and profiles](https://docs.openreferral.org/en/latest/hsds/conformance.html)
- [HSDS API reference](https://docs.openreferral.org/en/latest/hsds/api_reference.html)
- [HSDS FAQ](https://docs.openreferral.org/en/latest/hsds/hsds_faqs.html)
- [HSDS database-schema guidance](https://docs.openreferral.org/en/latest/hsds/database_schemas.html)
- [Open Referral license](https://docs.openreferral.org/en/latest/about/license.html)
- [AIRS standards](https://www.airs.org/standards)
- [211 National Data Platform API portal](https://apiportal.211.org/)
- [211 National Data Platform FAQs](https://register.211.org/Home/FAQs)
- [211 data-system integrations](https://register.211.org/Home/IntegrationsOverview)
- [211 organization registration and provider-edit boundary](https://register.211.org/Home/)
- [211 Technology Framework](https://register.211.org/files/211%20Technology%20Framework.pdf)
- [Schema.org Organization](https://schema.org/Organization)
- [Schema.org Service](https://schema.org/Service)
- [Schema.org ServiceChannel](https://schema.org/ServiceChannel)
- [Schema.org Offer](https://schema.org/Offer)
- [Schema.org knowsAbout](https://schema.org/knowsAbout)
- [Schema.org sameAs](https://schema.org/sameAs)
- [Schema.org isBasedOn](https://schema.org/isBasedOn)
- [Schema.org structured-data publisher](https://schema.org/sdPublisher)
- [Google Business Profile eligibility and ownership](https://support.google.com/business/answer/13763036)
- [Google Business Profile verification](https://support.google.com/business/answer/7107242)
- [Google Business Profile owners and managers](https://support.google.com/business/answer/3403100)
- [Google Business Profile Verifications API](https://developers.google.com/my-business/reference/verifications/rest)
- [W3C PROV-O](https://www.w3.org/TR/prov-o/)
- [W3C DCAT 3](https://www.w3.org/TR/vocab-dcat-3/)
- [U.S. government DCAT-US 3 metadata guidance](https://resources.data.gov/standards/catalog/dcat-us-3/dataset/)
