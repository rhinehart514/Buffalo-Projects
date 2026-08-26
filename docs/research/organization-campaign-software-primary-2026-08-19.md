# Organization campaign software: primary-source research

**Checked:** 2026-08-19  
**Decision scope:** a concierge campaign with roughly 15-25 organizations, with a possible path toward a durable organization relationship and public-information workflow.

## Decision

Do not build a general organization portal yet, and do not invite organizations into a CRM workspace.

Run the first campaign with:

1. an internal operational register, preferably Airtable Team if the free plan is too constrained;
2. a narrow, accountless review/update flow, preferably a Buffalo Projects route using an expiring signed link; Tally is the lowest-cost no-code fallback, and Fillout is the stronger form fallback when multi-step logic or prefill matters; and
3. the existing Resend/SMTP sending path for individualized, human-approved outreach and delivery events.

The organization-facing action should be “Review what Buffalo Projects currently shows about your organization” rather than “join,” “claim your profile,” or “create an organization account.” It should let an authorized contact correct a source, add a source, request removal, and optionally add a concise answer to “What would you like people and the agent to know you for?” Buffalo Projects reviews and publishes the public result. An organization does not buy ranking, own a person’s project, or turn a private relationship record into a public claim.

This gives us a real test of the missing capability identified in the existing product work: organizations can see themselves represented, but currently lack a clear way to correct, update, add, or remove information. It also keeps the public product accountless and source-attributed while the relationship work is still being learned.

### Why this is the right size

At 15-25 organizations, the scarce resource is not database scale. It is judgment: deciding whether a contact has authority, whether a claim is current, what source supports it, and what can safely be published. A full portal would add authentication, account recovery, roles, permissions, support, and a second product surface before we know that organizations want ongoing self-service.

The first campaign should answer five practical questions:

- Can an organization understand what Buffalo Projects currently says about it?
- Will an authorized person correct or improve it when given a low-friction link?
- Which information do organizations repeatedly want to change: opportunities, events, services, places, tools, funding, or something else?
- Does a public correction or addition produce a useful action for a person using the Map or agent?
- Does the same organization return often enough that a persistent workspace is worth building?

The first useful proof is not the number of forms submitted. It is a reviewed public change that a person can find and act on, plus a relationship that continues without Jacob reconstructing the context by hand.

## Short comparison

| Option | First 15-25 organization campaign | Relationship growth | External self-service | API, webhooks, portability | Cost at pilot size | Judgment |
| --- | --- | --- | --- | --- | --- | --- |
| **Airtable** | **High** | Medium | Low to medium: forms are easy; a true external portal is costly | API, PAT/OAuth, webhooks, CSV/API backup | Free, or Team $20/user/month billed annually | Best operational register for a small, human-reviewed campaign. Keep it internal. |
| **Attio** | Medium | **Highest** for company/person relationships, activity, email/calendar, lists | Low: built for workspace members, not public organization editing | OAuth/API keys, signed webhooks, CSV workspace export; email history is not fully exportable | Free up to 3 seats; Plus $35/user/month annual; Pro $79/user/month annual | Strong later CRM candidate if recurring relationship work becomes the center. Too much CRM and too little editorial public projection for the first test. |
| **HubSpot CRM** | Medium | High if this becomes outbound sales/marketing or a multi-channel CRM | Low to medium: forms and records, but not an editorial source-review workflow | Object APIs, associations, webhooks, CSV exports | Free tier; Starter page currently starts at $7/seat/month | Credible fallback if the campaign becomes a consented outreach program. Its sales/marketing framing is a product risk for Buffalo Projects. |
| **Salesforce** | Low | High only for a mature enterprise CRM operation | Low without substantial implementation | Strong API/export at the right edition | Starter $25/user/month; API is included by Enterprise and higher, or Pro needs a $25/user/month Web Services add-on | Reject for this campaign. Administration and edition/API cost are disproportionate. |
| **Notion** | Medium for notes and a runbook | Low to medium | Low: most meaningful external editing requires a Notion account; row permissions are Business/Enterprise | API, signed webhooks, Markdown/HTML/CSV export | Free, Plus $10/user/month, Business $20/user/month | Useful documentation adjunct, not the relationship or public-claim source of truth. |
| **Coda / Superhuman Docs** | Medium for flexible internal operations | Medium | Low to medium | REST API; Enterprise Admin API and audit webhooks | Maker billing; editors/viewers are free; plan details are changing with the Coda-to-Superhuman Docs transition | Interesting internal experiment, but the product transition and doc-centric model increase lock-in and uncertainty. |
| **Tally** | **High** for external intake | Low: it is an intake layer | High for a form, not a portal | Signed webhooks, API, integrations, exports | Free; Pro $24/month for branding and other upgrades | Best no-code intake fallback for the pilot. Keep the canonical data and review state elsewhere. |
| **Fillout** | High for complex intake | Low to medium | High for forms, still not a durable portal | API, REST actions, webhooks, CSV; stronger logic/prefill | Free up to 1,000 responses/month; Starter $15/month; Pro $40/month | Better than Tally when a form needs multi-step logic, prefill, or a more controlled experience. |
| **Custom Buffalo Projects review route** | **High trust and fit** | High if evidence earns it | High for the one action we need | We own the schema, signed links, review queue, and public serializer | Engineering time, then low marginal vendor cost | Build this narrow action when the first manual loop is clear. Do not call it a portal. |

