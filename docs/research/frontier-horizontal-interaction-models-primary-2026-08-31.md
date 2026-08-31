# Frontier horizontal interaction models

**Checked:** 2026-08-31

**Question:** What materially different interaction models could make Buffalo Projects easy for a person to use across many kinds of work and easy for Organizations to join without creating another fragmented portal?

**Decision owner:** Jacob owns new intended direction. [`COMPANY.md`](../../COMPANY.md), [`STATE.md`](../../STATE.md), [ADR 0005](../adr/0005-build-the-shared-intelligence-and-capability-layer.md), and [ADR 0006](../adr/0006-use-buffalo-projects-native-company-grammar.md) own adopted company and product meaning. This note widens the possibility space; it does not adopt an interface, protocol, new top-level noun, or Organization integration.

## Evidence boundary

The external evidence below comes from primary protocol specifications, product documentation, product announcements, and research publications checked on the stated date. It establishes that the primitives exist or are being tested. It does not establish broad adoption, interoperability quality, retention, safety, or usefulness in Buffalo.

Several interaction models below are product inferences composed from those primitives rather than products proven by an external source. They are labeled as such. The repository establishes that Buffalo Projects already has public source compilation, Project, API, feed, MCP, permission, provenance, and action machinery at different implementation boundaries. It does not establish that those pieces form a horizontal interaction model or that Organizations will integrate.

Jacob reports current users and weak retention. No cohort definition, return curve, surface attribution, or Project-progress evidence is available in the repository, so this research treats retention as an observed problem but does not claim its cause.

## The frontier change

The important change is not that chat replaced navigation. The layers that used to be fused into an application are separating:

- **Intent can be expressed once and interpreted across tools.** Apple App Intents exposes an app's actions and entities to Siri, Spotlight, Shortcuts, widgets, controls, and other system experiences. An action no longer has to begin inside its owner's app. ([Apple App Intents](https://developer.apple.com/documentation/appintents))
- **Organizations and agents can publish discoverable capability.** A2A Agent Cards describe identity, endpoints, authentication requirements, and skills; Tasks can stream state, produce artifacts, and push asynchronous updates. ([A2A concepts](https://a2a-protocol.org/latest/topics/key-concepts/), [A2A specification](https://a2a-protocol.org/latest/specification/))
- **A remote capability can bring its own interface.** MCP Apps lets a tool return an interactive form, dashboard, visualization, or multi-step workflow inside a supporting host. ([MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview))
- **A remote agent can describe a native interface without shipping executable UI.** A2UI sends a declarative, incrementally updateable component description that the receiving client renders with trusted native components. ([Google A2UI](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/))
- **Interaction can become asynchronous and system-initiated.** ChatGPT Pulse researches against memory and connected apps, then starts the next interaction with a small set of updates; scheduled agent tasks can recur after the original session. ([OpenAI Pulse](https://openai.com/index/introducing-chatgpt-pulse/), [ChatGPT agent](https://openai.com/index/introducing-chatgpt-agent/))
- **Authority can be expressed as a bounded object rather than an all-or-nothing account grant.** Google's AP2 model separates an intent mandate, a payment mandate, and a receipt, with limits, allowed counterparties, expiration, and approval thresholds. Commerce is only one domain, but the interaction pattern generalizes. ([Google developer guide to agent protocols](https://developers.googleblog.com/en/developers-guide-to-ai-agent-protocols/))
- **Websites can expose both a direct natural-language surface and an agent-facing server.** Microsoft's NLWeb is designed to turn a site's existing data into a conversational interface while also making each instance an MCP server. ([Microsoft NLWeb](https://news.microsoft.com/source/features/company-news/introducing-nlweb-bringing-conversational-interfaces-directly-to-the-web/))
- **A document can become the application.** Ink & Switch's Potluck and Embark research starts with freeform text and progressively adds structured entities, live computation, maps, calendars, and interactive controls. ([Potluck](https://www.inkandswitch.com/potluck/), [Embark](https://www.inkandswitch.com/project/embark/))
- **Software can be reshaped at the point of use.** Ink & Switch's malleable-software research argues for tools that compose around shared data and can be modified by users or local groups rather than fixed applications delivered from afar. ([Malleable Software](https://www.inkandswitch.com/essay/malleable-software/))
- **The work object can belong to its owner and survive a vendor.** Local-first research combines collaboration with offline operation, privacy, longevity, and user control. ([Local-first software](https://www.inkandswitch.com/essay/local-first/))

These changes make it possible to design Buffalo Projects as one capability expressed through many interaction forms. They also make a giant universal application less necessary.

## Build the search space before choosing an interface

An interaction model is a combination of at least seven independent choices:

| Dimension | Possibilities |
| --- | --- |
| Initiator | person, Organization, source change, schedule, place, another agent |
| Locus | Buffalo Projects, source site, existing chat, operating system, shared document, notification, physical place |
| Primary object | question, Project, request, capability, task, event, artifact, policy |
| Time | one-shot, live session, durable thread, recurring pulse, continuous monitor |
| Participants | one person, person and agent, temporary group, Organization network, agent network |
| Authority | read, recommend, prepare, ask approval, execute within bounds, recover |
| Organization contract | public page, feed, structured record, tool, embedded UI, agent endpoint, event subscription |

“Horizontal” fails when one selection on one dimension is mistaken for the whole system. A chat box, canvas, dashboard, protocol, marketplace, or agent can each be horizontal in one way and restrictive in another.

## Sixteen divergent interaction-model families

### 1. Universal intent router

A person states the outcome, current reality, and constraint. Buffalo Projects determines whether the useful response is research, a Job, an Event, a person, a tool, a place, an Organization path, or an action. There are no required `Make`, `Find`, and `Join` classifications.

**Return loop:** the original intent stays active and later answers improve. **Organization integration:** public information can be enough to enter. **Limit:** this becomes a generic chatbot if it does not retain source-backed local state, explain relevance, and produce legitimate action.

### 2. Conversational app shell

Conversation is the continuity layer, while remote capabilities insert the appropriate map, comparison, form, calendar, approval, or live status view inline. MCP Apps proves the component can travel with the tool; OpenAI's app model demonstrates contextual discovery and multi-app use within a conversation. ([OpenAI apps](https://openai.com/index/introducing-apps-in-chatgpt/), [MCP Apps announcement](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/))

**Return loop:** reopen the durable conversation. **Organization integration:** publish one tool plus an optional UI resource. **Limit:** chat history is a weak information architecture for complex, long-running work.

### 3. Generated native surface

The interface is assembled for the exact state of the Project: today it may be a ranked set of choices, tomorrow a timeline, then a two-field approval form. The host owns the component catalog, accessibility, styling, and security; a remote agent only sends a declarative blueprint.

**Return loop:** each return renders the current decision, not a permanent dashboard. **Organization integration:** send structured data or A2UI rather than build a Buffalo-specific frontend. **Limit:** a changing interface can destroy spatial memory and predictability unless the underlying Project and action grammar remain stable.

### 4. Living Project brief

The Project is a portable document first. People write naturally; models use Intelligence to annotate people, Organizations, dates, constraints, opportunities, and changes; controls and computations appear only where useful. The document can gradually become a working application without forcing a schema at intake.

**Return loop:** the thing being made is also the place to return. **Organization integration:** read or write a scoped section, attach an authoritative source, or supply a live view. **Limit:** documents become unwieldy when coordination, permissions, and state transitions outgrow the page.

### 5. Malleable Project workbench

Buffalo Projects supplies trusted primitives—map, timeline, comparison, source evidence, action, budget, collaborator—and the person or local group rearranges or generates the tool they need. Useful arrangements can be copied and adapted without becoming permanent product modes.

**Return loop:** the workspace becomes personally valuable because it fits the work. **Organization integration:** contribute a capability or view that composes with the same Project data. **Limit:** modification creates comprehension, safety, versioning, and support costs; most people will not want to design software before doing the work.

### 6. Project daemon

The person gives a Project a standing research brief. Buffalo Projects watches relevant sources, relationships, dates, and prior attempts, then returns only when something materially changed or a next move became available. Pulse and scheduled agents establish the proactive/asynchronous primitive, though not this Buffalo-specific product inference.

**Return loop:** external change creates the return; attention capture is unnecessary. **Organization integration:** update a source, feed, or capability and affected Projects receive the delta. **Limit:** relevance errors become interruptions, and private intent must not leak into source queries or Organization analytics.

### 7. Event doorbell

There is no feed. A new opening, deadline, room, capability, reply, or blocked dependency emits a typed event that wakes only the Projects it can affect. The interaction is a notification with one contextual action, not a destination to browse. A2A push notifications for long-running tasks provide one technical analogue.

**Return loop:** a meaningful event reopens the work at the right moment. **Organization integration:** webhook, calendar, feed, or agent task update. **Limit:** the matching model must distinguish actual opportunity from notification noise.

### 8. Delegation envelope

The primary interaction is a contract: desired result, constraints, allowed counterparties, time window, spending or disclosure limit, approval thresholds, and recovery path. Buffalo Projects researches, prepares, coordinates, or executes inside that envelope, showing diffs and receipts instead of a stream of agent narration.

**Return loop:** return for decisions, exceptions, and results. **Organization integration:** expose actions with clear inputs, authority, state, cancellation, and receipt semantics. **Limit:** general web automation remains too unreliable for unbounded consequential work; permissions and evidence must be domain-specific.

### 9. Capability exchange

Organizations publish machine-readable cards saying what they can currently do, for whom, under what constraints, through which endpoint, and with what authentication. A person's agent discovers and negotiates with those capabilities. The public website becomes one representation of a deeper callable offer.

**Return loop:** the Project can find new capability without the person learning every institution. **Organization integration:** an Agent Card or smaller Buffalo Capability document at a well-known URL. **Limit:** capability claims need provenance, freshness, service-level reality, and source authority; agent networks also introduce propagation, amplification, trust-capture, and provenance risks. ([Microsoft Research on network-of-agents risks](https://www.microsoft.com/en-us/research/blog/red-teaming-a-network-of-agents-understanding-what-breaks-when-ai-agents-interact-at-scale/))

### 10. Embedded Project lens

Buffalo Projects is not primarily a destination. Its “what in Buffalo can move this?” capability appears inside ChatGPT or Claude, an Organization's site, a calendar, a code editor, a Project README, an operating-system search result, or a source-owned workflow.

**Return loop:** the person stays in the surface where the work already lives. **Organization integration:** MCP App, App Intent, widget, link unfurl, API, or embeddable component. **Limit:** Buffalo Projects loses direct distribution and feedback if the first-party reference product is weak or absent.

### 11. Reverse request market

Instead of searching supply, a person publishes a bounded request derived from a Project. Relevant Organizations, people, and agents can respond with paths, capability, or proposals. Private details remain hidden; the owner chooses what to reveal and to whom.

**Return loop:** responses and changed offers pull the person back. **Organization integration:** subscribe to request types and respond through a structured offer. **Limit:** this can become a lead marketplace, spam channel, or extraction mechanism. It needs eligibility, rate limits, provenance, non-preferential ranking, and owner-controlled disclosure. This is an inference, not an externally proven Buffalo model.

### 12. Temporary action room

A room forms around one outcome and dissolves when the work is done. The owner, invited collaborators, relevant Organizations, and their agents share a live plan, evidence, decisions, attempts, and receipts. Membership is contextual rather than a permanent social graph.

**Return loop:** active participants return to a shared result, not a community feed. **Organization integration:** join one scoped room with a role or agent capability. **Limit:** coordination overhead can exceed the work; access and post-room data ownership must be explicit.

### 13. Live system canvas

The primary interface is a manipulable map of the Project's dependencies, actors, places, resources, opportunities, risks, and possible moves. Moving a constraint or selecting a path recomputes consequences. This is closer to a model of the situation than a list of recommendations.

**Return loop:** the canvas accumulates understanding and visibly changes with the world. **Organization integration:** maintain nodes, relationships, availability, and actions under source authority. **Limit:** graphs impress before they help; the canvas must support a concrete decision that text or a short list cannot.

### 14. Situated and physical interaction

The interaction begins at a place, object, or moment: scan a room's code, point a camera at equipment, speak while walking, tap an NFC marker, or receive a context-aware prompt before an event. The Project supplies personal context; the place supplies local capability. Situated-interaction research challenges the assumption that one person gives full attention to one screen and instead models attention, proximity, turn-taking, groups, and physical context. ([Microsoft Situated Interaction](https://www.microsoft.com/en-us/research/project/situated-interaction/))

**Return loop:** the physical world creates the next interaction. **Organization integration:** publish a place-bound capability or signed physical marker. **Limit:** accessibility, surveillance, spoofing, and attention make ambient sensing a high-trust boundary.

### 15. Project simulator

Before acting, the person can branch the Project: “What if I take this job?”, “What if we run this event in October?”, or “What if this grant fails?” Buffalo Projects builds several source-backed futures, exposes assumptions, and lets the owner compare or merge them. No branch becomes reality until chosen.

**Return loop:** decisions, new evidence, and actual outcomes update the model. **Organization integration:** contribute rules, constraints, schedules, prices, and availability. **Limit:** generated futures can create false confidence; uncertainty and source dates must be first-class.

### 16. Zero-UI policy agent

After a person establishes a narrow policy, routine work disappears. Examples might include keeping a public Project brief current from approved sources, preparing but not sending applications, or reserving eligible event slots below a stated threshold. The interface appears only for exceptions, approvals, receipts, and recovery.

**Return loop:** success is less required interaction, not more visits. **Organization integration:** deterministic actions, idempotency, status, cancellation, and receipts. **Limit:** this is the highest-authority model and should be the last earned layer, not the default front door.

## Twelve whole-product directions

The families above are ingredients. The directions below treat different structures as the center of the whole product. Some are mutually exclusive shells; others are continuation, authority, distribution, collaboration, or decision models that could combine with more than one shell. The point is to understand what changes when each becomes dominant, not to pretend every direction occupies the same architectural layer. Each answers the eleven requested dimensions plus one trust-critical Organization dimension because source-side burden and authority are decisive expansion constraints. None is a proposed final interface.

### Direction A: the adaptive goal field

**Basic product shape.** Buffalo Projects is one calm working field organized around the change a person wants to make. It interprets the goal, assembles the relevant local context, and renders the smallest useful combination of comparison, map, timeline, form, document, or action. Jobs, Events, people, Organizations, spaces, programs, and future records are evidence inside the field rather than destinations.

**First-use experience.** The first screen asks one ordinary question: “What are you trying to move?” A person can type, paste a Project document, open a known Job or Event, or begin from a few examples. The first response is not a chat transcript. It is a compact situation view: what Buffalo Projects understood, the strongest current paths, their sources, and one next move. It remains disposable until the person chooses to keep it.

**Horizontal shell.** Four stable regions survive every generated composition: the current aim, the evidence used, the current decision or next move, and a factual history of what changed. A universal command field can find an object, change the view, or request work. Generated UI may rearrange the middle; it cannot move source, permission, status, or recovery out of their stable places.

**Modules.** Deep modules emerge around recurring modes of thought rather than markets: understand the situation, compare paths, prepare work, and continue. The Map becomes one renderer in understanding; Buffalo Apply becomes preparation attached to a Job; monitoring becomes continuation. A module earns permanence only when its interaction and state remain useful across several domains.

**Interaction model.** People directly manipulate the rendered state, ask for a different interpretation, inspect evidence, and approve consequential transitions at the object where they appear. The model selects and composes tools using source-backed Intelligence but does not require the person to manage agents.

**Power-user path.** The command field gains aliases, saved views, keyboard traversal, parameter editing, and reusable goal fragments. A power user can pin a preferred representation or require a stable layout while still invoking new capabilities from the same field.

**Evolution path.** Funding adds eligibility comparisons and deadlines; procurement adds requirement matrices and response preparation; rooms add schedules, equipment, and attendance constraints; organization-side work adds official source corrections and callable actions. Each changes what can render around an aim without adding a permanent tab.

**Organization path.** An Organization first appears only through attributed public evidence. A verified representative may later correct or publish facts; a separately authorized Operator may expose a bounded action. It receives no private aim, query, or Project context beyond an owner-approved disclosure.

**Expansion pressure.** The model becomes stronger when more Intelligence improves routing and more capabilities can be composed into fewer complete journeys. It becomes merely larger when every capability introduces its own controls, visual grammar, or opaque agent behavior.

**AI role.** Models use source-backed Intelligence to interpret the aim and compose views. A bounded Operator may prepare work or supervise another capability at consequential boundaries. The person sees the result, supporting evidence, uncertainty, and proposed effect—not a cast of agents.

**Failure mode.** Constant regeneration destroys spatial memory; ambiguous intake produces generic answers; hidden routing makes capabilities undiscoverable; and an ever-growing component catalog turns the field into a dashboard assembled by chance.

**What it teaches us.** Generated interface can remove navigation only if a small invariant frame survives. The stable product may be aim, evidence, decision, and history—not a page tree.

### Direction B: the living Project document

**Basic product shape.** Buffalo Projects is a document that can become software. A Project begins as prose, imported Markdown, a selected Job, or another artifact. As the work gains structure, source-backed entities, comparisons, maps, calculations, decisions, permissions, and actions appear inline. The Project remains readable and portable even when the live machinery is unavailable.

**First-use experience.** A person starts writing or pastes what already exists. Buffalo Projects marks only what it can materially enrich: an unresolved local question, a relevant Organization, a deadline, a contradiction, or a next action. There is no setup wizard and no requirement to learn the underlying object model.

**Horizontal shell.** The document, a narrow evidence margin, one command palette, and a chronological change strip remain stable. Every live block obeys the same inspect, source, refresh, permission, export, and undo behaviors.

**Modules.** The deep modules are composable document blocks: local evidence, comparison, plan, map, calendar, budget, work product, decision, and action. These are not decorative widgets. Each owns a rigorous interaction and evidence contract and can appear in many kinds of Projects.

**Interaction model.** People write, select, transform, accept annotations, open live blocks, branch sections, and authorize actions in context. The model uses Intelligence within the selected document scope rather than opening a separate chat.

**Power-user path.** Slash commands, keyboard transformations, transclusion, formulas, linked Projects, reusable blocks, and owner-defined templates make the document increasingly programmable. The underlying text and structured state remain exportable.

**Evolution path.** A job search becomes a live table plus application packets; an event becomes a schedule and preparation checklist; a startup Project gains customer evidence, funding paths, and a launch plan; a civic Project gains permits, public records, and decision status. New markets contribute block types and domain rules without changing the document shell.

**Organization path.** An Organization can supply an authoritative live block or edit a separately scoped Projection without access to the surrounding private document. Buffalo Projects must verify who maintains the block, expose staleness, and revoke credentials independently of Project access.

**Expansion pressure.** Expansion compounds when new blocks operate on existing Project context and improve old documents. It fragments when each domain invents an embedded mini-app or when cross-block state becomes invisible.

**AI role.** Models use Intelligence to propose edits, research paths, and live blocks as inspectable diffs. Those behaviors are Capability, and any action-taking model remains a bounded Operator. The Project Owner remains the author and authority.

**Failure mode.** Long-running work can exceed a document's ability to express permissions, parallel state, waiting, and coordination. A dense page can also bury the one current decision beneath accumulated history.

**What it teaches us.** The person's artifact can be the shell. Progressive structure is a credible route to first-use simplicity and power-user depth without demanding classification at intake.

### Direction C: the Project pulse

**Basic product shape.** Buffalo Projects is a background counterpart rather than a place to browse. A person establishes a Project question or standing brief, then leaves. Buffalo Projects monitors relevant public change and returns only with a material delta, a due decision, a block, or a result.

**First-use experience.** The person supplies an aim and optionally chooses what Buffalo Projects may retain, watch, and use. The immediate output is a brief plus a plain statement of what will be watched, for how long, and what will cause contact. If persistence is not useful, the interaction ends cleanly.

**Horizontal shell.** The stable interface is a sparse pulse ordered by Project consequence, not time or engagement. Every item uses the same grammar: what changed, why it matters, source and freshness, proposed next move, and dismiss, correct, pause, or act.

**Modules.** Deep modules are monitors with strong semantics: source change, deadline, availability, dependency, external task state, and promised follow-through. A separate receipt register records what Buffalo Projects actually did. There is no generic notification module.

**Interaction model.** Most operation is asynchronous. People tune a standing question, correct relevance, authorize or reject a proposed move, and report whether the Project is working, stuck, or finished. The product earns return through changed reality.

**Power-user path.** Users create compound triggers, quiet hours, escalation policies, grouped digests, cross-Project dependencies, and delivery adapters. Keyboard triage is fast because every pulse shares one factual structure.

**Evolution path.** Jobs add opening and requirement changes; Events add schedule and capacity changes; funding adds deadline and eligibility changes; procurement adds amendments and decision states; places add equipment or access changes; collaborating agents add task and receipt events. The pulse remains the same.

**Organization path.** Sources can improve a pulse through feeds or authenticated event updates, but they do not learn which private Projects were affected. Task status or outcome data returns only when it belongs to the source-owned operation or the Project Owner explicitly shares it.

**Expansion pressure.** More scope can make every monitor more valuable because one local change may help several Projects. It also raises matching and privacy risk: the system must never expose that a private Project caused a source query or Organization signal.

**AI role.** Models use maintained Intelligence for monitoring and relevance, explain why a change matters, and remain interruptible. Any retained correction or adaptation stays within the Project's explicit purpose and permission.

**Failure mode.** Notification noise, fabricated urgency, stale watches, or retention defaults turn an honest continuation loop into attention capture. A pulse without a rich place to decide or prepare becomes an alert service.

**What it teaches us.** Retention can come from the world changing, not a feed. “What changed?” is a horizontal primitive with unusually strong room for future domains.

### Direction D: the command environment

**Basic product shape.** Buffalo Projects is a fast, keyboard-first environment with one universal command line over local Intelligence and owner-authorized capability. Search, navigate, compare, create, transform, prepare, monitor, and act share one invocation model; results open in a stable canvas and inspector.

**First-use experience.** The command line accepts ordinary language and known objects: “jobs within 20 minutes of Amherst,” “compare these three,” “what can move this Project?”, or a pasted URL. Suggested commands teach by doing. The first useful result requires no account or workspace setup.

**Horizontal shell.** Command line, object switcher, result canvas, inspector, and factual history remain fixed. Every command previews scope and effect, returns typed results, and can be undone or rerun when the operation permits.

**Modules.** Deep modules are command families sharing behavior across domains: find, inspect, compare, compose, prepare, watch, share, and authorize. Domain modules retain their nouns and rules underneath; `apply` understands Jobs, while `register` understands Events.

**Interaction model.** Novices use natural language and suggested actions. Experts compose commands, pipe typed outputs into the next operation, save queries, operate on selections, and keep several canvases. Direct manipulation and command execution stay interchangeable.

**Power-user path.** Shortcuts, fuzzy object references, macros, batch operations, query language, command history, and CLI or MCP parity can make it exceptionally fast. Capability becomes learnable because every new operation attaches to the same grammar.

**Evolution path.** New public-record domains add inspect and find behavior first, then domain-specific verbs only when their real action differs. New agents expose typed commands; organization tools appear as scoped operations; simulations become branches of the same command history.

**Organization path.** Public sources can be queried without representation. Verified Organizations may publish commands only for work they own, with explicit credentials, inputs, effects, cancellation, receipts, and support responsibility; private command history remains unavailable to them.

**Expansion pressure.** The model absorbs breadth better than visible navigation. It fails if the verb set grows without compositional rules, if natural-language interpretation is nondeterministic, or if dangerous and harmless commands look equivalent.

**AI role.** Models parse intent against Intelligence, propose commands, fill arguments, and explain results. The command contract—not model confidence—owns validation, authority, preview, execution, and receipt; an executing model acts only as a scoped Operator.

**Failure mode.** A command-first product can feel like software for experts, hide the shape of what is possible, and become a terminal with prettier output. Generated commands that silently change meaning would destroy trust.

**What it teaches us.** A shared verb grammar can create horizontal coherence without a universal data object. Natural language should compile to inspectable operations rather than replace product structure.

### Direction E: the live Buffalo model

**Basic product shape.** Buffalo Projects is a manipulable model of Buffalo as it relates to a person's work. Geography is the primary canvas, but time, relationships, capability, access, and movement are first-class layers. The Map stops being a catalogue and becomes a way to understand what can connect to a Project now.

**First-use experience.** A person can browse the living local field immediately or state an aim to see only the relevant slice. They understand that Buffalo Projects knows where Jobs and Events are, who and what is connected to them, what is current, and which local paths are plausible without claiming total coverage.

**Horizontal shell.** The stable shell is map or network field, synchronized result rail, time control, object inspector, and Project lens. Every object exposes source, geographic precision, freshness, relationships, and legitimate next action in the same locations.

**Modules.** Deep modules are spatial or relational systems: places and access, movement and travel time, organizations and current capability, public activity, Project dependencies, and scenario layers. Jobs and Events remain domain records rendered through the same field.

**Interaction model.** People pan, filter, select, draw a catchment, change time, overlay Project constraints, compare routes, and inspect why a connection matters. The model uses Intelligence to create relevant layers and explanations rather than a stream of pins.

**Power-user path.** Saved lenses, spatial queries, keyboard selection, time scrubbing, multi-layer comparison, scenario branches, exports, and embedded map views turn the model into a serious local tool.

**Evolution path.** Workforce adds travel and skills; rooms add access and equipment; procurement adds place-bound demand and suppliers; education adds schedules and prerequisites; civic work adds jurisdiction and service boundaries; real estate adds parcel and use constraints. Each deepens a shared place model.

**Organization path.** A source can maintain attributed place-bound facts; a verified Organization can correct its own place, access, and capability; operational actions require separate authority. It never receives private movement, Project, or visit history as the price of appearing accurately.

**Expansion pressure.** New markets strengthen the model when place and relationship materially change the answer. Nonspatial work, private relationships, coarse source data, and false precision will strain it. A complete accessible list must remain available without the visual field.

**AI role.** Models maintain and interpret Intelligence by resolving entities, reconciling sources, proposing overlays, and explaining connections. They should not invent coordinates, infer private relationships, or turn uncertain local claims into visual certainty.

**Failure mode.** The Map becomes a beautiful ontology browser, every new record becomes a layer, and the person still has to do the actual work elsewhere. Visual density can also imply canonical coverage Buffalo Projects has not earned.

**What it teaches us.** Place can be a genuine horizontal substrate for Buffalo, but only for capabilities where geography changes the decision. Map-first should be a selective advantage, not a constitutional rule.

### Direction F: the outcome contract

**Basic product shape.** Buffalo Projects is a service interface for completed or prepared results. The primary interaction is a bounded contract: desired change, current facts, constraints, allowed disclosures, approval thresholds, time and cost limits, counterparties, and recovery. A durable contract belongs to an owner-controlled Project; a one-shot contract can expire without creating one. The product returns decisions, exceptions, Work Products, Attempts, and Receipts rather than agent activity.

**First-use experience.** A person chooses an ordinary result such as “prepare this application,” “find three viable paths,” or “keep this public information current,” then confirms the facts and boundary. The interface makes explicit what Buffalo Projects will do, what it will not do, what still belongs to the person or source, and when it will stop.

**Horizontal shell.** A small register of active commitments stays consistent: requested result, current state, next owner decision, permission envelope, evidence, and recovery. The primary screen shows what needs attention, not a dashboard of automated work.

**Modules.** Deep modules are result families with real operating depth: research brief, application packet, source correction, event preparation, response packet, and later bounded coordination or submission. Shared permission, approval, receipt, and recovery behaviors connect them.

**Interaction model.** People define or accept a contract, supply missing truth, review a prepared effect, approve where required, and receive a result or honest blocked state. They can narrow, pause, revoke, or recover the delegation at any time.

**Power-user path.** Reusable policies, preapproved sources, approval thresholds, standing constraints, organization roles, batch review, and exception-only operation let trusted work become nearly zero-UI without weakening authority.

**Evolution path.** Job preparation can grow into approved submission; event discovery into registration and follow-through; procurement into response preparation; source stewardship into continuous publication health; organization-owned Projects into recurring operations. Each new result family reuses the contract and receipt layer.

**Organization path.** The Organization's role is explicit per contract: source, capability operator, counterparty, or Decision Owner. Each role has separate verification, credentials, facts, revocation, cancellation, and recovery; payment or operation never grants private demand data.

**Expansion pressure.** Scope compounds when new work reuses permission, preparation, Attempt, exception, and recovery machinery. It fragments when each result needs bespoke founder judgment, hidden service labor, or a different promise and economics.

**AI role.** A model or agent is delegated labor under a contract and uses source-backed Intelligence as context. As a bounded Operator it may research, prepare, coordinate, and eventually perform narrow actions, but it never becomes the Project Owner, Source Owner, or Decision Owner.

**Failure mode.** The product can become an agent-control dashboard, create false confidence in unverified completion, or make permission setup heavier than doing the task. General autonomy can outrun evals, recovery, and source reality.

**What it teaches us.** The strongest agent-native shell may be a contract and receipt system, not conversation. New capability can disappear behind the same approval and exception pattern.

### Direction G: the capability mesh

**Basic product shape.** Buffalo Projects is a distributed local capability layer, not primarily a destination. Its Intelligence and actions appear inside the source site, a person's agent, an Organization's existing system, a calendar, a Project document, the Buffalo Projects Map, or another host. The first-party product is the clearest reference client, not the only client.

**First-use experience.** Someone encounters a contextual Buffalo Projects action where the need already exists: “understand this in Buffalo,” “compare with current local paths,” “prepare from this opening,” or “open in my Project.” The interaction can be one-shot and accountless.

**Horizontal shell.** The visual shell varies by host. Coherence comes from an interaction contract: source and freshness, Project scope, proposed effect, owner and decision authority, permission, status, receipt, portability, and recovery always behave the same.

**Modules.** The deep modules are headless capabilities plus optional trusted views: local lookup, relevance, entity resolution, comparison, preparation, monitoring, permission, and action. Adapters remain adapters; they do not become products because they run in ChatGPT, a source site, or an API.

**Interaction model.** People invoke Buffalo Projects from the current context and receive a native view. Only an ephemeral excerpt supplied for that interaction or a least-privilege, revocable Projection crosses into another host; the private Project does not travel wholesale. Organizations can begin as public sources and separately earn verified contribution or operation authority.

**Power-user path.** A person chooses preferred hosts, keeps a portable owner-held Project, grants purpose-bound Projections to selected hosts, combines capabilities from several providers, and establishes revocable defaults. Developers and Organizations compose the same contracts without receiving the private Project or reproducing Buffalo's internal implementation.

**Evolution path.** Every future market can surface through its native trigger. A school exposes a program tool, a makerspace exposes equipment access, an employer exposes an application status action, and a city system exposes permit state. Buffalo Projects makes them legible to Projects without owning their decisions.

**Organization path.** Participation is a lattice, not a maturity rank: a dependable public feed may be enough; verified correction, callable operation, rendering, and events are independent capabilities. Every added authority must name its maintainer, credentials, supported state, revocation, and failure path.

**Expansion pressure.** Breadth increases the mesh's value through composition and maintained identity. It also multiplies protocol drift, host inconsistency, credential boundaries, observability gaps, and the risk that Buffalo Projects becomes invisible infrastructure with no direct relationship or feedback.

**AI role.** Models and agents are distributed Operators over differently scoped context. Buffalo Projects may supply one, another host may invoke Buffalo Capability, and a verified source may supply authoritative state. Trust comes from typed contracts, provenance, and permission—not agent personality.

**Failure mode.** The company builds a developer platform before anyone depends on it, loses first-party distribution, accepts lowest-common-denominator interfaces, or lets remote capability inject unsafe instructions and UI.

**What it teaches us.** Horizontal coherence does not require one shell. A stable behavioral and authority grammar can survive many renderers, but only a strong first-party product can keep the infrastructure honest and understandable.

### Direction H: the temporary action room

**Basic product shape.** Buffalo Projects creates a short-lived environment around one outcome. A Project Owner invites only the people, Organizations, tools, and agents needed to move it. The room contains shared context, evidence, decisions, work products, current attempts, and follow-through, then dissolves or archives when the outcome is reached or abandoned.

**First-use experience.** A person begins alone with a concrete outcome. The product becomes a room only when another participant or capability materially helps. Roles, minimum Projections, and the room's stopping condition are clear at creation.

**Horizontal shell.** Outcome, participants and authority, current plan, evidence, decisions due, and factual activity remain stable. Every participant sees the smallest projection needed for their role; no one acquires the whole private Project by joining one room.

**Modules.** Deep modules are collaboration surfaces: shared brief, evidence table, decision queue, live working session, artifacts, Attempt status, and follow-through. In-person Sessions can use the same structure without becoming memberships or permanent communities.

**Interaction model.** People and agents work concurrently on bounded responsibilities. The room routes questions to the Decision Owner, shows blocks, records decisions, and keeps the result visible. Conversation supports the work but does not become its only memory.

**Power-user path.** Reusable room patterns, role templates, keyboard triage, scoped automations, cross-room resource views, and organization-operated capabilities make repeated work faster while each room remains independently permissioned.

**Evolution path.** A hiring application can form a private preparation room; an event can form a delivery room; a company need can form a response room; procurement, neighborhood work, research, or a working room can use the same bounded coordination grammar.

**Organization path.** An Organization enters one room under one role and sees one minimum Projection. Host, Source Owner, Operator, and Decision Owner authority remain separate; leaving or room expiry revokes access without claiming the participant or Project relationship.

**Expansion pressure.** New capabilities can join rooms without new global navigation. But many simultaneous rooms create inbox, staffing, discovery, and lifecycle pressure that can quietly recreate project-management software.

**AI role.** A model uses shared and source-backed context to facilitate, research, summarize, perform bounded work, and monitor follow-through. It is one Operator with visible scope, not the room owner or social center.

**Failure mode.** The overhead of creating and managing a room exceeds the work; collaboration becomes a feed; access lingers after the room; or Organizations use rooms to capture people and Projects into their own tenancy.

**What it teaches us.** Temporary context can absorb collaboration without requiring a permanent network or suite. Lifetime and permission boundaries are as important as the room's interface.

### Direction I: the possible-next-state simulator

**Basic product shape.** Buffalo Projects is a decision instrument. It models the current Project state and lets the owner compare plausible next states before committing: take this Job, wait for another opening, run the Event in October, seek a grant, change location, or stop. Each branch carries assumptions, evidence, constraints, second-order effects, and a path back to reality.

**First-use experience.** A person states a decision they are facing or opens two known alternatives. Buffalo Projects returns a small comparison of meaningful differences and unresolved facts. It does not require a full digital twin before helping with one decision.

**Horizontal shell.** Current reality, branches, assumptions, evidence, uncertainty, owner decision, and observed aftermath are stable. Time and consequence are visible across every domain.

**Modules.** Deep modules are scenario construction, constraint editing, comparison, sensitivity, dependency, and retrospective calibration. Maps, budgets, calendars, eligibility rules, and work products appear as domain-specific instruments inside a branch.

**Interaction model.** People fork, change a constraint, ask what breaks, compare, discard, merge a chosen path, and later report what actually happened. Direct manipulation makes the model inspectable; generated prose explains but does not hide assumptions.

**Power-user path.** Reusable variables, scenario templates, probability or range inputs, keyboard branching, linked source updates, collaborative review, and export make it a serious planning tool.

**Evolution path.** Career moves add travel, pay, skills, and timing; company Projects add customers, hiring, space, and capital; Events add venue and attendance scenarios; procurement adds bid/no-bid and delivery risk; civic work adds stakeholders and policy constraints.

**Organization path.** An Organization can publish authoritative rules, prices, schedules, availability, or decisions into the model without seeing the private branches they affect. Modeled consequences remain Buffalo Projects' or the Project Owner's analysis, never the Organization's asserted fact.

**Expansion pressure.** More Intelligence improves cross-domain consequence modeling, so expansion can genuinely compound. But the product can also imply precision it does not possess, and sensitive inferred variables can create privacy or fairness problems.

**AI role.** Models use Intelligence to propose branches, find missing constraints, generate scenarios, and compare outcomes. They must expose what is sourced, assumed, estimated, or unknown and cannot choose the consequential path for the owner.

**Failure mode.** Simulations become persuasive fiction, users optimize proxies, or model-building effort delays simple action. The interface may also privilege analytically legible Projects over human judgment and relationships.

**What it teaches us.** Persistent context can support counterfactual work, not just memory. A stable distinction between reality, branch, choice, Attempt, and Result would improve several other product models.

### Direction J: the release constellation

**Basic product shape.** Buffalo Projects remains a small set of explicit, deeply built releases—such as Map, Projects, and a future action product—inside one restrained company shell. New capability first deepens one release or remains invisible Infrastructure. A new module appears only when it has a distinct trigger, promise, interaction, authority model, and repeated use.

**First-use experience.** People choose among very few legible things Buffalo Projects has actually made. Each opens directly into its task: find across Buffalo, continue work, or complete a specific kind of action. The product never asks a new person to understand the company model.

**Horizontal shell.** Company identity, object links, search and command invocation, source treatment, saving, permission, action preview, receipts, export, and recovery remain consistent. Each deep module keeps the composition its work needs; Map does not force Projects to become spatial, and Projects does not force Map into a workspace.

**Modules.** Map can deepen as local discovery; Projects can deepen as owner-controlled continuity; a recurring outcome can earn an action module. Jobs and Events may remain domains inside Map, merge into a broader discovery module, or recede into context supplied to another module. Explicit depth is preferred over an endless family of shallow tiles.

**Interaction model.** People enter through a recognizable release, then carry objects and context across modules without re-entering facts. A selected Job can become application work; an Event can enter a Project; a Project can open the relevant map lens. The handoff feels like changing representation, not changing products.

**Power-user path.** Global command, universal object references, keyboard navigation, saved cross-module views, and automation policies create speed. Each module can also develop expert tools appropriate to its job.

**Evolution path.** New markets begin as records, capabilities, or flows inside the existing release whose promise they deepen. A module may disappear when its unique interaction vanishes, split when authority or use truly diverges, or become Infrastructure when its capability is more useful everywhere else.

**Organization path.** Source contribution stays a subordinate, verified path unless recurring Organization work earns a distinct promise. Each release must state who maintains submitted facts, what operational support exists, and what private person-side data is never returned.

**Expansion pressure.** The threshold for a new module protects simplicity. The danger is political permanence: once a release has a name, team, route, and audience, Buffalo Projects may preserve it after its best capability belongs elsewhere.

**AI role.** Models use Intelligence in module-specific ways and may provide a global command layer or prepare context handoffs. Any executing model remains a bounded Operator; the shared layer does not flatten every release into one generated interface.

**Failure mode.** The constellation becomes a suite, the shell fills with module navigation, cross-module work requires handoffs and copies, or “deep module” becomes an excuse to preserve historical product boundaries.

**What it teaches us.** Explicit modules can remain coherent if shared behavior is stronger than shared chrome and if absorption and retirement are treated as normal product moves.

### Direction K: the sealed intersection network

**Basic product shape.** Buffalo Projects holds or temporarily reads a sealed statement of what a person needs and compares it against public or deliberately published capability. Neither side browses the other's raw context. The product reveals only intersections that meet evidence, eligibility, disclosure, and relevance rules, then offers the smallest legitimate next action.

**First-use experience.** A person can state a bounded need such as “a hardware prototyping space accessible after 6,” “work that fits these constraints,” or “an Organization able to decide on this proposal.” Buffalo Projects returns one source-backed intersection or says none is credible. No public profile, marketplace listing, or retained request is required.

**Horizontal shell.** Need and hard constraints, matched capability, reason for intersection, disclosed fields, source and freshness, and next action remain stable. A disclosure preview shows exactly what the other side would learn before any contact or request.

**Modules.** Deep modules are private constraint handling, capability evidence, eligibility, matching, staged disclosure, request routing, and response receipts. Domain records retain their own semantics; there is no public feed of demand or supply.

**Interaction model.** People narrow or widen constraints, inspect why an intersection exists, reveal a selected excerpt, and authorize contact or action. Organizations publish what they can actually provide and receive only a bounded request they are eligible and willing to consider.

**Power-user path.** A person can keep owner-held constraint sets, establish disclosure policies, subscribe to newly valid intersections, compare several capability envelopes, and route selected requests. Repeated Organizations can maintain authoritative capability without learning aggregate private demand.

**Evolution path.** Jobs, funding, equipment, collaborators, procurement, education, services, and spaces all become different intersections between owner-held need and source-owned capability. Each new market strengthens matching only when its eligibility, availability, and decision authority are maintained.

**Organization path.** A public page can support an observed capability claim; a verified Organization may publish and maintain a capability envelope; accepting a routed request requires a separate operational contract. The Organization never receives raw searches, unmatched intent, inferred dossiers, or access purchased through ranking.

**Expansion pressure.** More credible capability and better local identity can improve every existing need. More unverified claims, paid incentives, or broad demand capture turn it into a lead marketplace. Density and source maintenance are harder constraints than interface flexibility.

**AI role.** Models compare sealed constraints with maintained Intelligence, explain matches, and propose minimum disclosure. They cannot weaken a disclosure policy, infer permission from relevance, or represent a match as acceptance by the Decision Owner.

**Failure mode.** Cold-start emptiness, false matches, spam, institutional demand extraction, pay-to-rank pressure, and sensitive inference can make the product actively harmful. A relevant intersection can also remain useless when no party is ready to act.

**What it teaches us.** Privacy-preserving intersection may be a stronger horizontal primitive than search or a marketplace. The key asset is not a public network; it is the ability to reveal just enough context for the next legitimate move.

### Direction L: the situated Buffalo interface

**Basic product shape.** Buffalo Projects is encountered through Buffalo itself. A place, event, tool, document, transit moment, or hosted Session exposes a signed, source-owned capability; a person's optional Project context shapes what appears. The first-party product remains available, but the city and its existing institutions become interaction surfaces.

**First-use experience.** Someone scans a marker at a makerspace tool, opens an Event pass, taps an Organization link, or arrives at a room and receives one exact interface: what is available here, who owns the rules, why it may matter, and what can be done now. Without Project context it remains a useful public source view.

**Horizontal shell.** Place or source identity, Host or Source Owner, time and geographic precision, current capability, applicable rules, Project relevance, disclosure state, and next action stay fixed across devices and hosts. The interface must degrade to accessible text and ordinary links.

**Modules.** Deep modules are signed source identity, place and time context, access and eligibility, equipment or service capability, Session coordination, proximity-safe Project lenses, and handoff back to owner-controlled work. The Map becomes the remote overview of the same situated layer.

**Interaction model.** People inspect, identify or decline a Project lens, reserve or prepare where permitted, bring a capability into their Project, and leave the interaction behind when the moment ends. Shared displays expose only public state; personal context stays on the person's device or in a scoped Projection.

**Power-user path.** Frequent users can establish trusted places, accessibility and schedule preferences, reusable check-in disclosures, device shortcuts, offline Project packets, and event-triggered handoffs. Hosts can operate repeated capability through the same signed source contract.

**Evolution path.** Working rooms add contextual preparation; spaces add equipment and access; Events add arrival, schedule, and follow-through; workforce adds commute and in-person services; education adds campus resources; civic work adds jurisdiction-specific next steps. New markets appear where physical context changes the answer.

**Organization path.** A Host controls its invitation, access, schedule, rules, and promises; verified source identity prevents a marker from conferring authority by appearance alone. Hosts receive only required transaction state or Project Owner-authorized disclosure, never ambient identity, movement, or relationship history.

**Expansion pressure.** More participating sources can make Buffalo itself easier to operate without growing a portal. Expansion also multiplies spoofing, accessibility, support, device, surveillance, stale-marker, and Host-liability risks; situated capability must remain optional and source-verifiable.

**AI role.** Models interpret public situation and an explicitly scoped Project excerpt to render the moment's interface. They must not infer identity from proximity, persist ambient observations by default, or treat the device holder as authorized for a consequential action.

**Failure mode.** It becomes QR-code clutter, a surveillance layer, a host marketing channel, or a brittle device demo. Many important Projects are not place-bound, so making situation universal would exclude remote and nonvisual use.

**What it teaches us.** The product need not own the destination where interaction occurs. Place and moment can initiate capability while the stable Project and authority grammar prevent each physical surface from becoming a disconnected app.

## Pressure test across the directions

This comparison is intentionally qualitative. A numerical score would hide the fact that the directions optimize for different kinds of simplicity.

The directions occupy different architectural layers:

| Layer | Directions that make it central |
| --- | --- |
| Shell or public front door | Adaptive goal field, living Project document, command environment, live Buffalo model, release constellation |
| Continuation | Project pulse |
| Delegation and authority | Outcome contract |
| Distribution | Capability mesh, situated Buffalo interface |
| Collaboration | Temporary action room |
| Decision instrument | Possible-next-state simulator |
| Private matching and disclosure | Sealed intersection network |

A coherent product combination chooses a legible front door and adds only the layers its real work earns. Examples worth testing against each other include a release constellation with pulse continuation; a living document with outcome contracts; an adaptive field with simulation; or a first-party goal field distributed through the capability mesh. Treating every layer as top-level navigation would reproduce the suite failure in a more abstract vocabulary.

| Direction | What stays simple | Where depth accumulates | What expansion naturally becomes | What it resists | Primary structural risk |
| --- | --- | --- | --- | --- | --- |
| Adaptive goal field | One intake and one current move | Generated views and capability composition | Another view or move inside the same goal | Permanent navigation growth | Disorientation and opaque routing |
| Living Project document | Start with an artifact already understood | Blocks, transformations, and accumulated context | Another live behavior inside the Project | Forced setup and app switching | Document sprawl and hidden workflow state |
| Project pulse | No dashboard and little routine attention | Monitoring, relevance, and exception handling | Another meaningful trigger | Engagement feeds | Noise, privacy leakage, and shallow action |
| Command environment | One invocation grammar | Typed verbs, objects, and expert composition | Another command or domain-specific verb | Visible feature proliferation | Discoverability and unsafe nondeterminism |
| Live Buffalo model | One shared local field | Place, time, relationships, and scenarios | Another consequential layer in the same place model | Disconnected local directories | Map theater and false geographic precision |
| Outcome contract | One result and one supervision pattern | Permission, preparation, execution, and recovery | Another bounded result family | Agent-management UI | Premature autonomy and service complexity |
| Capability mesh | Invoke from wherever work already happens | Contracts, adapters, provenance, and interoperability | Another authoritative capability or host | Portal proliferation | Weak first-party product and protocol fragmentation |
| Temporary action room | One outcome and temporary participants | Coordination, decisions, and follow-through | Another scoped participant or tool | Permanent community and tenant models | Project-management sprawl and lingering access |
| Possible-next-state simulator | One decision at a time | Constraints, branches, and observed calibration | Another domain consequence in the same model | Static recommendation lists | Persuasive fiction and modeling overhead |
| Release constellation | Very few legible public products | Deliberately deep task-specific modules | A deeper existing module, then rarely a new one | Universal-shell compromise | Suite formation and historical inertia |
| Sealed intersection network | One relevant match and one disclosure choice | Eligibility, matching, and staged disclosure | Another credible capability that can meet owner-held need | Public profiles and demand feeds | Cold start, spam, and sensitive inference |
| Situated Buffalo interface | One capability at the relevant place or moment | Source identity, access, and contextual handoff | Another source-owned physical interaction | Portal-only distribution | Surveillance, spoofing, and accessibility |

The operating differences are sharper than the shell differences:

| Direction | Persistence required | First-value latency | Private-data and authority surface | Organization and operating burden | Accessibility / recovery pressure | Evidence that would falsify it |
| --- | --- | --- | --- | --- | --- | --- |
| Adaptive goal field | None initially; optional continuity | Short if routing is good | User prompt; rises when actions begin | High model, evaluation, and renderer work; low initial source burden | Generated layouts need stable focus, fallback, and undo | A fixed source-backed journey is faster, clearer, or more useful |
| Living Project document | None for first artifact; high for live continuity | Short from existing material | Potentially broad private document context; actions remain separate | Moderate source burden; high block, sync, and staleness work | Long documents, concurrency, and corrupted state need strong recovery | Plain portable Markdown produces equal action and return |
| Project pulse | Explicit time-bounded retention | Immediate Brief, delayed continuation value | Retained standing question; usually low external authority | High monitoring and relevance work; low source burden | Notification access is strong; false interrupts and deletion failure are costly | Deltas are rarely relevant or do not improve voluntary return |
| Command environment | None for search; optional history and Projects | Fast for known tasks | Command text and selected objects; authority varies by verb | Moderate contract and documentation work | Excellent keyboard potential; mobile discoverability and dangerous-command recovery are hard | Novices cannot discover capability or equivalent commands change meaning |
| Live Buffalo model | None for public use | Fast when place matters | Mostly public data until a Project lens is applied | Very high source, identity, geography, and rendering work | Requires a complete nonvisual list and honest precision | Geography rarely changes the next decision |
| Outcome contract | One-shot expiry or deliberate Project continuity | Medium: boundary before work | Often sensitive facts and high external authority | Very high operations, evaluation, exception, support, and recovery burden | Compact review can work well; one missing Receipt can be severe | Permission costs exceed saved work or delivery remains bespoke |
| Capability mesh | None for one-shot calls; scoped Projections for continuity | Host-dependent | Highest cross-host disclosure and credential risk | High Organization integration and protocol support burden | Quality, accessibility, cancellation, and recovery vary by host | Outside composition does not occur or direct feedback becomes too weak |
| Temporary action room | Temporary shared state with explicit expiry | Medium | Minimum participant Projections and multi-party authority | High coordination, lifecycle, and access-revocation burden | Concurrent use and post-room recovery need deliberate design | Creating the room takes more effort than completing the work |
| Possible-next-state simulator | Optional for one comparison; useful for calibration | Medium | Constraints may be highly sensitive; low authority until commit | High modeling, source, uncertainty, and evaluation work | Dense comparison and mobile use are difficult; branches need safe rollback | Branches do not change decisions or improve calibration |
| Release constellation | None until a release needs it | Usually shortest | Domain-specific and therefore easier to bound | Craft and stewardship multiply by module | Can be excellent per release; cross-module recovery may split | People repeatedly reconstruct context across releases or modules lose distinct use |
| Sealed intersection network | None for one-shot; optional owner-held constraints | Medium | Sensitive need is deliberately sealed; routing adds external authority | High verification, capability maintenance, abuse, and support burden | Simple match views are accessible; disclosure mistakes are severe | Credible intersections remain rare or requests produce spam and regret |
| Situated Buffalo interface | None publicly; scoped excerpt for personalization | Very short at the right moment | Location, device, and access context are sensitive | High Host, field-support, marker, and source-maintenance burden | Offline, nonvisual, no-device, spoofing, and stale-marker recovery are essential | Physical context seldom improves the action enough to justify the trust cost |

### What happens when scope triples

The directions reveal four materially different expansion mechanics:

1. **Composition:** the adaptive field, living document, and simulator combine more capabilities around the same owner-held context. They get stronger when capabilities interoperate, but coherence depends on a strict renderer and state grammar.
2. **Accumulation:** the live Buffalo model and Project pulse become more valuable as Intelligence, relationships, and changes accumulate. They get stronger only if relevance and source quality improve faster than record and alert volume.
3. **Operational reuse:** the outcome contract and action room reuse permission, preparation, decision, Attempt, Receipt, and recovery. They get stronger through repeated exception knowledge, but can conceal a large manual service operation.
4. **Distribution and specialization:** the capability mesh and release constellation let deep capability live in different hosts or modules. They get stronger through reach and specialization, but can split the product identity and state.

The command environment is a fifth mechanism: **linguistic compression**. It can expose all four expansion types through one grammar, but it cannot repair incoherent objects, permissions, or operations underneath.

## Product shape map

This map separates the stable product grammar from the front door, renderers, and capabilities that can change around it.

```text
                                     BUFFALO PROJECTS
                                            │
                     ┌──────────────────────┴──────────────────────┐
                     │                                             │
          PUBLIC, SOURCE-BACKED FIELD                   OWNER-CONTROLLED WORK
          Jobs · Events · Organizations                 ephemeral intent
          Places · programs · later domains             becomes a Project only by choice
                     │                                             │
                     └──────────────────┬──────────────────────────┘
                                        │
                              RELEVANT CURRENT MOVE
                        source · freshness · uncertainty
                         why it matters · legitimate action
                                        │
             ┌──────────────────────────┼──────────────────────────┐
             │                          │                          │
          INSPECT                    PREPARE                     OPERATE
     search · compare · map       brief · document · packet    Permission · Attempt
     timeline · simulation        plan · generated interface   Receipt · recovery
             │                          │                          │
             └──────────────────────────┼──────────────────────────┘
                                        │
                              OWNER DECISION / RESULT
                                        │
                  ┌─────────────────────┴─────────────────────┐
                  │                                           │
            work ends here                              work stays active
            no account needed                 changed reality creates the return
                                                        Project pulse
```

### What can be chosen independently

```text
PUBLIC FRONT DOOR — choose one dominant invitation
├── Adaptive goal field       “What are you trying to move?”
├── Living Project document   “Bring what you are already working on.”
├── Live Buffalo model        “See what in Buffalo connects to this.”
├── Release constellation     “Use one of a few deeply made products.”
└── Command environment       “Find or do anything through one grammar.”

CONTINUATION — attach only after value
└── Project pulse             changed reality · decision due · reply · exception

AUTHORITY — deepen only after trust and repetition
└── Outcome contract          desired result · bounds · approval · Receipt · recovery

COLLABORATION — create only when another participant helps
└── Temporary action room     one outcome · minimum Projection · explicit expiry

DECISION DEPTH — invoke only when it changes the choice
└── Simulator                 current reality · branches · assumptions · commit

DISTRIBUTION — let capability travel without moving the private Project
├── Capability mesh           external agents · source sites · APIs · calendars
└── Situated interface        rooms · events · tools · places · physical moments

MATCHING — reveal the minimum useful intersection
└── Sealed intersection       private need ↔ authoritative capability
```

The front-door choice is consequential. The other layers can be earned independently and should not become equal navigation.

### Where current surfaces move

| Current surface | Possible future role | Could merge into | Should remain distinct when |
| --- | --- | --- | --- |
| Map | Spatial renderer over source-backed objects and Project constraints | Adaptive field, live Buffalo model, explicit discovery release | Geography materially changes the decision and the complete list remains accessible |
| Jobs | Typed public-record domain with search distribution and a source-owned application action | Discovery field; application preparation inside a selected Job or Project | Opening semantics, employer authority, freshness, and application lifecycle remain distinct |
| Events | Typed public-record domain with occurrence, Host, place, and registration semantics | Discovery field; schedule or Session context inside a Project | Host authority, recurrence, cancellation, and registration remain distinct |
| Buffalo Apply | Preparation Capability and later bounded action contract | Selected Job, living Project, or outcome contract | It earns independent demand and distribution outside a selected Buffalo Job |
| Projects | Optional owner-controlled continuity | Living document, adaptive field, pulse, room, simulator | Always distinct from public records and separately shared Projections |
| Your work | Return surface for deliberately retained Projects | Project pulse or current-move surface | More than one active Project needs switching, recovery, or permission management |
| Working sessions | Temporary delivery and collaboration form | Action room or situated interface | Host, access, schedule, conduct, and follow-through need explicit bounded state |
| Organizations | Source identity, capability publisher, Operator, or Decision Owner depending on the surface | Public field and capability lattice | Each authority role, verified claim, and operational contract must remain separate |
| Sources | Provenance and current evidence underneath every relevant claim | Nothing | Always; source identity cannot disappear into generated relevance |
| CLI, MCP, APIs | Adapters over canonical objects and capabilities | Capability mesh | Protocol-specific transport needs support without becoming a product line |

### How new scope enters without creating another suite

```text
NEW POSSIBILITY
      │
      ├── Is it only new source-backed subject matter?
      │         └── Add a typed record or relationship inside the public field.
      │
      ├── Does it change how an existing object is understood?
      │         └── Add a renderer, lens, comparison, or simulation.
      │
      ├── Does it repeatedly prepare useful work?
      │         └── Add Capability inside the current Project or object.
      │
      ├── Does it perform a consequential external Action?
      │         └── Use Permission → Attempt → Receipt → recovery.
      │
      ├── Does another participant materially help one outcome?
      │         └── Create a temporary action room with a minimum Projection.
      │
      ├── Does it work better at another trigger or host?
      │         └── Add an adapter or situated renderer, not another product.
      │
      └── Has it earned a distinct recurring promise, interaction,
          authority boundary, distribution path, and repeated use?
                ├── No: deepen or absorb it.
                └── Yes: consider a new explicit module.
```

### The compact architecture hypothesis

```text
typed source objects
        ↓ relevance
ephemeral owner intent ── deliberate continuation ──> owner-controlled Project
        ↓                                                   ↓
smallest useful renderer                            scoped Projection only
        ↓                                                   ↓
prepared move ── Permission ── Attempt ── Receipt ── separately observed Result
        ↑                                                   │
        └──────────── changed reality / exception ──────────┘
```

The stable layer is not one universal screen. It is the relationship among typed source reality, owner-held context, the current move, authority, factual action state, and recovery. Everything else can deepen, combine, travel, or disappear.

### Structures that remain orthogonal rather than becoming front doors

Several radical families should stay in the design space without being promoted to a universal product shape:

- **Minimum-disclosure matching:** Direction K shows how sealed owner-held intent could meet public or explicitly shared capability without producing a demand feed. Retain the staged-disclosure mechanism across other shapes; do not select the network as a center until cold start, recipient quality, spam, and disclosure regret are disproved.
- **Receipts-first local memory:** Buffalo Projects learns where real local workflows block, recover, and succeed instead of only indexing what exists. This could become the strongest compounding operational asset across applications, permits, grants, registrations, and bids. It cannot be the first-use shell because it requires real Attempts, strict privacy, correction, and enough coverage to avoid survivor bias.
- **Trigger-native physical rendering:** Direction L shows how capability can appear at a room, event, tool, building, or moment through a signed code, device, voice interaction, or nearby display. Retain physical context as a distribution and rendering mechanism; do not select it as the universal shell because accessibility, spoofing, Host authority, and field support remain decisive constraints.
- **Zero-interface policy layer:** trusted routine work disappears and only exceptions return. This is the possible mature state of the pulse and outcome-contract directions, not a credible cold-start promise. It must be earned one narrow workflow at a time.
- **Reverse request routing:** a Project Owner reveals a bounded need to a small eligible set of sources. This can test whether demand organizes supply better than browsing. It should remain a private action pattern unless repeated use proves that spam, disclosure, selection, and institutional capture can be controlled.

These structures matter because they can change the value of any chosen front door. They do not need permanent navigation to become consequential.

## Organization integration is a lattice, not a second product

Organization participation has three authority lanes that must not collapse into a maturity ladder:

1. **Observed source.** Buffalo Projects can attribute a public page, feed, calendar, sitemap, or other Source Claim without implying that the Organization participates, verifies Buffalo Projects' representation, or authorizes an operation.
2. **Verified contribution.** An authenticated representative can correct or publish bounded facts the Organization owns. Verification, review, publication, maintenance, revocation, and staleness remain explicit.
3. **Authorized operation.** A separately verified capability Operator can read, prepare, or perform a stated operation. Its inputs, credentials, allowed effects, Decision Owner, task state, idempotency, cancellation, receipt, support, and recovery are part of the contract.

Within those lanes, several dimensions can deepen independently:

| Dimension | Possible progression | Does not imply |
| --- | --- | --- |
| Currency | page → feed → change event | Verified representation or operational authority |
| Structure | prose → typed record → stable identifiers and provenance | That the claims are current or complete |
| Authority | attributed source → verified representative → verified Operator | Broader access to people or Projects |
| Actionability | read → prepare → request approval → perform bounded action | Decision ownership or successful Result |
| Rendering | link → Buffalo-owned native view → source-supplied declarative view | Permission to execute arbitrary code or UI |
| Task state | one-shot response → status → cancellation and recovery → event update | Permission to reveal private Project state |

A dependable feed may be more valuable than an agent endpoint; “agentic” is not a maturity rank. An Organization should not need a Buffalo Projects dashboard to start. More integration should buy more currency, precision, actionability, and source-owned task state. Outcome feedback is limited to the Organization's own operation or an explicit Project Owner disclosure—never individual searches, private intent, unmatched demand, inferred dossiers, or payment-linked ranking.

## A deeper horizontal hypothesis

Because every direction was explored inside Buffalo Projects' accepted ownership and action grammar, recurrence here is a product hypothesis, not independent proof of a schema. The following envelope is one useful way to express the state several directions need:

```text
Project envelope
├── Project Owner and private source state
├── separately authorized Projections by recipient, purpose, fields, duration, and revocation
├── desired change
├── current reality and constraints
├── source-backed context
├── standing questions and triggers
├── allowed disclosures and actions
├── participants and capabilities
├── attempts, state, and exceptions
└── attributed Receipts, separately observed Results, and recovery
```

This does **not** mean every interaction becomes a stored Project or that this envelope should become a database aggregate. A first question can remain ephemeral. The hypothesis is that work which earns continuity benefits from owner-held context independent of any one renderer.

The Organization-side dual is a capability envelope:

```text
Capability envelope
├── claim provenance and Source Owner
├── authenticated capability Operator
├── Decision Owner where applicable
├── what can be provided or done
├── eligibility and required inputs
├── current availability and freshness
├── interaction and action endpoints
├── authorized operation, allowed effects, and disclosure rules
├── task state, cancellation, and recovery
├── Attempt state and attributed Receipt
└── separately observed Result, when one exists
```

Horizontal interaction may be the safe meeting of a deliberately scoped Project Projection and a capability envelope. The homepage, conversation, generated UI, document, notification, room, and external agent are candidate renderers and distribution surfaces. An ephemeral one-shot answer remains an explicit holdout: it can use public Intelligence and user-supplied context without either envelope becoming durable.

## Selected experiments that preserve divergence

These are neither roadmap nor ranking. They are deliberately paired tests so the more elaborate architecture must beat a simpler control:

1. **One-shot Brief vs seven-day Project pulse.** Give both groups the same first source-backed Brief. The pulse group can separately authorize retention of the minimum standing question for seven days, see what is retained, and revoke it; the data expires and is deleted at the end unless the owner deliberately chooses another use. Compare immediate usefulness, later relevance, voluntary return, notification regret, and whether a real Project decision changed.
2. **Official source action vs generated native action.** For one verified source-owned capability, compare a clear official link or form with a Buffalo-owned generated interface built from trusted components. Keep the same source, authority, and task. Compare completion, correction, abandonment, accessibility, source support burden, and recovery—not interface novelty.
3. **Direct source-backed search vs private reverse request.** Compare what Buffalo Projects can find without contacting anyone with one tightly bounded request routed only after Project Owner approval and recipient eligibility. The request is an ADR 0003 Probe: stable references, idempotent delivery, rate limits, exact disclosure preview, recipient opt-out, Attempt Receipt, and no undisclosed routing or demand aggregation.
4. **Portable plain Markdown vs living Project.** Give the same owner-held Brief as ordinary Markdown and as an interactive document with one live source, one computation, and one prepared action. Compare comprehension, portability, later reconstruction, staleness, correction, and whether the extra machinery changes action or return.

Across all four, observe time to first value, action taken, voluntary return, reported Project progress, false relevance, permission regret, source or Organization burden, hidden operating labor, accessibility, and recovery. None of these experiments authorizes a permanent Project schema, retained private corpus, Organization product, generated-UI system, or external Action beyond its stated boundary.

The current `/design/participation-modes` study represents only the universal-intent-router plus Project-pulse family. It should not be treated as the chosen horizontal model until alternatives and their controls have been made real and compared through observed use.

## Convergence after divergence

The twelve directions do not point to one inevitable interface. They do reveal a smaller set of structures that survive radically different product shapes.

### Strongest underlying product structures

The structures below have different evidence status:

- **Required by accepted trust decisions:** Project Owner authority, separate Projections, distinct source semantics, explicit Permission for consequential Actions, honest Attempts and Receipts, source provenance, and no private-demand access by implication.
- **Suggested repeatedly by the directions:** an ephemeral-to-durable Project envelope, typed objects with shared behaviors, replaceable renderers, event-driven continuation, and progressive source participation.
- **Still requiring product evidence or a later architecture decision:** accountless durable Project possession, the exact portable format, cross-host Projection contracts, generated UI grammar, capability envelopes, persistent monitoring, and any new module or action protocol.

1. **An ephemeral-to-durable Project envelope.** A first answer, search, comparison, save, or Session can remain disposable. Work that earns continuity can become an owner-possessed Project carrying desired change, current reality, constraints, evidence, decisions, permissions, history, and results. This structure supports the adaptive field, document, pulse, contract, room, simulator, mesh, and explicit modules without deciding which one becomes the shell.
2. **Typed source objects with a narrow shared behavioral contract.** Jobs, Events, Organizations, Places, programs, grants, permits, and later records should not collapse into one Opportunity schema. They can still share identity, source, freshness, inspect, relate, compare where meaningful, attach, watch, correct, and invoke a legitimate next action. This is the strongest substrate for cross-market expansion without semantic dishonesty.
3. **A decision, authority, and receipt grammar.** Proposed move, required disclosure, Decision Owner, Permission, prepared Action, Attempt, exception, Receipt, Result, Follow-through, and recovery recur across more future workflows than any subject category. This is the strongest current candidate for stable horizontal behavior as Buffalo Projects gains more model-operated Capability.
4. **Replaceable renderers around stable state.** Map, list, document, comparison, timeline, notification, command result, generated form, temporary room, external agent, and physical encounter can all render the same bounded context. The renderer can change; source, ownership, permission, current move, factual state, and recovery cannot.
5. **Event-driven continuation.** The honest reason to return is that reality changed, a decision is due, an external party responded, work became blocked, or promised follow-through completed. A generic dashboard or feed is not required for continuity.
6. **Independent source-side participation lanes.** Buffalo Projects may first observe an Organization's public Source Claims. Verified contribution and authorized operation are separate grants, not higher rungs implied by observation. Within each lane, currency, structure, rendering, actionability, and task delivery can deepen independently. This lets the person-side product stay small while source capability becomes deep without manufacturing authority.
7. **A strong first-party reference product with distributed capability.** The capability mesh is strategically powerful only if Buffalo Projects keeps a direct product that demonstrates quality, earns trust, creates distribution, and reveals failures. “Available everywhere” and “coherent somewhere” are both required.

### Interaction principles shared by the strongest directions

- Begin with a person's object, artifact, question, or desired change—not a required mode, account, ontology, or agent configuration.
- Deliver useful one-shot value before asking whether the work should persist.
- Keep the current move and changed-since-last-time more prominent than activity or product navigation.
- Let natural language compile into objects, views, or inspectable operations; do not make a transcript the permanent information architecture.
- Keep generated UI inside a trusted component and behavior grammar. Stable placement matters for source, uncertainty, permission, consequential controls, receipts, and recovery.
- Use shared verbs more aggressively than shared nouns. `Inspect`, `compare`, `attach`, `prepare`, `authorize`, `watch`, `correct`, and `recover` can cross domains while their records retain distinct meaning.
- Make power accumulate through commands, reusable constraints, saved lenses, policies, branches, and portable context—not through more chrome.
- Attach action where relevance appears. Do not make `Act`, `AI`, `Automations`, or `Agents` into destinations.
- Treat modules, generated views, and external hosts as replaceable compilations. Treat ownership, authority, evidence, and factual state as durable.

### Major tensions that remain unresolved

| Tension | One pole | Other pole | Product consequence |
| --- | --- | --- | --- |
| Stable modules vs fluid interfaces | Learnable depth and spatial memory | Capability without permanent chrome | Use a stable frame and pinning; let only the task center reshape |
| Object-first vs goal-first | Makes Buffalo legible and browsable | Keeps the product aimed at progress | Typed objects should serve an active aim without requiring one for public discovery |
| Destination vs distributed mesh | Direct trust, craft, learning, and identity | Trigger-native reach and composition | Keep a first-party reference experience while state and capability travel |
| Explicit control vs ambient delegation | Comprehension and authority | Less effort and attention | Hide labor, not effect, uncertainty, permission, exception, or recovery |
| Continuity vs privacy | Better future answers and monitoring | Owner control, deletion, and freedom from surveillance | Make persistence deliberate, purpose-bound, portable, and revocable |
| Horizontal grammar vs domain truth | Transferable behavior and power-user skill | Correct lifecycle and source authority | Share interactions and action states; keep record semantics distinct |
| Place-first vs Project-first | Buffalo-specific relationships and physical reality | Nonspatial goals and durable private context | Use Map as a powerful renderer, not the definition of every Project |
| Explicit releases vs absorption | Legible promises and deep craft | Fewer boundaries as capability spreads | Give every module a continuing burden of proof and an exit path |
| Simulation vs action | Explore more possibilities cheaply | Avoid persuasive fiction and delay | Branch freely; commit only through sourced facts, owner choice, and real Attempts |
| Retention vs disappearance | Return can improve continuity and learning | The product should remove work, not capture attention | Measure useful re-entry and Project progress, not visits in isolation |

### Which structures appear most capable of evolving without losing simplicity

The strongest current product hypothesis is not one of the twelve directions. It is the combination of:

- the **owner-controlled Project envelope** for continuity;
- the **typed object field** for source-backed local reality;
- the **decision, Permission, Attempt, Receipt, and recovery grammar** for consequential capability;
- the **Project pulse** for honest return; and
- the **capability mesh** for expansion beyond one application.

This is a hypothesis to test without promoting a schema or accepted architecture. It does not require Buffalo Projects to expose Projects as the homepage, turn Buffalo into a graph browser, launch an automation dashboard, or commit to current agent protocols. It allows three especially capable public shapes to be compared without assuming they need the same substrate implementation:

1. **Adaptive goal field:** the strongest candidate for keeping first use small while capability grows dramatically. Its decisive risk is loss of predictability.
2. **Living Project document:** the strongest candidate for portability, progressive depth, and making the person's work—not Buffalo Projects—the center. Its decisive risk is collapsing complex state into document sprawl.
3. **Release constellation:** the strongest candidate for near-term legibility and exceptional module craft. Its decisive risk is hardening today's products into tomorrow's suite.

The outcome contract is likely the strongest later agent-native layer once narrow workflows have earned delegation, evaluations, and recovery. The live Buffalo model and simulator are compelling deep instruments, but neither should govern work for which place or counterfactual modeling does not change the answer. The command environment is high-leverage connective tissue, not enough product by itself. The temporary action room is a valuable bounded collaboration form, not a permanent social structure.

The resulting product thesis is deliberately narrower than a final interface decision:

> Make owner-held intent portable; let only a deliberately scoped Projection meet typed, authoritative local capability; keep the owner's current decision stable; and render only the interface the moment needs.

This makes expansion strengthen the same context, behaviors, and operating knowledge instead of increasing the number of places a person must understand. It also changes the retention objective. Buffalo Projects should not optimize for return to Buffalo Projects; it should make Projects keep moving. A return is valuable only when changed reality, a decision, collaboration, exception, or result needs the owner.

## What would change the decision

Reconsider the portable Project/capability synthesis if the one-shot holdout is consistently as useful as retained continuity; meaningful current context cannot be retained without unacceptable privacy cost; Organizations cannot express capability more usefully than public pages; cross-surface continuity creates more confusion than value; or the useful work depends on relationships and judgment that cannot be represented safely enough to compose.

Deepen it if a retained Project makes later answers materially better, external changes produce useful returns without notification fatigue, Organizations can begin with existing public sources and progressively improve precision, one capability works across first-party and external surfaces, and receipts or outcomes improve later guidance without transferring ownership of private work.

## Contradictions and coverage limits

- Current standards are moving quickly. A2UI, MCP Apps, A2A, NLWeb, and agentic-payment protocols may converge, fragment, or change incompatibly.
- Vendor announcements establish shipped or previewed capability under their stated conditions, not neutral evidence of retention or safe autonomy.
- Local-first and malleable-software research provides strong ownership and composition ideas but does not remove the operational burden of identity, synchronization, schema evolution, or support.
- Agent networks reduce bespoke integration while creating network-level security and provenance failures that single-agent evaluations miss.
- No user interviews, retention cohorts, Organization integration tests, or live Buffalo Project outcomes were conducted for this note.
- This note depends on the company thesis in the August 30 frontier-infrastructure research but supersedes no earlier research or accepted decision.
