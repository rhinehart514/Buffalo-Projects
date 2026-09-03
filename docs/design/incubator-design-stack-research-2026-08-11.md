# Buffalo Projects incubator — design stack research

**Decision date:** 2026-08-11

**Scope:** research, prototyping, design systems, implementation, accessibility,
and quality assurance for the current Buffalo Projects incubator.

**Current offer:** a free, in-person working incubator for 12 people in
Buffalo. It supports unfinished work of many kinds; it is not an AI program, a
startup accelerator, or a software-product funnel.

> **Frontier research update:** five independent research tracks completed
> after this stack audit changed the order of work. The room and the
> Buffalo Projects / 469 Workshop relationship must be proven before the typed
> program system is built. See
> [`frontier-room-design-research-synthesis-2026-08-11.md`](frontier-room-design-research-synthesis-2026-08-11.md).

## Executive decision

Keep the code foundation. Change what the design stack optimizes for.

Buffalo does **not** need a component-library migration, design-file handoff,
Astro split, Storybook migration, or more visual effects to launch the
incubator well. It needs a code-native evidence loop from a real prospective
participant to a tested interface, a prepared physical room, changed work, and
a better next session.

The recommended stack is:

1. **Truth and research:** current program documents, conversations with
   prospective participants, observed intake attempts, and real-session
   evidence.
2. **Exploration:** disposable browser prototypes and generated variants,
   reviewed in the actual runtime rather than handed off through design files.
3. **System:** DTCG token JSON → Style Dictionary → Tailwind CSS v4 variables;
   owned React components using native HTML, CVA, and Base UI where behavior is
   genuinely complex.
4. **Motion:** CSS and the browser platform first; Motion only for coordinated
   state changes. No shaders or smooth-scroll theater on the landing or intake.
5. **Proof:** the live `/design` route, Playwright behavior and screenshots,
   official axe integration, manual keyboard/zoom/screen-reader/touch review,
   and usability sessions with people the incubator is actually for.
6. **Frontier room loop:** one truthful program model renders public, print,
   participant, and operator artifacts; consented evidence from the room makes
   the next room more prepared while the technology recedes during the work.

The most urgent work is not a new dependency or interface expansion. It is to
clarify Buffalo's distinct role relative to the active 469 Workshop, run a
two-session prepared-return trial, and prove that one useful capability can
transfer to another project. The landing and interest flow still need truthful,
accessible behavior, but that is a release floor rather than frontier proof.

## The design problem

### Actual person and trigger

A person in or near Buffalo has an idea, project, practice, business,
experiment, or unresolved piece of work. They may not call themselves a
founder, builder, technologist, or creative. They may be a beginner. They see a
link or local notice and need to decide whether this room is meant for them and
whether expressing interest creates an obligation.

### Required action and system behavior

They should be able to:

1. recognize that their kind of unfinished work belongs;
2. understand the practical offer—free, in person, 12 people, twice monthly,
   5–8 PM, 469 Franklin Street;
3. understand what it is not—no equity, pitch day, startup requirement, AI
   requirement, or product funnel;
4. express interest without performing certainty or writing an application;
5. receive a truthful confirmation and know what happens next.

The interface asks only what is needed to continue the conversation, preserves
input through errors, announces validation accessibly, and returns an explicit
receipt. It does not imply that dates, participants, outcomes, or an active
program exist before they do.

### Finished result and evidence

The person can accurately explain the offer in their own words, finishes the
interest flow without help, and understands the confirmation. Evidence is a
completed interest record plus observation notes—not animation, engagement
theater, or a generic design-system score.

## Repository audit