## Vendor findings

### Airtable: best pilot register, not an external portal

Airtable’s current pricing is straightforward: Free, Team at $20 per user per month billed annually, Business at $45, and Enterprise Scale by quote. Team and Business charge for users with edit permissions; read-only collaborators, form submissions, and share links are free. [Airtable pricing](https://airtable.com/pricing)

The API is sufficient for this campaign. Airtable documents personal access tokens and OAuth, pagination of up to 100 records per page, a 5 requests/second per-base rate limit, and plan limits of 1,000 API calls per workspace per month on Free, 100,000 on Team, and unlimited on Business/Enterprise. Airtable also provides a Webhooks API for real-time record and field changes. [Web API](https://support.airtable.com/articles/6292134965-getting-started-with-airtable-s-web-api), [Webhooks API](https://support.airtable.com/articles/7385030819-airtable-webhooks-api-overview)

It has useful internal controls: field and table editing permissions are available on Team, Business, and Enterprise, and the API respects those permissions. Those controls limit editing, not visibility; Airtable points to views, forms, and interface-only access when visibility needs to be restricted. [Field and table permissions](https://support.airtable.com/articles/2296468758-airtable-field-and-table-editing-permissions)

The portability story is good enough for a pilot. Airtable documents CSV and API backups, and its security documentation describes TLS and AES-256 encryption. [Security practices](https://support.airtable.com/articles/5866376664-airtable-security-practices)

The external portal is the trap. Airtable Portals gives external collaborators interface-only access and hides portal users from one another, but the documented starting price is $120/month for 15 portal seats on Team and $150/month for 15 on Business, with seat packs. Read-only portal users are not billable, but the paid portal is still a large commitment for 15-25 organizations. [Airtable Portals](https://support.airtable.com/articles/5415076460-using-airtable-portals-for-external-collaborators)

**Use:** one internal base, two or three trusted editors, views for campaign stages, and an API/webhook only where it removes repetitive copying. Do not expose the base or build the campaign around Airtable Portals.

### Attio: strongest relationship CRM, with meaningful lock-in

Attio is the best fit when the work becomes an ongoing relationship program rather than a source-review campaign. Its model has Companies and People, activity timelines, email and calendar sync, lists, workflows, and relationship attributes. Attio’s current plan documentation says Free supports three seats, Companies/People plus one standard object, 50,000 records, and full workspace visibility/editing for all users. Plus is listed at $44 monthly or $35 annually per user, and Pro at $99 monthly or $79 annually per user; granular permissions begin at Pro. [Pricing](https://attio.com/pricing), [plans and features](https://attio.com/help/reference/workspace-settings-billing/attio-plans-and-features)

The technical surface is good: REST access is available through OAuth 2 or workspace API keys, with scoped access, and the documented limits are 100 requests/second for reads and 25 requests/second for writes. Webhooks are signed with an HMAC-based `Attio-Signature`, retried up to 10 times over roughly three days, and delivered at least once. [Authentication](https://docs.attio.com/rest-api/guides/authentication), [rate limits](https://docs.attio.com/rest-api/guides/rate-limiting), [webhooks](https://docs.attio.com/rest-api/guides/webhooks)

Attio’s export is better than many CRMs for structured records. An admin can export the full workspace as a CSV zip on all plans, including companies, people, custom objects, lists, attributes, notes, tasks, files, and members. The documented export excludes emails entirely, and some enriched data is not exportable, which matters if relationship history becomes the product’s accumulated value. [Back up workspace data](https://attio.com/help/reference/imports-exports/back-up-your-workspace-data), [exporting lists and views](https://attio.com/help/reference/imports-exports/exporting-lists-and-views)

**Use:** keep it as a possible second-stage CRM after the campaign shows repeated follow-up, multiple relationship owners, or email/calendar context. Never use the Free workspace as a multi-organization portal: all workspace members can see and edit everything. If granular organization or staff access is required, budget for Pro.

### HubSpot: capable, but the product language can pull the work off course

HubSpot’s CRM can represent companies, contacts, custom objects, notes, tasks, and associations. The free CRM page advertises no time limit, up to two users, 1,000 contacts, and 1 million other standard records; its current Starter pricing page starts at $7 per seat per month. Pricing is subject to change and should be rechecked before purchase. [HubSpot CRM pricing](https://www.hubspot.com/pricing/crm?tier=enterprise), [Starter pricing](https://www.hubspot.com/pricing/crm?tier=starter)

The API supports creating and managing standard and custom CRM objects and associations. Webhooks can subscribe to CRM events and require an HTTPS endpoint; HubSpot documents OAuth scopes and SHA-256 request signatures. API usage limits vary by authentication and subscription, with the current usage guide documenting 100 requests per 10 seconds for Free/Starter private apps and 250,000 requests per day. [Object APIs](https://developers.hubspot.com/docs/api-reference/latest/crm/using-object-apis), [webhooks](https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide), [usage guidelines](https://developers.hubspot.com/docs/developer-tooling/platform/usage-guidelines)

Records can be exported through HubSpot’s export API as CSV/XLS/XLSX, with the documented `crm.export` scope and Super Admin requirement for OAuth apps. [Export API](https://developers.hubspot.com/docs/api-reference/latest/crm/exports/guide)

**Use:** only if the campaign becomes a permissioned, consented outbound relationship program with measurable email and follow-up operations. Do not let HubSpot’s lead, deal, campaign, and marketing vocabulary define Buffalo Projects’ organization model. A public claim is not a lead, and an organization’s help is not a sales stage.

### Salesforce: powerful later, wrong now

Salesforce’s current price page lists Free Suite at $0, Starter Suite at $25/user/month, Pro at $100, Enterprise at $175, and Unlimited at $350. [Salesforce pricing](https://www.salesforce.com/sales/pricing/?bc=OTH)

The API boundary makes the pilot economics worse. Salesforce documents API access by default for Enterprise, Unlimited, Developer, and Performance editions. Professional requires a paid Web Services API add-on, and Essentials/Group do not include the API. Salesforce’s current add-on sheet lists that Pro Web Services API add-on at $25/user/month. [API availability](https://help.salesforce.com/s/articleView?id=000005140&language=en_US&type=1), [edition overview](https://help.salesforce.com/s/articleView?id=sf.overview_edition.htm&language=en_US&type=5), [add-ons](https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/all-add-ons.pdf)

Salesforce can export data as CSV zip, with scheduled export frequency depending on edition. [Data export](https://help.salesforce.com/s/articleView?id=sf.admin_exportdata.htm&language=en_US&type=5)

**Use:** none for this campaign. Revisit only if an established partner requires Salesforce integration. Do not make Salesforce the reason to add enterprise CRM architecture before the workflow exists.

### Notion and Coda / Superhuman Docs: documentation adjuncts, not the core register

Notion pricing is Free, Plus $10/user/month, Business $20/user/month, and Enterprise by quote. Notion Forms are tied to databases, but meaningful external editing depends on page access and the respondent’s Notion account. Row-level database permissions are documented for Business and Enterprise. [Notion pricing](https://www.notion.com/pricing), [Forms](https://www.notion.com/help/forms), [sharing and permissions](https://www.notion.com/en-gb/help/sharing-and-permissions)

Notion has a useful API and signed webhooks. Webhooks notify a secure HTTPS endpoint that a page or database changed; the event does not contain the full latest content, so the integration must fetch it. Full exports support Markdown/HTML pages, CSV databases, and files, but Notion says a full export can take up to 30 hours. [Capabilities](https://developers.notion.com/reference/capabilities), [webhooks](https://developers.notion.com/reference/webhooks), [export](https://www.notion.com/en-gb/help/export-your-content)

Coda became Superhuman Docs in July 2026. The vendor says the documents, workflows, and plans continue, and that only Doc Makers are paid while editors and viewers are free; pricing for existing customers remains unchanged. Coda’s REST API is available to users, while the Admin API is an Enterprise feature. [Coda becomes Superhuman Docs](https://help.superhuman.com/hc/en-us/articles/46210093285773-What-s-changing-Coda-becomes-Superhuman-Docs), [billing and pricing](https://help.superhuman.com/hc/en-us/articles/46210161369741-Superhuman-Docs-billing-and-pricing-basics), [Coda API](https://help.coda.io/hc/en-us/articles/39555941038349-Does-Coda-have-an-API)

**Use:** Notion or Superhuman Docs can hold a campaign brief, outreach playbook, and review rubric. Keep records, source status, private contact data, and the public projection in a more deliberate schema. The Coda-to-Superhuman transition is another reason not to make it the long-term canonical data layer now.

## Intake systems

### Tally: best no-code pilot form

Tally’s current pricing says unlimited forms and submissions are free within fair use; Pro is $24/month. The free plan includes signatures, file uploads, conditional logic, Airtable and Notion integrations, and webhooks. Tally says it is based in Belgium/EU and documents encryption in transit and at rest. [Tally pricing](https://tally.so/pricing)

Tally webhooks are available on the free plan. They send JSON by POST, support an HMAC-SHA-256 `Tally-Signature`, require a 2xx response within 10 seconds, and retry after 5 minutes, 30 minutes, 1 hour, 6 hours, and 1 day. Tally’s API is also free, documented at 100 requests per minute, and the vendor recommends webhooks over polling. [Webhooks](https://tally.so/help/webhooks), [API](https://tally.so/help/api)

**Use:** a short review form if the custom Buffalo Projects route is not ready. Make the webhook handler idempotent, store the raw submission privately, validate the signature, and send every change to a review queue. Tally is not the canonical public source and should not be described as a portal.

### Fillout: stronger form workflow, higher spend when branded

Fillout’s current pricing page lists Free at $0 with unlimited seats/forms and 1,000 responses/month, Starter at $15/month with 2,000 responses, Pro at $40/month with 5,000 responses, and Business at $75/month with unlimited responses. Custom branding, custom domains, granular permissions, and some security controls are tiered. The page advertises API, webhooks, CSV export, and most integrations on all plans. [Fillout pricing](https://www.fillout.com/pricing)

Fillout can send REST requests and expose submission API operations. Its security documentation describes TLS 1.2 and AES encryption; its GDPR page documents export and deletion controls and EU hosting/storage for Team and higher plans. [REST integration](https://www.fillout.com/integrations/rest), [submission API](https://www.fillout.com/help/api-reference/create-submissions), [GDPR](https://www.fillout.com/help/gdpr)

**Use:** choose Fillout over Tally when the contact needs a longer multi-step review, prefilled values, conditional fields, or a polished form without building the route. Do not pay for its Team-level permission system simply to avoid building a 25-organization portal; that reproduces the problem at a different vendor.

## Email and verification

### Reuse Resend, with a human send gate

The repository already has Resend sending and webhook handling alongside an SMTP fallback. Resend’s current pricing documents a free transactional tier of 3,000 emails/month and 100/day, and Pro at $20/month for 50,000 emails/month with no daily limit. Resend documents sent, delivered, bounced, complained, opened, and clicked events; webhook deliveries are signed and can be verified/replayed. [Resend pricing](https://resend.com/docs/knowledge-base/what-is-resend-pricing), [event types](https://resend.com/docs/webhooks/event-types), [receiving and verification](https://resend.com/docs/dashboard/receiving/introduction)

For this campaign, the free tier is ample. Authenticate a dedicated sending subdomain with SPF and DKIM, and publish DMARC according to the sending domain’s policy. Resend recommends using a subdomain to isolate sending reputation. [Domain verification](https://resend.com/docs/dashboard/domains/introduction)

Use individualized drafts, a human approval step, and a clear opt-out. Delivery and bounce status can be automated; deciding who to contact, what claim to make, and whether a follow-up is appropriate stays human. Do not introduce HubSpot Marketing Email or a bulk campaign abstraction before there is consent and a real recurring communication need.

Postmark is a credible transactional alternative with REST API/SMTP and event webhooks, but its current pricing starts at $15/month after a 100-email free tier. There is no reason to add it while the existing Resend path works. [Postmark pricing](https://postmarkapp.com/pricing), [webhooks](https://postmarkapp.com/developer/webhooks/webhooks-overview)

### Verification should be an evidence field, not a badge

For the first campaign, “verified” should mean that a reviewer has evidence that the contact can speak for the organization and that the specific public claim was checked recently. A signed review link proves control of the receiving inbox, not necessarily authority to make every claim.

Store, at minimum:

- `organizationId` and canonical website/domain;
- contact email, role as supplied, and consent/communication status;
- `verificationMethod` such as official-domain email, official-site contact, or manual confirmation;
- `authoritySource` and source URL;
- `verifiedAt`, `expiresAt`, reviewer, and review notes;
- each proposed claim’s source URL, source owner, status, and last-checked date.

Use an expiring, single-use token tied to one organization and one draft. Never use a permanent profile URL as proof of authority. A contact may propose a change; Buffalo Projects decides whether it becomes a published public claim.

## Recommended operating model

### Internal register

If a spreadsheet is not enough, create one Airtable base with these tables. Keep the public projection separate from private relationship history even if they initially live in one base.

| Table | Purpose | Public? |
| --- | --- | --- |
| `Organizations` | Stable identity, canonical website/domain, existing listings/places, relationship status | Selected identity fields only |
| `Sources` | URL, source owner/type, checked date, evidence, current/expired state | Source metadata can be public |
| `Public claims` | What people should know, audience/situation, geography, next action, attribution, review state, expiry | Only published claims |
| `People` | Contacts, role, authority evidence, consent, communication preference | No |
| `Interactions` | Human-approved outreach, replies, delivery status, next follow-up, meeting notes | No |
| `Submissions` | Raw form payload, token, timestamp, reviewer, decision, rejection/withdrawal reason | No |
| `Contributions` | Later capacity offers such as tools, funding, space, expertise, or verification | Not until reviewed |

Use explicit statuses: `identified`, `invited`, `reviewing`, `proposed`, `needs source`, `approved`, `published`, `withdrawn`, and `stale`. Do not use a “verified organization” badge as a substitute for claim-level evidence.

### Organization-facing flow

1. A human selects an organization already represented by a job, event, place, source, or public record.
2. Buffalo Projects sends a short, individualized note with a one-time expiring link.
3. The link shows the exact current public representation and source links.
4. The contact can correct a fact, add a source, request removal, or answer what they want people and the agent to know them for.
5. The submission is stored privately and placed in review. No change is public yet.
6. A reviewer checks authority, source freshness, conflicts, and privacy. The reviewer can accept, ask for a source, edit for clarity, decline, or remove.
7. The public serializer publishes only approved claims with attribution, source, last-checked date, and a clear next action.
8. The contact receives a result email. If a useful public action occurs, record it as evidence, not as an invented conversion claim.

This should work without an account. If the same contact returns for a second or third review, we have evidence for deciding whether to add authentication or a persistent workspace.

### What the agent should know

The agent should retrieve only the published public projection and its source metadata. It should be able to say, in ordinary language, what the organization is useful for, who it is for, where it operates, and what a person can do next. It should also show attribution and freshness.

It should not see raw submissions, private contact notes, individual search histories, rejected claims, or internal relationship judgments. The agent should not infer that an organization is “best,” “verified,” or available because it paid, responded quickly, or appeared often. Aggregate demand may become useful later, but the first campaign should not expose individual searches or turn demand into a sales lead.

## Build threshold for a real portal

Do not build persistent organization accounts, dashboards, roles, or a portal until at least one of these is demonstrated and the repeated manual burden is visible:

- at least five organizations complete a review twice;
- three or more organizations independently ask for ongoing self-service;
- the manual review/coordination loop exceeds roughly two hours per week or 10-15 minutes per organization;
- organizations need multiple contacts with different permissions;
- a public correction or addition demonstrably helps a person find and take a source-owned action; and
- Buffalo Projects has a clear retention and withdrawal policy for stale claims.

When that threshold is met, build a narrow organization module in the existing application rather than adapting a vendor portal. A future schema can use `Organization`, versioned `organizationClaims`, `organizationSources`, `organizationSubmissions`, `organizationContacts`, and `organizationInteractions`. The public serializer should project only claims with an approved status and current source evidence. Add Firebase Auth when repeated use and permissions justify it, not as a prerequisite for the first invitation.

Keep an Airtable export or sync as an operational mirror only if it reduces staff burden. Do not make an external vendor’s private notes the canonical public data model, and do not repurpose the inherited discovery/MCP `orgs` collection without an explicit architecture decision.

## Cost and lock-in view

The likely pilot cost is close to zero if the custom route is not yet built: Airtable Free, Tally Free, and Resend Free. A practical paid version is roughly $20/month for one Airtable Team editor, or $35/month for one Attio Plus seat if relationship CRM is the deliberate choice. Add $24/month for branded Tally, $15/month for Fillout Starter, or $40/month for Fillout Pro only when the form experience earns it. These are vendor list prices checked on 2026-08-19 and can change.

The most important lock-in is not the number of records. It is the accumulated interpretation of a relationship: email history, private notes, decisions, and the reason a claim was accepted or rejected. Keep those fields in an ordinary, exportable schema from the first day. Store raw submissions and source URLs, use stable Buffalo Projects IDs, and write the public projection independently of the tool that helps staff operate it.

## Recommendation in one sentence

Start with a source-backed, accountless review/update action operated by Buffalo Projects through Airtable plus Tally or a narrow custom route, send it through the existing Resend path with human approval, and earn a real organization portal only after repeated reviews, self-service demand, permissions needs, and a useful public result prove that the portal is the bottleneck.

