# Whole-Product IA Research Brief — Buffalo Projects

Context doc for a generation agent. Tight by design. This is the synthesized
input for any whole-product IA redesign. The decided heads (MISSION.md re-centered
2026-06-15, POSITIONING.md, structure.md, docs/design/inside-ia-record-is-the-app.md)
constrain everything below; where DESIGN.md conflicts it is stale, not authority.

---

## 1. Current whole-product IA + top cross-surface defects

**Current shape (three competing organizing logics layered on each other):**
- **Public/GTM** is organized by AUDIENCE-as-section, not by the object model. Nav = three persona doors (`/` "For builders", `/developers`, `/agents`). The RECORD (`/b/[handle]`) — the home object — has NO front door; reachable only by a handed link or one buried 13px demo link on the landing. `/mentors` is explicitly excluded from nav and footer. `/targets` + `/events` (opportunity routing) sit in a deliberately "severed" `(gtm)` group with no nav, no footer, no path back — yet are top-level browse destinations.
- **Authenticated inside** is PROJECT-centric, not record-centric. The nav shell hard-codes "Workspace > Projects (recent list)"; the layout comment names "the project workspace as the center of gravity." The RECORD is demoted to a header band (`RecordHero`) + outbound "View your page" links. Tend-mode (`/app`) and read-mode (`/b/[handle]`) are two separate pages stitched by a `VT_RECORD` morph, not one surface. `/app/projects/new` is a pure 307 redirect to a modal. Identity + Sources (the literal "fills itself" mechanism) are buried under Settings.
- **Agent surface** (~23 MCP tools, CLI, JSON twin) is organized by VERB + raw storage noun. There is NO `get_record` tool — the home object is unreachable as a named tool. The JSON twin (`/b/[handle]/json`) is the ONE place the model is whole and well-typed (`profile > projects > workLog`), but its vocabulary mirrors nowhere in the MCP names. CLI `buffalo record` means a throwaway local scan-preview — the opposite of the home object's name.

**Top cross-surface defects (ranked):**
1. **The home object has no front door.** The RECORD — which the mission says must be "undeniable before the collective view" — is the least navigable surface on the site. Zero information scent anywhere. No index, directory, search, or nav entry to any builder.
2. **Two-homes defect.** The page you SEND (`/b/[handle]`) is not the surface you LIVE IN (`/app`). They are separate layouts with separate rules. The "record IS the app" decision kills this; DESIGN.md still documents them as two surfaces.
3. **IA is split by audience-door, which orphans the strategically central surfaces and over-elevates the demoted one.** Opportunity routing is a top-level browse destination (mission demotes it downstream); the record and vouch explainer have no entry at all. The IA encodes a positioning the mission already rejected.
4. **One concept keeps rendering as 2–3 sibling pages with no division of labor.** `/agents` vs `/developers` (both teach the machine-readable record); `/targets` vs `/events` (two near-identical corpus lists) + the per-record "BuildingToward" band; `/mentors` (explainer) vs `/vouch/[token]` (the act) never reference each other. Same fracture inside (a project tended two ways: inline panel on `/app` vs full `/app/[projectId]` page) and in the agent layer (one opportunity corpus = 4 tools, 3 nouns).
5. **Banned registers leak, especially in the machine layer.** Scoring (`build_evidence_graph` confidence + proofGaps, twin `scoreProject`, CLI density score), vanity metrics (`get_velocity` — retired vocabulary, most-rendered tool, leads with counts; twin `trustGraph` wall of counts), and the resume reflex (`build_resume_brief`, CLI `export profile-draft`) all reintroduce the exact things the product killed. Stale audience leak: `list_projects` still says "student."

---

## 2. Decided object model + heads constraints (binding)

**Object model (agreed across mission/positioning/structure):**
`RECORD` (person, the home object) **>** `PROJECT` (unit of meaning, no longer a demoted tag) **>** `WORK ENTRY` (atomic, self-filling, carries **ACTOR + SOURCE**). Plus `SOURCE`/provenance, `VOUCH`, `OPPORTUNITY`, `ACTOR`. All agent-readable via the `/b/[handle]/json` twin + `buffalo-projects-mcp` + CLI.

**Central call:** the builder's **SELF-FILLING RECORD** (fills itself, never a curated profile — owner controls arrangement/themes, never manual claim-authorship).

