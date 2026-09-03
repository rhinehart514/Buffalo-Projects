# STACK.md — design stack for the Buffalo Projects incubator

**Status:** reconciled with the repository on 2026-08-11.

**Research:**
[`docs/design/incubator-design-stack-research-2026-08-11.md`](docs/design/incubator-design-stack-research-2026-08-11.md)
and
[`docs/design/frontier-room-design-research-synthesis-2026-08-11.md`](docs/design/frontier-room-design-research-synthesis-2026-08-11.md).

This file owns the current design and front-end stack decision. `DESIGN.md`
owns visual and behavioral doctrine. `PRIMITIVES.md` owns component contracts.
The program documents own what Buffalo Projects may truthfully claim.

## Decision

Keep the technical foundation. Redirect the design system toward the real
incubator experience.

Buffalo Projects is currently a free, in-person working incubator for people
moving unfinished work forward. It is not defined by AI, software, startups,
public builder records, or a SaaS workspace. The stack must optimize for a
person understanding the room, expressing interest, recovering from an error,
and knowing what happens next.

The priority is not a new library. It is a **code-native frontier design
loop**: one truthful model of the program produces every participant and
operator artifact, research changes that model, and backstage intelligence
prepares a better human room without becoming the public product.

## Current foundation

| Layer | Current choice | Decision |
|---|---|---|
| Application | Next.js 15.5 + React 19.2 | Keep. |
| Styling | Tailwind CSS 4.3, using `@theme` plus `@config` | Keep; reduce the hybrid only when it removes real duplication. |
| Tokens | DTCG JSON → Style Dictionary 5.4 → TypeScript + CSS + Tailwind theme | Keep as one code-owned source graph. |
| Recipes | CVA | Keep for repeated, meaningful variants. |
| Behavior | Native HTML first; Base UI 1.x for complexity; limited Radix remnants | Keep; update Base UI within v1 and avoid a second headless layer. |
| Components | Owned local React components | Keep; stop expanding generic inventory ahead of incubator needs. |
| Type/icons | Geist + Phosphor | Keep while re-testing “physical incubator,” not “AI SaaS.” |
| Motion | CSS/browser platform first; Motion for real orchestration | Constrain. No decorative motion, shaders, or smooth scroll on the front door. |
| Rendered contract | `/design` | Make it the canonical incubator state matrix. |
| Isolated workshop | Ladle | Keep only where isolated stories are maintained and useful. |
| Browser proof | Playwright behavior, screenshots, and axe | Expand to the current offer and run in pull-request CI. |
| Design medium | Browser, code, generated artifacts, and real-room rehearsals | No Figma. The executable system is the design source. |

## Source-of-truth graph

```text
Program truth
MISSION.md + POSITIONING.md + DESIGN.md
             │
             ├──────────────▶ interface copy and states
             │
Research evidence
prospective participants + real sessions
             │
             └──────────────▶ design decisions and tests

System values
src/tokens/source/*.tokens.json  (DTCG)
             │
             ▼
       Style Dictionary
       ├── TypeScript scales
       ├── HSL-channel CSS ramps
       └── Tailwind v4 @theme variables
                │
                ▼
       owned components + pages
                │
                ▼
     /design + Playwright + manual review
```

## What frontier means

Frontier does not mean a chatbot, generative decoration, or a more complicated
interface. It means Buffalo Projects can make a physical working room feel
unusually prepared, relevant, reciprocal, and cumulative while the technology
recedes.

The design loop is:

```text
one truthful program state
        │
        ├──▶ public invitation
        ├──▶ printable door notice
        ├──▶ interest confirmation
        ├──▶ participant invitation and access brief
        ├──▶ facilitator room sheet
        └──▶ participant-owned return receipt
                         │
                         ▼
          observed work + consented evidence
                         │
                         └──▶ better next room and revised truth
```

The system should eventually accept the unfinished artifact a person already
has, distinguish confirmed fact from inference and unknowns, find one
member-confirmed live edge, prepare the smallest useful human or physical
intervention, and preserve what changed with the participant's permission.
That is the frontier capability. A polished project summary is not.

This produces five binding rules:

1. **The browser is the canvas.** Design is reviewed in the actual runtime,
   with real content, responsive behavior, accessibility, and failure states.
2. **One truth produces many artifacts.** Public, email, print, operator, and
   session materials may vary by audience but cannot contradict one another.
3. **Claims carry state.** Confirmed, inferred, conflicting, unknown, planned,
   and announced are data states—not visual tone or copywriter judgment.
4. **Technology disappears at the point of work.** It may prepare access,
   context, materials, and a room-safe brief; it must not turn the session into
   dashboard operation.
5. **Every session compounds capability.** The durable output is changed work,
   a more capable participant, stronger relationships, and—with consent—a
   reusable method or trustworthy receipt.

### Frontier exploration protocol

For consequential design questions, produce three materially different browser
implementations against the same typed facts and required state contract. Each
variant must render the full phone/desktop, error, loading, confirmation,
keyboard, and reduced-motion matrix. Automated checks remove inaccessible,
untruthful, slow, or incomplete variants; relevant people decide which
remaining direction communicates the offer best. Promote one implementation
and delete the others.

This is divergence without a handoff file: agents can create and critique
isolated code variants quickly, but human behavior and Jacob's taste decide
what becomes Buffalo Projects.

## Required incubator states

These states belong in `/design` and the relevant tests:

- landing at phone and desktop widths;
- “planning now,” with no invented dates or active participants;
- interest form empty and partially complete;
- client and server validation errors with input preserved;
- submitting and recoverable server failure;
- successful confirmation with an explicit next step;
- long names and project descriptions;
- keyboard focus order and visible focus;
- touch targets and narrow reflow;
- reduced motion;
- announced dates only after those dates are real.

They outrank inherited public-record and workspace demos while the incubator is
the current offer.

## Component policy

Use the lowest layer that solves behavior safely:

1. semantic HTML and native controls;
2. local component and CVA for repeated visual variants;
3. Base UI for difficult focus, keyboard, dismissal, overlay, and collection
   behavior;
4. another dependency only after a concrete requirement proves the gap.

Do not migrate to React Aria because it is newly available through shadcn.
Reconsider it for a demonstrated advanced-input, collection, or
internationalization requirement.

A component is not complete because it exists in a catalog. It is complete
when its real application states work and are verified.

## Visual and motion policy

The public interface should feel like the entrance to a working incubator: an
exact workshop notice, not a software dashboard.

- Keep one functional blue for links, focus, and the main action.
- Use documentary material only when the room/sessions exist and people consent.
- Do not use generated workshop scenes, fake activity, speculative metrics, or
  an AI-coded visual vocabulary.
- Prefer CSS and platform transitions for local state.
- Use View Transitions progressively only where continuity aids comprehension.
- Use Motion only for coordinated state changes.
- Disable non-essential motion under reduced motion.
- Do not use Lenis or Paper Design shaders on landing or interest flow.

## Accessibility standard

WCAG 2.2 AA is the release standard. Automated axe checks are a floor, not
proof of conformance.

Every release of the front-door flow requires:

- keyboard-only completion and logical focus order;
- visible focus with strong contrast;
- error summary, field association, preserved input, and announced status;
- 200% zoom and narrow reflow;
- touch review with comfortably sized primary targets;
- VoiceOver or NVDA review;
- reduced-motion review;
- no color-only, pointer-only, hover-only, or drag-only meaning.

Replace `axe-playwright` with officially documented `@axe-core/playwright`, and
expand the sweep from WCAG 2.1 tags to WCAG 2.2 coverage.

## Verification gate

Normal pull-request CI must run current public-flow proof:

1. build and token-generation drift check;
2. landing and interest-flow behavioral tests;
3. axe scan of real public states;
4. phone and desktop screenshots with motion stabilized;
5. `/design` incubator state coverage;
6. manual critique for clarity, truthfulness, inclusion, and taste before a
   public change.

Playwright baselines must be generated and compared under the same pinned
browser and operating system. A screenshot suite not run in CI is a local tool,
not a release gate.

## Tool decisions

### Keep now

- Next.js, React, Tailwind, DTCG, Style Dictionary, and CVA
- native HTML and owned React components
- Base UI
- Geist and Phosphor
- Playwright and `/design`
- Ladle only for isolated states that are actually maintained

### Fix now

- clarify the relationship between Buffalo Projects and the active 469
  Workshop offer
- test whether “incubator” creates the right commitment and expectations
- run the two-session Return Bench and Capability Transfer trial
- measure changed work, resumption, reciprocal help, transfer, and operator cost
- keep truthful intake, accessibility, and error recovery as release floors

### Defer until an observed trigger

- **Storybook and Chromatic:** multiple reviewers need isolated component
  review on pull requests and `/design` is insufficient.
- **React Aria:** a required advanced or internationalized interaction is
  materially better served there.
- **Astro:** measured traffic, publishing, crawler, or performance needs
  justify a second runtime.
- **New fonts or decorative libraries:** participant/brand evidence shows the
  restrained system cannot do the job.

## Work order

### P0 — resolve identity and prove the room

1. Clarify what Buffalo Projects is relative to the existing 469 Workshop,
   including claims, access, safety, storage, scheduling, and ownership.
2. Test “incubator” against “working room” and “Buffalo Projects at 469” using
   replies, qualified interest, attendance, and expectation mismatch—not only
   copy comprehension.
3. Run a six-person, two-session trial using two active 469 projects plus two
   to four outside builders.
4. Measure door-to-first-meaningful-action, changed work, reciprocal help,
   capability a participant can repeat, operator labor, and voluntary return.
5. Require one method, setup, jig, test, or intervention to help a different
   project within seven days.

### P1 — preserve what proves useful

1. Keep the participant-owned return receipt only if it improves resumption.
2. Keep receiver-confirmed capability notes only with explicit consent.
3. Maintain one room change per session and test it at the next.
4. Promote a method card only after successful reuse on another project.
5. Establish storage, safety, photography, consent, expiry, and venue rules.
6. Determine whether useful routing can occur without Jacob as the permanent
   network hub.

### P2 — encode the repeated method

1. Build typed program and permission kernels from states observed in real
   operation, with explicit public, participant, peer, and operator projections.
2. Generate only artifacts that proved necessary; enforce fact parity across
   them.
3. Make `/design` the executable scenario registry and add pinned visual,
   accessibility, behavioral, and performance gates.
4. Add agent-assisted preparation only behind participant preview and a proven
   revocation cascade.
5. Add Storybook/Chromatic, React Aria, or Astro only when its explicit trigger
   occurs.

## Completion standard

The stack works when people begin meaningful work faster, artifacts or external
reality change, participants give and receive useful help, a transferred
capability works on another project, and the next room begins ahead—while the
interface remains truthful, accessible, private by default, and operationally
sustainable.

More tools are not progress unless they make that outcome more reliably true.
