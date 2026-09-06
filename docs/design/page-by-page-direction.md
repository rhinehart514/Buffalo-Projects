# Page-by-page release direction

September 6, 2026. Proposed design specification following the agreed [research](product-redesign-research.md). This determines what to design; it does not claim these layouts are implemented or psychologically validated.

## The feeling

“There is more happening here than I realized. Something here is for me. I can bring something of my own.”

Make the immediate interaction obvious while leaving the breadth of Buffalo Projects open to discovery. A Space can reveal an event, an organization can reveal an opening, a shared Project can reveal someone's larger body of work. That is where curiosity belongs. Keep the company larger than a job board through the range and quality of real things people encounter.

Use psychological approaches as testable design hypotheses:

- **Recognition:** concrete places, dates, work and human authorship help someone locate themselves in the experience. Never claim a personalized fit we have not established.
- **Anticipation:** show the next real date or a genuine, dated announcement. “This Thursday” can create urgency because the event actually happens then. Do not invent countdowns, capacity, popularity or people watching.
- **Curiosity:** give enough substance to make a related object worth opening. A specific project title and excerpt beat “Something big is coming.” Disclose eligibility, costs and consequences before commitment.
- **Agency and ownership:** let someone create, preview and choose what to share. The work becomes theirs before we ask them to promote it.
- **Belonging:** welcome unfinished work and varied local interests through actual examples and content. Avoid exclusive insider language or fabricated social proof.
- **Continuity:** restore a search, selection or draft; make the next move easier on return. No streaks, guilt, forced alerts or attention metrics.

FOMO is appropriate around a real event or deadline. Profiles, private work, account recovery and permission decisions should feel calm. Ambiguity belongs to what the company might make possible next, not to what the current button does.

## Composition rules

Public discovery keeps the warm field, Buffalo mark, strong type and blue actions. Private work can keep its quieter workspace material. Use one expressive focal point per page: geography, a place photograph, an event cover, a person's authored work or a clear document. Missing imagery produces an intentional typographic layout, not stock photography.

Desktop discovery uses a roughly 360–440px results region beside the map; a selected result expands without losing place. Public detail pages use a measured 1100–1200px frame with approximately two-thirds content and one-third decision facts where that helps. Reading uses a roughly 65-character prose measure. These are starting proportions to test, not universal component widths.

On phones, recompose into a single primary surface. Keep selection and return context; put a necessary action after the decision facts, with a sticky action only on pages where it remains useful and does not obscure content. Editors move section navigation into a compact selector; avoid squeezing a desktop sidebar into icon-only navigation. Motion explains selection, expansion or successful change and remains interruptible with reduced-motion equivalents.

Global public navigation stays Explore, Spaces, Organizations and You. Personal destinations stay Your work, Your profile and Settings; Manage is available to enter resource operations. No People directory. Jobs and Events remain distinct views of the shared Map, not competing products with separate discovery engines.

## Public discovery and participation

