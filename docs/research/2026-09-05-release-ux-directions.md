# Release-wide UX direction study

Status: proposal for Jacob's review, September 5, 2026. This is not an adopted architecture decision or a shipped-capability statement. The latest conversation supplies intended direction. Current source supplies implementation evidence.

## Product promise

Explore something useful immediately. Find a way to participate. Bring something you want to do and keep moving toward making it happen.

Buffalo Projects should become more capable over successive releases. Its software can eventually understand an intention, find relevant possibilities, assemble a practical path, and help carry out authorized work. Each capability release must earn its place through an observable improvement in what people can accomplish. Internal model names and agent activity do not need to become navigation.

Organizations retain control of their information, rules, websites, and commitments. Spaces provide a place where activity, people, resources, and participation can meet. A Space is not a mandatory container for every future Buffalo product.

## Observed problem

The current Organization directory asks people to search “source-backed records,” describes “Reviewed identity” and “Provisional identity,” and offers “Open record.” Manage uses cues such as “Review live record” and “Review operator request.” These describe implementation and lifecycle before helping a visitor or operator decide what to do.

Source inspected: `apps/web/src` OrganizationIndex and ManageScreen components, current app route inventory, and `.21st/design.json`. Inspection does not establish live deployment, customer demand, or visual quality in a browser.

## Three directions

| Direction | First use | Composition and navigation | Best use | Main risk |
| --- | --- | --- | --- | --- |
| Open city | See worthwhile activity before typing or signing in | Open editorial hierarchy, a prominent local feature, connected lists, familiar destinations | Broad public discovery and sharing | Curation can overwhelm useful coverage; test relevance with actual inventory |
| Connected view | Choose a result and understand its context in place | Compact search, list and selected detail together, persistent browsing context | Comparing places, events, or openings | Dense context can demand too much attention on first arrival |
| Personal guide | Express something you want to do, then develop it | Large intention entry, useful examples, private work alongside saved possibilities | Repeat use and high-intent visitors | An input promises understanding and useful follow-through that must actually work |

Recommendation: Open city is the release foundation. Use Connected view for searches and comparisons. Keep an obvious route to bring an idea, with a truthful private draft and supported next actions. Promote Personal guide only after real-use evidence supports the promise. These are different entry and interaction models, not themes to rotate arbitrarily across routes.

Local study: `/tmp/buffalo-release-ux/index.html`, served at `http://localhost:3020`. All organizations, spaces, events, and openings in the study are fictional. Save, draft, and publication interactions are local simulations. The study uses system typography as a layout approximation; final implementation must use the owned type and component system.

## Whole-release structure

| Existing family | Proposed experience | Collapse or remove | Boundary to preserve |
| --- | --- | --- | --- |
| `/`, `/field` | Explore: useful activity and places, relevant search, obvious next actions; map when location helps a decision | Competing public home compositions; repeated introductory claims | Keep deep links and meaningful map behavior; route consolidation requires a decision |
| `/events`, `/jobs`, collection routes | Direct category entry with shared search/filter grammar and meaningful domain fields | Separate visual systems and repetitive framing | Jobs retain terms and source application; events retain time, location, and organizer |
| `/events/[eventId]`, `/jobs/[jobId]` | Explain the opportunity, requirements, source, and next action; connect related space or organization | Repeated metadata panels; dead-end detail pages | No inferred eligibility, availability, or acceptance |
| `/spaces`, Space detail, `/spaces/469-franklin` | Show what someone can do, access conditions, current activity, and operator destination | Directory-like detail pages and duplicated Space templates | 469 facts remain operator-owned; planned offerings must remain clearly planned |
| `/organizations`, Organization detail | Show the organization, relevant activity and places, and supported ways to engage | Public identity-review terminology as primary content | Retain useful attribution and correction routes; operator control is explicit |
| Organization claims and corrections | Contextual actions from the organization; short forms with a clear outcome | Extra navigation destinations for occasional tasks | Claiming does not automatically confer authority; submitting is not approval |
| `/open-cohort`, `/cohorts/[slug]` | A specific participation offer with dates, expectations, organizer, and next action | Repeated global onboarding explanations | Registration consent and cohort eligibility remain specific |
| `/app`, project creation/detail | Personal continuity: resume a project, keep useful context, see a supported next step | Competing personal landing pages and redundant creation funnels | Project work private by default; proposed saved discovery needs a defined storage contract |
| `/b/[handle]`, public Project, profile preview | Intentional public presentation with a clear owner and shared work | Parallel preview and public rendering logic | Explicit publication; private drafts never leak through previews or search |
| `/manage`, resource editors | Choose the resource, edit useful public information, preview, explicitly publish | Separate editor conventions; scattered status/control boxes | Organization, Space, and Cohort remain distinct resources with real grants |
| Invitations, resource access | Explain who invited you, to what, with which capabilities; accept or decline | Authority jargon and duplicate account setup steps | Authentication is not authorization; expired/revoked invitations fail safely |
| Sign-in, sign-up, join, completion | Ask for identity when needed; return to the original action | Repeated onboarding and lost return destinations | Preserve consent, account linking, and existing safe creation defaults |
| Settings | Personal information, privacy, account controls, and relevant preferences | Organization operations mixed into personal account settings | Account is not Organization; deletion and visibility safeguards remain |
| About, guides, methodology, reports, legal, developers | Coherent readable supporting pages reached where relevant | Repeated promotional modules; unnecessary primary navigation | Preserve substantive content, legal meaning, published adapter contracts, and SEO |
| Admin, CLI login, machine routes | Functional specialist surfaces with consistent basics | Only redundant presentation | These are not new consumer navigation; preserve operational/API contracts |
| Design labs | Internal review inventory for the release | Public ambiguity about prototypes | Keep experiments separate from public product claims |