| Layer | Current implementation | Assessment |
|---|---|---|
| Application | Next.js 15.5, React 19.2 | Keep. More than sufficient. |
| Styling | Tailwind CSS 4.3 with `@theme` plus retained JS config | Keep the hybrid temporarily; document and reduce it deliberately. |
| Tokens | DTCG JSON, Style Dictionary 5.4, generated TS, HSL CSS, and Tailwind theme CSS | Strong. Code remains the authority. |
| Components | About 72 local UI files, CVA, Base UI 1.5, small Radix use | Keep owned components. Update Base UI within v1; avoid a second behavior layer. |
| Workshop | `/design` plus Ladle 5; only six Ladle stories | `/design` is the real contract. Ladle is a small sandbox, not complete documentation. |
| Motion | Motion 12, Lenis, Vaul, Paper Design shaders | Capable but excessive for the incubator front door. |
| Icons/type | Phosphor and Geist | Sound; re-test treatment so it does not default to “AI SaaS.” |
| Browser tests | Playwright 1.55 and many specs | Strong harness; launch CI runs only a narrow legacy set. |
| Visual regression | `/design`, seeded public record, and `/app` | Exists, but normal CI does not run it and it misses the incubator flow. |
| Accessibility | `axe-playwright`, WCAG 2.0/2.1 A/AA tags | Move to official integration and WCAG 2.2 AA. |
| Design medium | Browser, code, generated artifacts, and room rehearsals | Deliberately no Figma. Executable behavior is the source. |

The audit also found stale documentation: the token compiler said the generated
Tailwind v4 theme was unimported although `globals.css` imports it, and the old
stack document described screenshot baselines as future work although the spec
exists. A stack document not reconciled with code cannot govern decisions.

## Recommended stack

### 1. Product truth and research

The first design tool is agreed truth. `MISSION.md`, `POSITIONING.md`, and
`DESIGN.md` govern claims. Prototypes must not invent selection, an active
cohort, outcomes, dates, or a technology requirement.

Keep one lightweight Markdown record per research round:

- question being tested;
- participant context without unnecessary personal detail;
- what they believed before interacting;
- what they did, including abandonment and error recovery;
- what they believed afterward;
- decision supported by the evidence;
- artifact or test changed as a result.

Do not build research bureaucracy before participants exist. A dated note and
consented recording or transcript is enough. The goal is to stop recollection
from replacing evidence.

### 2. Exploration and prototyping

Use the cheapest medium that answers the question.

| Question | First medium |
|---|---|
| Does “incubator” include my kind of work? | Copy variants in short interviews. |
| Can someone understand the offer and next step? | Static phone/desktop prototype. |
| Can someone complete intake and recover from errors? | Browser prototype with real form semantics. |
| Does a transition preserve context? | Code prototype with reduced-motion behavior. |
| Are visual directions materially different? | Disposable HTML/CSS variants, then one production direction. |

Add an **Incubator** section to `/design` containing:

- landing at narrow and wide widths;
- interest form empty, partial, invalid, submitting, failed, and confirmed;
- long name and project-description inputs;
- keyboard focus and reduced motion;
- offline/server-error recovery;
- truthful “planning now” state;
- announced dates only once true.

A prototype is promoted with production semantics and tests or deleted when its
question is answered.

### 3. Tokens and Tailwind

Keep the current source graph:

```text
src/tokens/source/*.tokens.json  (DTCG)
                 │
                 ▼
         Style Dictionary 5.4
       ┌─────────┼───────────┐
       ▼         ▼           ▼
  TypeScript   CSS ramps   Tailwind @theme
```

Decisions:

- DTCG JSON stays the authored token authority.
- Style Dictionary stays the compiler.
- Do not add a visual token editor or second authoring authority.
- Keep semantic variables close to product meaning: background, foreground,
  border, focus, action, error, success, and quiet text.
- Do not encode speculative AI, agent, live, or cohort concepts globally.
- The `@theme` + `@config` setup is a valid transitional hybrid, not a fully
  CSS-first migration. Remove duplication only when mechanical and verified.
- Run the token build in CI and fail if committed output drifts.

The DTCG 2025.10 format is a stable Final Community Group Report, not a W3C
standards-track Recommendation. Tailwind documents `@theme` as creating both
utilities and regular CSS variables.