| Page | What it will look like, in reading order | Action and intended feeling | Rebuild or collapse |
| --- | --- | --- | --- |
| `/` | Map fills the field. Compact search and layer choice; readable results with the few facts that distinguish them; selected object has a clear preview. An informative selection should carry more visual weight than controls. | Open a relevant result; save locally. “I didn't know this was here.” | Reshape the map frame and phone transition as needed; collapse floating control piles. No new marketing hero over the map. |
| `/jobs` | Same Map, Jobs selected. Rows lead with role, employer, location and supplied terms. Filters reflect available data. | Inspect a role, then apply at its source. “There are specific possibilities for me.” | Keep shared discovery state and consolidate duplicate search/filter UI. |
| `/events` | Same Map, Events selected. Date and time lead the list; group by meaningful dates when ordering permits; cover thumbnails only when available. | Open an event. “I could do this soon.” | Rebuild row hierarchy for time; do not present Events as job-shaped records. |
| `/jobs/[jobId]` | Employer identity; prominent role; terms and location; source action; readable description; related employer context; source/freshness detail. Desktop decision rail, phone facts followed by action. | “View application” or the precise source action. | Rebuild decision hierarchy; collapse repeated summaries. No application-success claim after outbound navigation. |
| `/events/[eventId]` | Cover or strong typographic opener; event name; date/time/location; host; source registration action; description; venue context and related activity. | “View registration.” Anticipation comes from the actual date. | Rebuild around the invitation, borrowing Luma's fact/action proximity. No invented attendee count. |
| `/jobs/employer/[employer]` | Employer heading and relevant identity; current openings as a measured list; direct route back into Map. | Choose a role with context already understood. | Share collection composition, remove repeated generic job-search introductions. |
| `/jobs/location/[location]` | Location title and geographic scope; openings; optional map context using supported geography. | Find an opening in the chosen area. | Reuse collection composition; do not manufacture exact place coordinates. |
| `/jobs/sector/[sector]` | Sector heading; concise scope; openings with employer and terms visible. | Find a relevant role without re-entering filters. | Reuse collection composition with sector-specific introduction. |
| `/spaces` | Editorial place index: strong title and concise invitation, real place images where available, generous rows with what is possible and access/status. Sparse inventory stays sparse and well composed. | Open a place. “I could use this.” | Rebuild from generic directory toward place discovery; avoid an empty-looking multi-column card grid. |
| `/spaces/[slug]` | Actual place image or identity; what someone can do; access conditions and operator; next action; concrete capabilities; connected events; location and source details. | Visit the operator or use an existing supported participation path. | Rebuild around usefulness and access; collapse separate repeated capability/description regions. |
| `/spaces/469-franklin` | Distinctive authored place presentation; actual status prominent; purpose and operator-approved details; dated updates only if supplied; genuine operator destination. | Explore the operator's site or existing interest path, whichever is actually available. “I want to see what develops here.” | Keep a bespoke composition within shared typography. Planning remains visibly planning; no fake launch date or waitlist. |
| `/organizations` | Searchable editorial index. Identity, concise purpose, location and useful connection facts when available. Rows emphasize what makes each organization worth opening. | Open an organization. | Collapse logo-wall treatment and repeated metadata; retain fast scanning. |
| `/organizations/[slug]` | Identity and authored/source description; useful openings, events and Spaces arranged by actual content; website; compact provenance and correction links. | Continue into a useful connected object or official website. “These things connect.” | Rebuild content ordering; omit empty public sections instead of displaying dashboard zeros. |
| `/cohorts/[slug]` | Shared purpose, host, current public status, approved summary and any genuinely available next step. | Understand what this group is doing. | Focused editorial page; no inferred admission path, private roster or meeting details. |
| `/open-cohort` | Specific offer and current status; who it is for; what registering interest means; short form beside or immediately after the invitation; exact receipt after submission. | Register interest. “My unfinished idea could belong here.” | Collapse repeated manifesto copy and form preamble. Interest remains distinct from acceptance. |

## Personal work and identity

| Page | What it will look like, in reading order | Action and intended feeling | Rebuild or collapse |
| --- | --- | --- | --- |
| `/app` | Your work heading; most recently continued Project given a clear continuation; remaining Projects as readable authored entries; creation action. Empty state gives a short invitation and usable creation form. | Continue or create. “I have a place to move this forward.” | Rebuild dashboard-like framing; remove empty statistics and duplicate creation affordances. |
| `/app/projects/new` | Keep the existing redirect to the inline creation flow. Ask for the smallest useful start using supported fields; optional detail follows. | Create a private Project and arrive in it. | No separate creation page or multi-step questionnaire unless necessary. |
| `/app/[projectId]` | Project title and real content dominate. Contextual edit controls; resources and existing supporting areas beside/below; save state close to edits; sharing separated from saving. | Make one useful change and continue. | Rebuild layout around the work; no AI-chat shell, invented task system or unimplemented local matching. |
| `/app/profile` | Identity editor with compact photo change, name, introduction and existing supported fields. Public presentation preview nearby on desktop, reachable directly on phone. Sharing status and action are explicit. | Make a profile feel like oneself; choose whether to share. | Collapse duplicated Profile headings; move account/security fields to Settings. |
| `/app/profile-preview` | The actual public composition plus a small owner-only bar stating preview/privacy and a return-to-edit action. | Inspect exactly what would be shared. | Reuse public rendering; eliminate a separately designed preview approximation. |
| `/b/[handle]` | Authored identity and introduction; chosen work as generous entries with real images/content when supplied; owner-supplied links. Strong typography also works for one short Project. | Explore the person's work or their chosen contact destination. “Someone like me is making things here.” | Rebuild portfolio composition; no popularity badges, completion percentage or People directory. |
| `/b/[handle]/[project]` | Project title, authorship, actual shared work and resources; contextual return to owner; existing allowed actions only. | Read, inspect and share the work. | Rebuild document presentation; no private activity leakage or invented collaboration invitation. |
| `/app/settings` | Account, security/privacy and supported connections in clear sections; local feedback; destructive actions separated at the end. Profile appears as a destination, not a duplicated editor. | Make a change with confidence. | Collapse redundant identity editing; use plain section links unless content volume earns nesting. |