The visual study covers representative journeys, not every production page. Every family above belongs in implementation and design audit scope.

## The journey that should hold the product together

1. Arrive from a shared event, Space, organization, job, or the home page. Get useful specifics without account setup.
2. Understand the opportunity and its source. See one appropriate primary action, plus relevant connections.
3. Follow the organizer's participation route. Buffalo must distinguish leaving for a source website from completing participation.
4. If the visitor brings their own intention, help them make a private, editable description and connect relevant possibilities. Do not imply a booking, introduction, match, or plan exists until it does.
5. Return to the Project or saved context with a useful continuation. A return visit must preserve enough state to avoid starting over.
6. Give an organization a useful public presence it can control and link from its own site. It can contribute distribution because its page actually helps its audience.

## Present, proposed, and future

**Local foundation observed in the prior integration:** Organization and Space publication/control, source-linked discovery, resource management, invitation boundaries, and connected public reads. The prior integration was pushed; this study does not independently verify production deployment.

**Release proposals requiring implementation and verification:** coherent search/detail behavior; useful public language; personal continuity across discovery and Projects; consistent operator editing/preview/publication; unified typography, spacing, interaction and state treatment across all route families. Saving and intention handling in the study are proposals, not a shipped audit.

**Future hypotheses:** grounded matching from open-ended intentions; a practical plan assembled from actual constraints; authorized coordination; organization-system integration such as Lightcast; reusable Buffalo software that improves results across use cases. Do not add these to public copy or permanent navigation until usefulness, authority, and delivery are demonstrated. New domain objects and integration I/O follow the repository's product/ADR process.

## Foundation and production work

- Choose the entry model, primary navigation, and page hierarchy before changing shared components.
- Inventory rendered routes and state variants against the table above. Reuse owned tokens and primitives; revise shared semantics only where the selected design requires it.
- Establish page compositions for discovery, detail, personal work, operator editing, forms, and reading. Avoid a universal card container.
- Preserve meaningful filters, back position, return destinations, and keyboard focus across transitions. Narrow layouts must preserve the same decisions with sequential content.
- Define the actual contracts for saved context and intention handling before presenting working persistence. Keep data private by default and avoid adding new domain nouns implicitly.
- Consolidate operator forms around clear field meaning, private save, accurate public preview, explicit publication, and visible confirmation. Retain resource-specific grants and validation.
- Review all support pages, auth flows, emails touched by the journeys, metadata and public machine descriptions for consistency with actual behavior.
- Ship only after production build, applicable repository checks, and real desktop/narrow browser journeys. Trust-boundary changes require deep checks and the affected rules suite.

## Evidence required before claiming the promise

First-use test: give a visitor an actual intention and no walkthrough. Can they find a relevant real opportunity, explain why it fits, and correctly identify the next action? Record where they stop or misunderstand. Compare Open city and Connected view using the same inventory.

Continuity test: have someone return later to a real Project or saved opportunity. Can they resume without rebuilding context? Look for voluntary repeat use; a completed moderated task is insufficient demand evidence.

Operator test: have an authorized operator update a real draft, preview it, publish within their authority, and withdraw it. Verify public state, source destination, permission denial, and invalid form recovery. A preview screenshot is insufficient.

Distribution test: an organization chooses to link its Buffalo page from a channel it already owns because the page helps visitors. Measure arrivals and useful next actions, with appropriate privacy. Do not count a click to an external organizer as attendance, application completion, or a successful outcome.

Economics test for future intelligent assistance: record model/tool cost, latency, correction effort, and successful user outcomes per completed intention. No cost or scale claim follows from this visual study. Pricing remains unresolved until customer benefit and willingness to pay are tested.

## Research receipt and limits

21st CLI searches succeeded with current project context. Relevant catalog metadata: Interactive List (`https://21st.dev/@ravikatiyar162/components/interactive-list`) and Inline Edit (`https://21st.dev/@0xUrvish/components/inline-edit`). These informed the list and contextual-editing exploration at the pattern level. No catalog code was installed; this is not a review of their implementation or accessibility. Search also returned decorative landing/bento patterns that did not fit the task.

Mobbin web flow search returned MCP internal error `-32603`; no Mobbin flow evidence was available. This proposal does not claim competitive validation or current frontier capability research. The future hypotheses need separate technical probes with measured outcomes.

## Prototype verification

Playwright using installed Chrome passed 46 combinations/checks across three directions, seven representative surfaces, desktop (1440 px), narrow (390 px), and four exceptional-state examples. No horizontal overflow or JavaScript page errors were found. Private draft continuity and the simulated preview/publication sequence passed. Desktop and narrow Open city screenshots were visually inspected. Escape dismissal of the native dialog was exercised; this is not a complete accessibility audit.

The bundled Playwright browser was missing; the run used installed Chrome successfully. No production application code changed, and repository release checks were not rerun for this standalone design study.

Durable prototype: `docs/research/artifacts/release-ux-2026-09-05/index.html`. To reopen independently: `python3 -m http.server 3020 --bind 127.0.0.1 --directory docs/research/artifacts/release-ux-2026-09-05`.