Sources: [DTCG format](https://www.designtokens.org/tr/2025.10/format/),
[DTCG report status](https://www.designtokens.org/technical-reports/),
[Tailwind theme variables](https://tailwindcss.com/docs/theme), and
[Style Dictionary changelog](https://github.com/amzn/style-dictionary/blob/main/CHANGELOG.md).

### 4. Components and behavior

Use the lowest safe layer:

1. semantic HTML and native controls;
2. a small local component with CVA for real repeated variants;
3. Base UI for dialogs, menus, selects, popovers, comboboxes, and other
   difficult focus/keyboard behavior;
4. another dependency only after the preceding layers fail a concrete need.

Update Base UI within v1 after its uses pass interaction and accessibility
tests. Its current line continues to improve APG keyboard alignment, drawers,
and complex inputs. It is headless and Tailwind-compatible.

Do not migrate to React Aria now. It is credible and shadcn now supports it,
especially for internationalized date, number, and collection behavior, but
Buffalo has no demonstrated requirement worth running two behavior systems.
Reconsider when a concrete interaction or localization need is measurable.

Forms should follow document order, use `fieldset`/`legend` for groups,
preserve values after errors, and focus a useful error summary after submission.

Sources: [Base UI overview](https://base-ui.com/react/overview/about),
[Base UI releases](https://base-ui.com/react/overview/releases),
[shadcn changelog](https://ui.shadcn.com/docs/changelog),
[GOV.UK validation](https://design-system.service.gov.uk/patterns/validation/),
and [USWDS forms](https://designsystem.digital.gov/components/form/).

### 5. Visual language, type, icons, and imagery

Keep Geist and Phosphor unless testing finds a legibility or brand problem. The
risk is combining true black, Geist, cobalt, glass, shaders, and dashboard
composition until the incubator resembles a generic AI developer product.

Explore within the “workshop-door notice” doctrine:

- information like a working notice, session sheet, or shop ticket;
- restrained ink/paper contrast rather than luminous software surfaces;
- one functional blue for links, focus, and primary action;
- documentary material only when real: room, work tables, tools, hands, notes,
  and consented session evidence;
- no fake portraits, generated workshop scenes, vanity metrics, activity
  feeds, or “AI texture.”

The landing must work without photography. Real images can become proof once
real sessions exist; consent, captions, alt text, and a non-image equivalent
are part of the asset workflow.

### 6. Motion

Motion should explain real change without delaying the person. Use CSS/WAAPI
for local states, View Transitions progressively when continuity aids
comprehension, and Motion for coordinated React state changes. Keep Vaul only
where a mobile sheet is correct.

Do not use Lenis, shaders, looping animation, parallax, fake progress, or
ambient activity on the landing/intake. Every non-essential animation must
disappear under reduced motion; essential changes remain perceivable.

Sources: [Motion reduced motion](https://motion.dev/docs/react-use-reduced-motion),
[MDN `startViewTransition`](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition),
and [MDN View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API).

### 7. Code-native frontier design

There is no design-file layer. The browser is the canvas, the repository is
the memory, and real-room behavior is the final rendering environment.

This should be more ambitious than “design in code.” One typed program state
should produce audience-appropriate artifacts across the whole experience:

```text
OFFER STATE
status + location + capacity + cadence + dates + cost + promises + exclusions
       │
       ├── public landing
       ├── printable door notice
       ├── interest confirmation
       ├── participant invitation and access brief
       └── operator truth sheet

ROOM STATE (earned after real participation)
consented projects + live edges + access + capacity + reciprocal possibilities
       │
       ├── facilitator room sheet
       ├── participant-specific arrival brief
       ├── material / equipment / account checklist
       └── one-minute return receipt
```

The artifacts differ because their audiences differ, but their facts cannot
drift. “Planned,” “announced,” “confirmed,” “inferred,” “conflicting,” and
“unknown” must be represented as explicit data states. The system should make
unsupported claims hard to render rather than relying only on copy review.

#### Code-native divergence

The frontier exploration workflow is not one implementer polishing the first
reasonable page. For a consequential question, generate three materially
different implementations in isolated branches against the same invariant
brief and typed content/state contract. They should differ in information
architecture, interaction, density, and visual composition—not merely color or
border radius.

Every variant must automatically produce the same screenshot and behavior
matrix: phone, desktop, long content, empty, invalid, submitting, failed,
confirmed, keyboard focus, and reduced motion. Accessibility, performance,
truth-state, and completeness checks eliminate broken options. Short sessions
with relevant people determine comprehension and belonging. Jacob makes the
identity-bearing taste decision. One route is promoted; the losing code is
deleted rather than accumulated as a permanent option system.

Agents can accelerate divergence, implementation, adversarial critique, and
test generation. They do not turn the public offer into an AI product, and
their output is not evidence until the browser and real people verify it.

The frontier capability sits backstage:

1. accept the artifact a participant already has instead of demanding a pitch;
2. distinguish source-backed fact, participant statement, inference, conflict,
   and unknown;
3. propose one live edge that the participant can correct or reject;
4. prepare the smallest useful human, physical, or external intervention;
5. disclose only the audience-specific context the participant approves;
6. restore the workbench so a session begins with work, not setup;
7. capture what changed, what the person can now repeat, and what may be kept;
8. make the next room more capable without turning people into data products.

This is not authorization to build a room compiler before the first room
exists. The frontier route begins manually: use the typed truth and artifact
templates to rehearse one complete session, operate it with human judgment,
record where preparation fails, and automate only repeated, trusted steps.

The existing frontier research provides the deeper product boundary:

- [`brownfield-frontier-intent-map-2026-07-28.md`](../internal/brownfield-frontier-intent-map-2026-07-28.md)
- [`bts-frontier-capability-architecture-2026-07-28.md`](../internal/bts-frontier-capability-architecture-2026-07-28.md)
- [`prepared-room-capability-deep-dive-2026-07-28.md`](../internal/prepared-room-capability-deep-dive-2026-07-28.md)

### 8. Component workshop

Make `/design` canonical because it exercises the real Next.js runtime, fonts,
global CSS, and server/client boundaries. It must show offer-specific states,
not only generic primitives.

Ladle remains a fast isolated sandbox if authors maintain stories. It has
built-in accessibility tools and metadata usable by Playwright, but explicitly
does not try to match Storybook's addon ecosystem. With six stories today,
either expand it narrowly for state-heavy controls or later remove it.

Do not migrate to Storybook/Chromatic now. It becomes stronger when several
designers and engineers need portable documentation, addon workflows, and
cloud review on each pull request. That is an organizational threshold.

Sources: [Ladle addons](https://ladle.dev/docs/addons/),
[Ladle metadata](https://ladle.dev/docs/meta/),
[Storybook testing](https://storybook.js.org/docs/writing-tests), and
[Storybook accessibility](https://storybook.js.org/docs/9/writing-tests/accessibility-testing).

### 9. Accessibility

Adopt **WCAG 2.2 AA**. WCAG 3 remains an incomplete draft, so APCA/WCAG 3 may
be diagnostic but cannot replace current conformance checks.

House standards:

- visible focus equivalent to a 2 CSS-pixel perimeter with at least 3:1
  contrast change;
- 44 × 44 CSS-pixel primary touch targets where layout allows, never below the
  WCAG 2.2 AA requirement without a valid exception;
- 4.5:1 normal-text and 3:1 large-text contrast;
- no content/action lost at 200% zoom or narrow reflow;
- no pointer-only, hover-only, drag-only, or color-only meaning;
- announced error/confirmation and reduced-motion behavior.

Replace `axe-playwright` with official `@axe-core/playwright`. Automated axe
checks find only a subset of defects, so include keyboard, zoom/reflow,
VoiceOver or NVDA, and touch review.

Sources: [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
[new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/),
[Focus Appearance](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance),
[WCAG 3 status](https://www.w3.org/WAI/standards-guidelines/wcag/wcag3-intro/), and
[Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing).

### 10. Visual and behavioral gates

Normal pull-request CI should cover:

- landing at phone and desktop widths;
- interest form empty, invalid, populated, submitting, server error, and
  confirmation;
- dates-unannounced and dates-announced states;
- reduced-motion behavior;
- keyboard focus progression;
- axe scan of real public states;
- token build followed by a clean-tree assertion;
- `/design` incubator coverage.

Playwright screenshots are appropriate, but baselines must use the same pinned
browser and OS. Stabilize dynamic regions deliberately; tolerance must not hide
structural drift. The screenshot suite must run in CI to be a gate.

No diff decides whether a page feels falsely selective, overly technological,
or clear to a beginner. Significant front-door revisions also need qualitative
checks with five relevant people, or as many as can be reached honestly.

Source: [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots).

## Keep, change, defer, remove

| Decision | Items |
|---|---|
| **Keep** | Next, React, Tailwind, DTCG, Style Dictionary, CVA, owned components, Base UI, Geist, Phosphor, Playwright, `/design`. |
| **Change now** | Resolve 469 relationship/category, run Return Bench trial, prove capability transfer, measure operator labor; keep truthful accessible intake as a floor. |
| **Constrain** | Motion, Vaul, Lenis, shaders, and Ladle to proven contexts. |
| **Defer** | Storybook, Chromatic, React Aria migration, Astro, automated room compilation before manual proof. |
| **Remove from current roadmap** | AI-specific visuals, fake activity, speculative dashboards, public-record-first design, generic component expansion. |

## Implementation order

### P0 — resolve identity and prove the room

1. Clarify the Buffalo Projects / 469 Workshop relationship and what Buffalo
   may claim about projects, people, equipment, access, and outcomes.
2. Test “incubator,” “working room,” and “Buffalo Projects at 469” through
   commitment and expectation—not a wording survey alone.
3. Run a two-session trial with six people: two active 469 projects and two to
   four outside builders.
4. Measure door-to-first-action, changed work, reciprocal help, repeatable
   participant capability, operator labor, and voluntary return.
5. Require one method or intervention to transfer successfully to a different
   project within seven days.

### P1 — preserve what proves useful

1. Keep the participant-owned return receipt if it improves resumption.
2. Keep receiver-confirmed capability notes only with consent and expiry.
3. Test one room improvement at each subsequent session.
4. Promote a method only after successful reuse.
5. Establish storage, safety, photography, access, consent, and expiry rules.
6. Test whether useful routing can happen without Jacob handling every edge.

### P2 — encode observed recurring states

1. Create the typed program and trust kernels from real repeated operation.
2. Render only artifacts that the trial proved necessary and enforce fact
   parity across them.
3. Turn `/design` into the executable scenario registry and add CI gates.
4. Add agent preparation only after participant preview, input scoping, and
   revocation-cascade tests work.
5. Add Storybook/Chromatic, React Aria, or Astro only after its trigger occurs.

## First research rounds

### Round 1 — category and promise

Recruit 5–8 people with different unfinished work: creative practice,
community project, physical product, service/business, technical project, and
someone who does not identify as a founder. Show the page without explanation.
Ask what it is, whether it is for them, what happens in the room, what
“incubator” implies, whether AI/startup experience is required, and what
happens after interest.

Pass: at least 4 of 5 describe the practical offer, and none infer an AI
requirement, equity relationship, pitch competition, or formal application.

### Round 2 — completion and recovery

Ask people to express interest on their own phone. Inject one validation error
and one recoverable server error. Observe required-information clarity,
preserved input, focus/error announcements, confirmation, and language that
makes them perform confidence.

Pass: everyone completes or intentionally declines, recovers from injected
errors, and states the next step accurately.

## Definition of a working stack

The stack works when a prospective participant understands the offer and acts
without help; the interface makes no unsupported claim; a design question can
become a testable prototype in a day; tokens/components have one maintained
source; real states are visible in `/design` and protected in CI; keyboard,
touch, zoom, screen reader, and reduced motion are proven; research changes the
product; and every added tool answers an observed need.

That is the stack Buffalo needs now: less machinery between the room and the
person, and much stronger evidence that the connection works.