## Entry, authority and operations

| Page | What it will look like, in reading order | Action and intended feeling | Rebuild or collapse |
| --- | --- | --- | --- |
| `/join` | Short contextual entry explaining the work being continued; minimum account/profile fields for the actual actor; clear alternative sign-in path. | Continue the intended action. | Collapse redundant onboarding; preserve destination and entered work. |
| `/signin` | Small focused form, recognizable Buffalo identity, recovery and return context. | Sign in and return. | No marketing split-screen or pressure copy. |
| `/signup` | Same entry composition as Join; preserve existing route semantics until verified consolidation. | Create account for a concrete continuation. | Consolidate visual/form ownership, not blindly redirect distinct behavior. |
| `/linkedin-complete` | Explain the remaining required information; compact completion form; success returns to intent. | Finish entry. | Hide integration machinery; no repeated profile interview. |
| `/invite/[token]` | Resource, inviter information allowed for display, role/consequence, accept action and explicit invalid states. | Join only after understanding access. | Focused task page; no urgency without an actual expiry. |
| `/organizations/[slug]/claim` | Organization identity; what authority is being requested; necessary evidence/fields; expected next step; receipt. | Request control. | Remove sales copy and keep authorization distinct from a public edit suggestion. |
| `/organizations/[slug]/corrections` | Organization context, correction field, supporting source where supported, submit and receipt. | Improve a specific fact. | Compact contextual form; do not force an ownership claim. |
| `/manage` | Resource list grouped only where useful, with identity, type and actor's access/status; one clear open action per resource. No-access state explains the actual available path. | Find what I control. | Collapse dashboard metrics and duplicate management home sections. |
| `/manage/organizations/[id]` | Resource header and role; section navigation; editable content; connected information where supported; persistent but quiet dirty/save state; preview and explicit publish action. | Edit with confidence about public effects. | Rebuild long forms into sections; retain private-save/publication distinction. |
| `/manage/spaces/[spaceId]` | Same editor grammar, with place identity, access facts and supported operator fields prioritized; faithful public preview. | Make the place's offer accurate and inviting. | Share editing composition, not organization-specific fields. |
| `/manage/cohorts` | Legible cohort index with current states and existing management actions. | Open the relevant group. | Align with Manage resource lists; retain route as a focused view. |
| `/manage/cohorts/[cohortId]` | Purpose/status and editing sections; membership/invitation controls only for permitted actors; public summary preview clearly distinct from private operations. | Operate the group without leaking private detail. | Rebuild hierarchy; avoid mixing public preview with a private roster. |
| `/manage/cohorts/[cohortId]/invitations/[invitationId]` | Specific invitation and role, current status, expiry if real, permitted action and receipt. | Understand and complete the invitation task. | Shared focused-task layout; preserve exact actor semantics. |
| `/vouch/[token]` | Person/work context allowed by the token, what is being witnessed, focused response and receipt. | Give an accurate account. | No endorsement pressure, score theater or preselected praise. |
| `/admin` | Dense operational navigation and readable tables/detail panels; visible actor authority; scoped actions and confirmations. | Find and act on the correct record. | Preserve density while consolidating repetitive control and feedback patterns. |
| `/cli/login` | Requested authorization, account, scope and clear approve/reject choices; terminal-return instruction after success. | Authorize knowingly. | Focused authorization page, no promotional content. |

