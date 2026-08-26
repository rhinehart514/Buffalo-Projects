# Organization public front door and launch: primary-source research

**Date checked:** 2026-08-25
**Status:** Research and recommendations only. Nothing in this note is accepted project direction or deployed behavior.

## Executive conclusion

Buffalo Projects should publicly introduce an organization front door, but the front door should open onto a result rather than an account setup flow.

The strongest release is:

> Find your organization. See what Buffalo Projects already found. Make it current once. Put the live result wherever people already look.

That combines four patterns that already work in large public systems:

1. **Start with a pre-existing public object.** Google, LinkedIn, and Candid let a representative find and claim a profile that may already exist; they do not require every organization to start from an empty page. ([Google Business Profile](https://support.google.com/business/answer/2911778), [LinkedIn Listing Pages](https://www.linkedin.com/help/linkedin/answer/a565267), [Candid nonprofit profiles](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/claim-your-profile/))
2. **Separate a useful preview from authority.** A person can see the public profile before claiming it, while publishing or management requires verification. Verification can use an organization email, an existing administrator, a domain, official documents, phone, or manual review depending on the organization. ([Google verification](https://support.google.com/business/answer/7107242), [Apple Business verification](https://support.apple.com/guide/business/sign-up-and-verify-your-organization-axm402206497/web), [Candid claim verification](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/claim-your-profile/))
3. **Make one maintained source useful in more places.** Candid says a claimed profile can reach more than 200 charitable partners, and its website widget updates as an organization earns new seals. ArcGIS uses saved WebMap items across applications and offers an embeddable saved-map component. ([Candid distribution](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/), [Candid widget behavior](https://candid.org/blogs/candid-2026-seals-of-transparency-made-faster-easier-nonprofits-more-donations/), [ArcGIS embeddable maps](https://developers.arcgis.com/javascript/latest/references/embeddable-components/), [ArcGIS WebMap](https://developers.arcgis.com/javascript/latest/references/core/WebMap/))
4. **Keep public contribution easier than public publication.** OpenStreetMap allows anyone to report a specific error or omission, but contributors resolve the note after checking context and other sources. Wikidata attaches references and qualifiers to individual statements rather than treating a whole profile as uniformly verified. ([OpenStreetMap Notes](https://wiki.openstreetmap.org/wiki/Notes), [Wikidata sources](https://www.wikidata.org/wiki/Help:Sources/en), [Wikidata statements](https://www.wikidata.org/wiki/Help:Statements/en))

The public release should therefore distinguish three levels:

| Level | Who can do it | What can happen |
| --- | --- | --- |
| Configure | Anyone | Filter already-public Buffalo Projects information, save a public view, share it, or generate a public-safe embed. |
| Steward | A verified person acting for an organization | Correct organization-owned facts, connect authoritative sources, approve imported records, and keep a public view current. |
| Operate | A named person inside a bounded organizational trial | Use Buffalo Projects in one staff workflow with minimum necessary data, visible evidence, a human decision, and an audit trail. |

This split is an inference from the evidence, not a rule the cited platforms prescribe. It gives the map an open distribution loop without granting anonymous users control over official facts or private operations.

## The 15-second public demonstration

The first public demonstration should show the finished behavior, not a tour of organization software:

1. A person types an organization name or pastes its website.
2. Buffalo Projects immediately shows what it already found: organization identity, public jobs, events, places, source pages, and freshness or uncertainty.
3. The person selects **Keep this current** or **Put this on our website**.
4. The screen shows a live public preview and either a claim path or copyable embed code.

The wow is not that Buffalo Projects can render an iframe. It is that the organization does not have to reconstruct its public information, and the same maintained facts can improve Buffalo Projects and an organization-owned destination.

This is plausible from the current local implementation, not proven in production. The local generated organization snapshot contains 106 job-linked organizations as of 2026-08-24, and `STATE.md` records a larger source-backed Jobs corpus plus one direct organization-side operations signal. ([local organization snapshot](../../apps/web/src/data/job-organizations-snapshot.json), [current evidence and unknowns](../../STATE.md))

## Evidence table

The final column contains implications for Buffalo Projects. Those implications are inferences unless explicitly described as an observed platform behavior.

| Observed pattern | Primary-source evidence | Implication for Buffalo Projects |
| --- | --- | --- |
| Public records can exist before an organization creates an account. | Google lets an authorized representative claim an unverified Business Profile found on Search or Maps. LinkedIn creates Listing Pages that eligible employees can claim. Candid asks a representative to search by organization name or EIN and claim an existing profile. ([Google](https://support.google.com/business/answer/2911778), [LinkedIn](https://www.linkedin.com/help/linkedin/answer/a565267), [Candid](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/claim-your-profile/)) | Make the first action “Find your organization” or “Paste your website,” not “Create an organization.” Preserve the source-derived profile until someone earns authority to manage it. |
| Claiming and verification are different actions. | Google separates add/claim from verification and selects methods based on business type, public information, region, and hours. Apple requires two verification methods, including a business identifier, DNS record, existing Apple relationship, or official document. Candid can instantly verify an organization-domain email or review IRS documents. ([Google](https://support.google.com/business/answer/7107242), [Apple](https://support.apple.com/guide/business/sign-up-and-verify-your-organization-axm402206497/web), [Candid](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/claim-your-profile/)) | Let anyone build and inspect a preview. Require authority verification only before organization-owned publication, source connection, or access management. Offer a manual path for small, virtual, informal, and fiscally sponsored groups that lack a domain or storefront. |
| Existing administrators mediate contested claims. | A verified Google profile routes an ownership request to the current owner. LinkedIn asks current super admins to approve admin requests and uses employment/work-email signals; support can review cases with no active administrator. ([Google](https://support.google.com/business/answer/2911778), [LinkedIn](https://www.linkedin.com/help/linkedin/answer/a569092/request-admin-access-on-a-linkedin-page)) | Never let a new claimant silently replace an existing steward. Notify current stewards, preserve access and revision history during disputes, and provide a human escalation path. |
| Organizations are managed by named people with roles, not shared credentials. | Google requires each owner or manager to use an individual Google Account and limits user-management and deletion to owners. LinkedIn assigns Page roles to real personal profiles and prohibits shared Page credentials. ([Google roles](https://support.google.com/business/answer/3403100), [LinkedIn access](https://www.linkedin.com/help/linkedin/answer/a8045027)) | Give access to named people. Start with a steward role for content and a smaller owner role for people, permissions, and withdrawal. Do not create a shared “organization login.” |
| Delegation can be narrow and revocable. | Apple requires the organization and third-party partner to be verified, lets the organization select features and brands, and supports later removal of access. ([Apple partner access](https://support.apple.com/guide/business/share-access-with-a-third-party-partner-abcb3f4a4f2f/1/web/1)) | A source maintainer, agency, or Buffalo Projects operator should receive only the specific organization, source, view, or workflow permissions needed. “Partner” must not imply account-wide access. |
| Distribution gives organizations a reason to maintain data. | Candid says completed profiles can be shared with 200+ charitable partners. Its seal widget links to the profile and updates after the organization earns a new seal. ([Candid distribution](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/), [Candid 2026 seals](https://candid.org/blogs/candid-2026-seals-of-transparency-made-faster-easier-nonprofits-more-donations/)) | The organization incentive should be “maintain once, use in more places,” not another public profile to promote. A Buffalo Projects embed or saved view should remain linked to the same canonical public records. |
| The public can report a problem without receiving publication authority. | OpenStreetMap Notes accepts reports from registered users and casual visitors, but notes are for specific errors or omissions. A contributor resolves the note after the map changes, and the guidance warns against editing from a note alone. Open Data Buffalo directs a reported error to the named dataset owner. ([OpenStreetMap Notes](https://wiki.openstreetmap.org/wiki/Notes), [Open Data Buffalo FAQ](https://data.buffalony.gov/stories/s/Portal-FAQs/2wp3-43cw/)) | Let anyone suggest “wrong,” “closed,” “missing,” or “out of date” with a source. Route the suggestion to the responsible steward or editorial review instead of publishing it directly. |
| Source and context belong on individual statements. | Wikidata recommends references for statements, supports reference URLs and retrieval dates, and uses qualifiers and ranks to preserve context or multiple values. ([Wikidata sources](https://www.wikidata.org/wiki/Help:Sources/en), [Wikidata statements](https://www.wikidata.org/wiki/Help:Statements/en)) | Do not display one universal “verified organization” badge as if every claim is true. Keep authority, source, review, and freshness states separate, at the record or field level where risk warrants it. |
| Bulk contribution requires more care than a single correction. | OpenStreetMap's import guidelines require compatible rights, a documented plan, deduplication/conflation, local consultation, quality assurance, progress tracking, and a reversion plan. ([OpenStreetMap import guidelines](https://wiki.openstreetmap.org/wiki/Import/Guidelines), [organized editing guidelines](https://osmfoundation.org/w/images/6/62/Organised_Editing_Guidelines.pdf)) | A pasted calendar can enter a review queue. A countywide spreadsheet, partner API, or automated crawl needs a named source owner, rights review, stable identifiers, duplicate handling, QA, and rollback before public publication. |
| A saved map can become a link or an embed with state. | ArcGIS Experience Builder can share an app by URL, QR code, or embed and can preserve active URL parameters. Google Maps Embed uses a configurable URL as an iframe `src`. ArcGIS also exposes saved WebMaps through a stable item ID. ([ArcGIS Share widget](https://doc.arcgis.com/en/experience-builder/latest/configure-widgets/share-widget.htm), [Google Maps Embed](https://developers.google.com/maps/documentation/embed/embedding-map), [ArcGIS WebMap](https://developers.arcgis.com/javascript/latest/references/core/WebMap/)) | Represent a public view as durable configuration: geography, public layers, filters, selected records, title, and attribution. Generate a link and a narrow embed from the same object. Do not fork data into each embed. |
| Distributed content needs an explicit freshness mechanism. | ArcGIS Hub uses last-edit dates to identify stale cached files and supports scheduled updates for public content. Google requires expired jobs to be removed, marked with an expired `validThrough`, or stripped of `JobPosting` markup. Google advises retaining identifying event fields when an event is canceled and changing `eventStatus`. ([ArcGIS updates](https://doc.arcgis.com/en/hub/content/data-download-settings.htm), [Google jobs](https://developers.google.com/search/docs/appearance/structured-data/job-posting), [Google events](https://developers.google.com/search/docs/appearance/structured-data/event)) | Each connected source needs a last-checked time, update method, failure state, and review window. Cancellation, expiration, and closure should be explicit states rather than silent deletion. |
| Existing web standards can remove manual entry. | Schema.org defines `JobPosting` and `Event`. Google documents required fields and owner-page rules for job and event discovery. iCalendar gives each `VEVENT` a persistent `UID`; Atom provides stable entry IDs and update timestamps; RSS provides `guid`, `pubDate`, and source links. ([Schema.org JobPosting](https://schema.org/JobPosting), [Schema.org Event](https://schema.org/Event), [Google jobs](https://developers.google.com/search/docs/appearance/structured-data/job-posting), [Google events](https://developers.google.com/search/docs/appearance/structured-data/event), [iCalendar RFC 5545](https://www.rfc-editor.org/info/rfc5545/), [Atom RFC 4287](https://www.rfc-editor.org/info/rfc4287/), [RSS 2.0](https://www.rssboard.org/rss-specification)) | Before asking an organization to type records, look for JSON-LD, `.ics`, RSS/Atom, a sitemap, or a stable CSV/API. Show what was found and ask the steward to approve mappings and exceptions. Structured markup lowers entry cost; it does not prove authority or accuracy. |
| Buffalo's public institutions already expect accessible, reusable, source-owned information. | Open Data Buffalo describes free, accessible, timely public data as a bridge that supports trust, internal efficiency, and reuse, while retaining safeguards for protected information. Its FAQ routes errors to the dataset owner. ([Open Data Buffalo](https://www.buffalony.gov/1257/Open-Data-Buffalo), [portal FAQ](https://data.buffalony.gov/stories/s/Portal-FAQs/2wp3-43cw/)) | A Buffalo-facing launch should lead with public usefulness, source ownership, correction, and reuse. It should not present organization participation as a marketing listing or a transfer of authority to Buffalo Projects. |
| Regional institutions already describe navigation and coordination as work. | The WNY REDC 2023 plan says the New American workforce ecosystem has “gaps and disconnects” and calls for a mobile one-stop opportunity hub to help people navigate services and supports (pp. 63–68). Invest Buffalo Niagara describes itself as a single point of entry that coordinates more than 150 organizations and provides free, confidential, client-driven help. ([WNY REDC 2023 Strategic Plan](https://regional-institute.buffalo.edu/wp-content/uploads/sites/155/2023/12/WNY-REDC-2023-STRATEGIC-PLAN-_-FINAL_WEB.pdf), [Invest Buffalo Niagara](https://buffaloniagara.org/about-us/)) | The public story can credibly focus on making existing capacity easier to reach and maintain. These institutional statements do not prove Buffalo Projects demand, organization adoption, or permission to represent any partner. |

## What the first public release should contain

### 1. A visible organization front door

Use one public route such as `/organizations`. Its first screen should contain:

- a plain promise: organizations can see what Buffalo Projects already knows, correct it, and use a live public view elsewhere;
- one organization-name or website field;
- a few real, source-backed examples only after those organizations approve their public use;
- a separate link for a group with no website or no existing record; and
- no logo upload, plan selection, business-category wizard, API-key setup, or empty dashboard.

The first query should resolve to one of three honest states:

- **Found:** show the existing organization and its sourced records.
- **Possible match:** show the candidates and ask the person to select, merge, or report a duplicate.
- **Not found:** inspect the submitted website for structured public sources and show a draft before asking the organization to type anything.

This release shape is an inference from the prebuilt-profile patterns above. It fits Buffalo Projects' accepted responsibility boundary: source owners keep authority over what they provide, while Buffalo Projects remains responsible for the truth, privacy, work, and follow-through it promises. ([company responsibility boundary](../../STATE.md))

### 2. One preview, then three outcomes

After the preview, offer ordinary outcomes rather than a product menu:

1. **Keep this current.** Claim stewardship, connect the official careers/calendar/service source, and approve corrections.
2. **Put this on our website.** Save the public view and generate a read-only embed or link with source attribution.
3. **Use this with our staff.** Describe one repeated task. This is a reviewed trial request, not instant access to private data or a general automation builder.

The first release should fully deliver the first outcome and one narrow form of the second. The third can collect a bounded request until Buffalo Projects has one repeatable staff workflow. `STATE.md` records only one organization-side operations signal and explicitly leaves the task, system owner, permitted data, reviewer, and trust evidence unknown. ([current evidence and unknowns](../../STATE.md))

### 3. A claim flow that waits until control matters

The public preview should not require verification. Verification begins when a person asks to publish an official correction, connect an organization source, manage access, or install a verified-host embed.

A practical evidence ladder to test is:

1. existing steward invitation or approval;
2. email on an organization-owned domain;
3. DNS or website ownership proof;
4. a code sent through an official phone or published contact channel;
5. official organization documents or registry identifiers; and
6. manual review with a recorded reason.

No one method fits every Buffalo organization. Google chooses methods based on the entity and public evidence; Apple asks for two methods; Candid provides a document fallback when an organization email is unavailable. ([Google](https://support.google.com/business/answer/7107242), [Apple](https://support.apple.com/guide/business/sign-up-and-verify-your-organization-axm402206497/web), [Candid](https://candid.org/claim-nonprofit-profile/how-to-earn-a-candid-seal-of-transparency/claim-your-profile/))

### 4. Source connection before manual data entry

After authority is established, ask what already owns the facts: canonical web pages and JSON-LD; a careers or applicant-tracking feed; an event calendar or `.ics` feed; RSS or Atom; or a public spreadsheet, CSV, API, or open-data catalog. Accept a forwarded notice when no durable source exists.

Buffalo Projects should show the proposed records, source URL, retrieved time, stable identifier, fields it could not resolve, and likely duplicates. The steward approves the mapping; later source changes can prepare updates for automatic or human-reviewed publication according to risk.

This is an inference from syndication standards and import governance. A syntactically valid feed is evidence of a source, not evidence that the claimant is authorized or every fact is accurate. Google also says valid structured data does not guarantee enhanced search display. ([Google structured-data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies))

### 5. A dedicated, public-safe embed

Do not frame the current full application. Production configuration currently applies `frame-ancestors 'none'` and `X-Frame-Options: DENY`; those are clickjacking protections, and the current project context says not to weaken them for an organization experiment. ([Next.js security headers](../../apps/web/next.config.mjs), [current risk boundary](../../STATE.md))

If the embed hypothesis is accepted, create a separate read-only embed surface with:

- only public-safe records;
- no account, private Project, staff, token, or owner state;
- an explicit set of allowed fields and actions;
- source links and a visible “Updated” or “Needs confirmation” state;
- accessible list behavior when the map is unavailable;
- a link to the full public view;
- a correction path;
- a host or origin policy that can be revoked without changing the public source record; and
- privacy-preserving aggregate measurement that does not expose individual searches to the host organization.

Google's recommended iframe referrer policy sends only the host's base domain so key restrictions can work without disclosing the page path. ArcGIS applies sandbox restrictions to untrusted embedded domains. Those mechanisms are examples, not a complete Buffalo Projects embed security design. ([Google Maps Embed](https://developers.google.com/maps/documentation/embed/embedding-map), [ArcGIS Embed widget](https://doc.arcgis.com/en/experience-builder/11.5/configure-widgets/embed-widget.htm))

## Public launch sequence

### Before the announcement

1. Select a small, varied set of organizations already represented by source-backed Jobs or Events. Do not call them partners without agreement.
2. Prepare a private sourced preview for each: identity, existing records, official source links, freshness, and unresolved conflicts.
3. Ask each organization for one named steward and one useful outcome: a corrected source, a maintained public view, or a live embed.
4. Verify authority and publish only the agreed facts and surfaces.
5. Do not announce until at least one complete path works on a real organization-owned destination and the public correction/withdrawal path works.

The exact number of seed organizations is an operating choice, not a research finding. The completion criterion matters more: a member of the public can see current information, reach the source-owned next action, and understand who owns the fact.

### The public moment

Lead with one visible change:

> An organization can now find what Buffalo Projects already knows about it, keep the source current, and put the live result on its own website.

Show the 15-second demonstration. Then publish:

- the organization front door;
- the first approved organization-owned examples;
- a short explanation of source, freshness, correction, and authority states;
- the exact public records and source types supported at launch;
- what the embed can and cannot contain;
- the staff-workflow trial boundary; and
- a public changelog or status note for corrections, incidents, and supported sources.

Do not lead with “platform,” “ecosystem,” “AI,” “verified organizations,” “one source of truth,” or “partnership network.” The primary sources support concrete claim, update, distribution, and stewardship mechanics. They do not support a claim that Buffalo Projects now represents all Buffalo organizations, validates service quality, guarantees search placement, or coordinates the regional ecosystem.

### The distribution loop

The intended loop is:

```text
Buffalo Projects discovers public source material
                        ↓
An organization sees a useful prebuilt preview
                        ↓
A verified steward connects or corrects the source
                        ↓
The same public records improve the Map and a saved view/embed
                        ↓
People use the view and reach the organization-owned action
                        ↓
Corrections, freshness signals, and new source owners improve the next result
```

Every embed should retain unobtrusive source attribution, a correction path, and a route to create another saved public view. The host organization keeps its name, destination, rules, and relationship with the person. Buffalo Projects gains distribution only by making the maintained information more useful.

This loop is a hypothesis. Candid, ArcGIS, Google, OpenStreetMap, and Wikidata establish that its component mechanics work elsewhere; they do not establish that Buffalo organizations will connect sources, install embeds, or keep records current.

## What to measure in the first release

Measure whether the old work disappears:

- time from search or pasted website to a correct, useful preview;
- claim completion, disputes, and manual-review time;
- connected authoritative sources and time from source change to public update;
- records accepted, corrected, rejected, expired, canceled, or merged;
- saved views and embeds live on organization-owned sites;
- aggregate public opens, source-owned action clicks, and correction-resolution time; and
- staff requests that name a task, system owner, permitted data, reviewer, and outcome.

Do not use profile completion, account creation, organization count, or embed-code generation alone as proof of value. The next proof is that the information is more current, reaches people in a useful place, and leads to a source-owned action without creating a second maintenance burden.

## Trust and abuse boundaries

### Authority is not truth

A successful claim proves that a named person may act for an organization under a recorded method. It does not prove that every submitted field is accurate, current, complete, lawful, high quality, or endorsed by Buffalo Projects. Keep discovery, steward authority, fact source, Buffalo Projects review, freshness, dispute, expiration, cancellation, closure, and withdrawal as separate states.

### Public contribution is not direct publication

Anyone may report a missing or wrong public fact. New organizations, high-risk changes, conflicting sources, bulk imports, and eligibility/fee claims should remain pending until a source or reviewer resolves them. A low-risk typo on an organization-owned page can move faster than a change to eligibility, cost, application status, or physical accessibility.

### Claims must be reversible and contestable

Use named stewards, current-steward notification, role separation, an audit log, transfer and removal paths, cooling-off for destructive control changes, and manual escalation. Preserve the previous source and value during a dispute. Do not expose current steward emails or identity to a claimant.

### Source ingestion needs rights and operational control

Before a bulk import or continuing crawl, record the source owner, use rights, retrieval method, stable identifiers, expected cadence, duplicate strategy, field mapping, failure behavior, review owner, and rollback. Do not treat “publicly accessible” as equivalent to “licensed for unrestricted republication.” OpenStreetMap's import rules make that distinction explicit. ([OpenStreetMap import guidelines](https://wiki.openstreetmap.org/wiki/Import/Guidelines))

### Embeds are public output, not an access shortcut

An iframe or saved public view must never expose Firebase UIDs, private Projects, access tokens, raw work events, staff context, individual searches, or organization-only operational data. A host must not gain ranking control, private demand data, or authority over other organizations merely by installing an embed. These constraints follow the project's accepted privacy and responsibility boundaries. ([company boundaries](../../STATE.md), [repository instructions](../../AGENTS.md))

### Staff workflows stay bounded

Each trial needs one named task, operator, system of record, minimum data set, evidence shown to the reviewer, consequential human decision, allowed action, correction path, audit record, and stop condition. Public organization verification must not silently authorize private system access.

## Open unknowns

1. Which first organization type creates the strongest public result: employers, event hosts, service organizations, schools, civic agencies, or organizations already spanning several of those records?
2. How many local organization websites expose usable Schema.org, iCalendar, RSS/Atom, sitemap, or API data today? A sample audit is needed before choosing the first supported source types.
3. What motivates a steward to return after the first correction? Wider distribution is credible from other platforms but unproved for Buffalo Projects.
4. Should anyone be allowed to embed any saved public view, or should the first release limit embeds to verified hosts and organization-scoped views?
5. What view configuration belongs to the host, and what must remain controlled by Buffalo Projects to preserve neutral ranking, source visibility, and privacy?
6. Which authority fallback works for neighborhood groups, fiscally sponsored projects, chapters, informal collectives, and organizations without a domain email or public office?
7. Who reviews disputes, source conflicts, bulk imports, and sensitive changes; what update cadence and response time can Buffalo Projects sustain?
8. What exact organization-owned system does the first staff workflow need to fit, and what information may cross that boundary?
9. Can Buffalo Projects prove that a person reached a useful organization-owned action without exposing individual search behavior to the organization?

## Decision frontier

The research supports a public front door built around **prebuilt proof, verified stewardship, connected sources, and portable public views**. It does not decide whether this becomes the next Buffalo Projects release, which organizations should seed it, or whether public embeds and staff workflows belong in the same launch.

The consequential choice is whether the first release promises only:

> Find and keep your organization's public information current.

or the larger result:

> Keep it current once, then use the live result on Buffalo Projects and your own site.

The second is more likely to create the requested public wow and a distribution loop. It also requires a real dedicated embed surface, stronger source synchronization, host controls, and proof on an organization-owned website before announcement.