**Mission re-centering (2026-06-15):** enemy = **invisibility** (work isn't seen; the scene has no memory of itself). Soul = **being SEEN + BELONGING**. Moat = **CRAFT** (how it looks/feels to make and send), not feature count. Opportunity-routing **demoted from center to downstream**. Belonging earned by **shipped work, never engagement** — no followers/likes/scores/leaderboards.

**Inside decision ("the record IS the app"):** tend-mode and read-mode collapse into ONE edit-in-place surface flipped by a Preview toggle. Sources promoted out of Settings to a first-class record section; Work surfaced as a visible self-fill log section; Projects open IN PLACE; Opportunities demoted to a quiet earned **lens**; left rail becomes a **jump-rail of sections**, not destinations. Open tension it flags: re-promote a multi-project management/list view (Direction B) only if real users hit the cramped-single-scroll pain.

**Two-front-doors-one-noun-set rule:** human side (`/join` paste-first, record edited in place at `/b/[handle]`) and agent side (JSON twin + MCP + CLI, where schema/tool-names ARE the structure) must share ONE vocabulary.

**Main loop:** ship → catch (rescue before work goes cold) → record fills itself → show/send → validate (vouch) → opportunity (downstream) → ship.

**Sequencing law (gates the whole IA):** the individual showcase must be **undeniable (carried by craft) BEFORE** the collective view or opportunity routing earns its place. A scoreboard/collective surface at zero builders reads as an empty room — do not light it early.

**Audience:** whole Buffalo/WNY builder ecosystem, **artifact-agnostic** (code, hardware, civic/operator, research) + the AI agents that read AND write the record. **Tone:** wholesome; early = chapter one, not the bottom of a ladder; no ranking/scoring.

**Banned from public copy/labels:** "work-velocity record" (undiscoverable — internal only). DESIGN.md still uses it and still frames opportunity as co-equal; treat DESIGN.md as the one drifted head-doc, not authority.

---

## 3. Apple-grade coherence rubric (distilled — score every approach on these 6)

- **Deference:** the builder's work/content carries the energy; chrome recedes. No decorative gradient/glass on content; ambient presence only flickers blue on a real write, then settles.
- **Clarity:** every surface has ONE nameable center (landing = start-a-record; record = the work; project = this project; agent = the machine-readable record); objects legible; labels predict contents; no coined jargon on stranger-facing surfaces.
- **Depth:** things open IN PLACE (layers/panels/expansion); parent recedes/dims as context, not replaced; no tower of modals; no hard cut to an unrelated sibling route.
- **Consistency:** ONE object model + ONE vocabulary across EVERY surface — public, auth, AND agent. A "project" is a "project" in UI, JSON keys, and MCP tool names; never "milestone"/"work log"/"work entry" forks.
- **Continuity:** surfaces morph via shared elements with a restorable back path; one continuous product, never teleport.
- **Direct manipulation:** edit the real canonical object in place; no separate `/edit` address showing a view-twin that can drift. Owner affordances layered on via OwnerPrivateGate.

**Restraint underpins all six:** few primitives, accent rationed (blue = live/active/done/focus only), no decorative material on content. The two principles with the most live debt are **Consistency** (de-fork the vocabulary across UI/JSON/MCP; retire milestone-named dead code) and **Clarity** (strip stale jargon; one nameable center per surface) — cheapest, highest-trust wins.

---

## 4. 2026 best-in-class IA moves + named anti-patterns

**The moves (each backed by a shipped precedent the product already leans toward):**
1. **ONE object model, many lenses.** Notion — every row IS a page; one stored shape rendered as card / stream-row / full-page / JSON / MCP-response, never re-modeled per surface. Validate a Project across all five renderings before ship.
2. **Collapse view and edit.** Notion + Linear default to edit-in-place, no mode toggle; opening an object IS editing it. The public page is the same object in read-only permission state — not a second product.
3. **Progressive disclosure tied to MATURITY, not just menus.** Raycast reveals depth on demand; the 2026 move reveals STRUCTURE as the record fills — one calm next action when empty, stats/opportunity/vouches surfacing as earned. Fixes the recurring "designed for steady-state, breaks at early-state" bug; literal expression of "early = chapter one."
4. **The agent surface is a SECOND IA under the same law.** Tool names ARE the nav, schemas ARE the structure; context rot is the agent's version of a bad nav label. Human page = 3-second verdict; twin carries completeness.
5. **Ration chrome so the work leads.** Linear treats chrome-reduction + accent-rationing as IA, not decoration.
6. **SOURCE as a first-class object.** What separates a real self-filling record from a static link-aggregator is sources that write entries themselves, idempotently — make SOURCE visible in the model.

**Named anti-patterns to avoid:**
- **The Novelty Tax (Arc).** Richness mistaken for quality — 5.52% used the feature they built the product around; "saxophone, not a piano." Every custom interaction must earn its learning cost. Steady-state record must be instantly legible; reserve novelty for the one wow moment (synthesis) worth learning.
- **Collective-before-individual trap (Polywork, Read.cv).** Both built a social/feed object whose value needed a crowd, so an empty profile was worthless → cold-start killed them. The decided inversion (individual showcase undeniable first) is exactly right; protect it.
- **"Better LinkedIn" positioning.** The weak "why this not the incumbent" that Polywork couldn't answer. Pitch the different object ("what you shipped + agent-readable"), never out-LinkedIn-ing LinkedIn.
- **Vanity meters as IA (GitHub heatmap).** Borrow GitHub's identity + pinned-units + auto-filling-activity skeleton; drop the count-meter.
- **Object drift.** Same object named/shaped differently across surfaces (the documented DOMAIN.md field-name debt) silently breaks the one-model promise.
- **Steady-state-only design.** Rendering the full mature IA to a one-project builder.

**Uncomfortable finding on craft-as-moat:** three best-in-craft products died in 12 months — Read.cv, Height ("most beautiful PM interface," shut Sep 2025), Family ("best UX crypto wallet," discontinued Feb 2026). Craft is the DIFFERENTIATOR that wins the user's CHOICE; it is NOT the survival mechanism. Survival = standalone single-player utility that pays off with zero audience (the self-filling, agent-readable record useful to a builder who knows no one and to the agents reading it). Ship the craft; make sure the object is independently valuable before any collective layer exists.

---

## 5. Agent-era dual-front-door principles (really a triple: human page · JSON twin · MCP/CLI)

1. **One object model, two ergonomics — NOT two products.** Arcjet: "the CLI is not a second product and neither is the MCP server"; the core API is the contract boundary. Stripe: MCP tool names ARE the dashboard objects. Each surface is a thin rendering of the single contract; the JSON twin is the same record rendered for a non-human reader (extends "record IS the app").
2. **One controlled vocabulary across all front doors.** The noun a human reads must be the exact MCP tool noun and the exact JSON key. Verb drift (`find_`/`get_`/`list_`, `save_`/`log_`/`add_`) and internal nouns a builder would never say (`milestone` vs work entry, `targets`/`aim` vs opportunity) are the core failure. Fix: a single glossary owned as IA (home: DOMAIN.md), one noun per object + one verb per action, every surface passes the predict test. Highest-leverage near-term cleanup.
3. **The agent is an ACTOR on the record, not a parallel surface.** Linear (agent = contributor, human stays primary) + Asana (agent writes show up in the same activity feed). Agent writes flow into the same edit-in-place timeline as human edits, differentiated only by an actor chip + source. No separate agent dashboard. Protects the soul: the builder is the one being seen; agents are attributed plumbing, never co-authors of identity. The WORK ENTRY's existing actor+source fields are the mechanism.
4. **Review-and-approve lives INSIDE the record, gated by visibility, reads as a wholesome "this filled itself" moment.** Anything the agent proposed that the builder hasn't seen enters a "needs your eyes" state ON the entry/project — not a separate inbox. Binary provenance markers (auto-pulled vs you-wrote-it), never numeric confidence/scores. `buffalo_preview_project_writes` is the agent-side mirror of the human approve surface. Tool-use disclosure at the decision moment, not a buried log.
5. **Group agent tools by the builder's loop + serve the human surface to agents too.** Group ~23 tools by workflow (build the record / read the record / routing-downstream), not by table; keep routing de-emphasized. Serve the human record page under content negotiation (JSON-LD Person/CreativeWork, `Accept: text/markdown`) so AI search and recruiters' agents read the canonical record directly — the literal anti-invisibility win.

Prerequisite to the redesign feeling like one product: the naming-coherence work (#2) and actor-attribution work (#3).

---

## 6. Mobbin coherence patterns (with URLs)

- **The object IS the page (collapse read+edit).** Linear issue: list rail · live-editable document center · inline properties rail. — https://mobbin.com/screens/beb9d6b3-ec34-46d7-9332-320fcb32a338
- **Inline create in its final home.** Linear sub-issue composer drops into the list in place while parent + properties stay visible. — https://mobbin.com/screens/ad84fb5d-88d6-49ad-89ca-19320a0cb9af
- **Provenance as a quiet plain-sentence timeline.** Linear activity stream ("Alex created the issue", actor avatar + relative time, no badges). Model for WORK ENTRY actor+source — calm, never a scoreboard. — https://mobbin.com/screens/0ac71711-e7a3-414d-83e9-df29344783ab
- **One canvas, blocks self-type via inline insert.** Notion slash/+ menu at the cursor; lets an artifact-agnostic record hold anything without a per-type form. — https://mobbin.com/screens/3d040f16-d23d-4024-b51f-b99a50090498
- **Summon chrome on the content; it settles away.** Notion floating selection toolbar; no standing toolbars on content. — https://mobbin.com/screens/e4edf2cf-4f69-4b3e-864a-93b761950312
- **Public builder record reference.** GitHub profile: identity rail · pinned work · activity spine, zero ranking. We keep the composition, stay artifact-agnostic, replace the count-heatmap with a provenance timeline. — https://mobbin.com/screens/464186ad-1522-44de-80cd-3d6c569fe181
- **In-place owner curation.** GitHub pin modal — reorder/feature without navigating away (matches OwnerToolbar). — https://mobbin.com/screens/c66e9704-8adf-420e-a9d8-2e6d17b4f824
- **Object + detail share one scroll; action bar on selection only.** Things project page. — https://mobbin.com/screens/530a1075-28ea-472d-af77-289033783f04
- **Expand-in-place detail, parent dimmed-but-present, returns to its row.** Things to-do card. — https://mobbin.com/screens/bc8c7688-15a0-44d3-9f57-15531c3f5f7a
- **Shared-element morph (one object growing, not two screens swapping).** Moonlitt card→fullscreen; wire on record-card→project-page via existing vt-project. — https://mobbin.com/screens/8b47f8f9-3f47-41a7-9a13-f340f3370334
- **Object + its sources side by side.** Sana AI: readable doc center · persistent Sources/provenance rail right. Model for human-record + JSON-twin/SOURCE duality in one view. — https://mobbin.com/screens/a0a90203-de38-411e-800c-75bd45e74cc6
- **Let the work be the layout; identity as quiet text.** Cosmos full-bleed grid, near-zero chrome — for high-visual artifact-agnostic work. — https://mobbin.com/screens/ac73c866-25b3-4cdf-b71a-54acdf24eec2

**Reusable composition:** stable three-zone frame (list/jump rail · content spine · properties/provenance rail) where only the center swaps; detail by expand-and-morph never navigate-away; chrome summoned on the object and settled away; identity as quiet text above undeniable work, metrics replaced by provenance.

---

## ~10 Candidate ORGANIZING AXES (one line each — an IA could be built around any of these)

1. **Object-first** — RECORD > PROJECT > WORK ENTRY is the spine; everything else is a section/lens of the record (the decided heads' default; OOUX-correct).
2. **Mode/verb-first** — organize by what the builder is doing (catch / show / send / validate), nav follows the main loop's verbs.
3. **Time/progression** — the record as a chronology; "what changed over time" is the primary axis, work entries on a timeline.
4. **Human+agent surface-parity** — one vocabulary and one model rendered twice (human page ⇄ JSON/MCP twin) as co-primary front doors, parity is the organizing constraint.
5. **Spatial/canvas** — one continuous canvas (Notion/Figma-style) where projects and entries are blocks you arrange in place, zoom levels not pages.
6. **Place/Buffalo-as-frame** — the city is the container; records live within a Buffalo ecosystem view, identity scoped to the local scene.
7. **Living-document** — the record is one editable document that fills itself; structure emerges from content, not from a fixed nav (GitHub-profile-as-living-doc lineage).
8. **Adaptive/progressive-as-principle** — IA maturity IS the structure; surfaces reveal as the record earns them, "early = chapter one" wired into navigation itself.
9. **Return/inbox** — organize around "what filled itself / needs your eyes since you left"; the review-and-approve surface as the home base.
10. **Identity/passport** — the record as a portable, agent-readable credential; the axis is "who you are + what you shipped, carried anywhere," optimized for being read by others (and their agents).