## Reading pages

| Page | Specific composition | Continuation |
| --- | --- | --- |
| `/about` | Strong editorial opening in Buffalo Projects' own voice; actual released work as concrete examples; ambition expressed through what is being built; concise founder/company context. | Open an actual release. Curiosity about future work comes from demonstrated range, not a wall of promises. |
| `/guides/buffalo-jobs` | Direct answer first; practical sections and grounded examples; readable source links. | Open the relevant jobs view. |
| `/guides/learn-ai-buffalo` | Explain actual learning routes; useful distinctions and supported local resources. | Open a relevant real resource or event. |
| `/guides/ai-events-buffalo` | Useful event-finding guidance; distinguish dated examples from current listings. | Open Events. |
| `/guides/wny-ai-resources` | Scannable resource sections with what each is useful for and clear links. | Visit the relevant source. |
| `/reports/buffalo-jobs-august-2026` | Dated editorial report; findings first; legible charts/tables and methodology; source notes. | Explore current openings, explicitly distinct from the report's dated snapshot. |
| `/methodology/jobs-and-events` | Clear explanation of collection, freshness, limitations and correction; concise headings and examples. | Return to discovery or correct a record. |
| `/legal/privacy` | Plain reading layout, contents links when useful, accurate dates and policy text. | Find the relevant privacy/contact path. No emotional persuasion. |
| `/legal/terms` | Same legal reading geometry, clear section hierarchy. | Understand terms. No curiosity mechanics. |
| `/developers` | Working entry point and concrete example first; supported integrations, setup and technical reference after. | Complete a real supported developer action. No decorative terminal or speculative API. |

## Compatibility and surfaces without a dedicated page

`/field` remains a redirect to the Map. The six studies—`/design/frontier-lab`, `/design/layout-lab`, `/design/layout-lab/city-field`, `/design/layout-lab/living-score`, `/design/layout-lab/object-theater`, `/design/network-launch`—remain internal reference surfaces, not release navigation or extra products.

Map saved state uses the same result language with a clear return to discovery. Search with no results retains the query and offers a useful reset. Loading preserves page geometry; errors retain entered work and a retry. Unavailable public content has a clear return path without disclosing private existence. Recovery and expired-session flows preserve intent where safe.

Organization, Space and Cohort embeds use compact versions of public identity/content with origin and a clear link. Profile/Project social images emphasize chosen public content and authorship. Emails state the actual event and next action; confirmation is not an opportunity to invent urgency. Consent, install presentation and the MCP profile card share the same restrained identity and privacy rules.

## What we will use

Use the accepted research's linked references: Airbnb for spatial continuity, Luma for event invitation/receipt hierarchy, Linear for document-first work, Notion's creator profile for authored identity, and Webflow/ChatGPT for personal navigation and editing hierarchy. These are composition references, not templates to reproduce wholesale.

Keep owned Base UI controls and tokens. Adapt the inspected 21st compact image-upload pattern into the existing persistence flow. Do not install the inspected hover-strip gallery. Keep settings-sidebar candidates provisional until a full editor demonstrates the need. Page rebuilds should produce a small family of reusable compositions: discovery frame, collection list, participation detail, authored profile/document, sectioned editor, focused task and reading page.

## Acceptance

Review each proposed page with real sparse and long content at desktop and phone widths. For every main journey, ask someone what is available, whether it fits them, what happens next and what they would return for. Observe completion rather than infer effectiveness from a psychological label. A successful visual direction must also pass the route audit's privacy, keyboard, reduced-motion, loading/error and persisted-outcome checks.

This specification covers the 56 page entries in the existing audit inventory, including compatibility and study pages. It introduces no new route family or People directory. Layout decisions are proposed; extra data, new participation behavior or new matching capabilities require their own explicit implementation scope.
