---
name: Buffalo Projects
description: A ground-up, in-person room for Buffalo people learning and building together.
colors:
  canvas: "#F6F7FA"
  text-primary: "#090A0C"
  text-secondary: "#656B76"
  border-default: "#CFD3DC"
  accent: "#075DFF"
---

# Buffalo Projects design

Status: current design-library direction. `POSITIONING.md` owns approved public
claims and offer facts. Rendered behavior and authored tokens remain the source
of truth for the existing application.

## Current public entry

`/design` is intentionally the public entry while Buffalo Projects decides how
the product should look, compose, and behave. It is a working library of real
components and states, not a documentation theme, a product onboarding flow,
or evidence that the Open Cohorts offer has changed. The previous public
landing and interest form are retired from the active experience during this
exploration.

## User and result

Buffalo Projects serves people in Buffalo and Western New York who are learning
or building with AI, from beginners through experienced builders. The current
result is deliberately limited and honest: a person can register interest in a
planned free, in-person Open Cohort without presenting credentials, a startup,
or finished work.

The planned room is for 12 people at 469 Franklin Makerspace, twice monthly
from 5–8 PM. Dates are not announced and no cohort is active. AI is the first
room's focus, not the permanent boundary of Buffalo Projects.

## Dominant loop

The public surface must let a visitor:

1. understand what is planned, what is not yet confirmed, and that beginners
   belong, with **Free** and **No pitches. No funnel.** stated plainly;
2. register interest with an email and explicit communication consent, with
   name optional;
3. see that the interest was saved and that dates and invitations will be
   confirmed separately; and
4. optionally share what they hope to try, which planned weekday evenings may
   work, and what would make the room easier to attend.

Saving interest is the completed primary action. Optional planning questions
cannot become an application gate, erase the saved result, or require duplicate
entry.

## Product boundaries

Use **Open Cohorts**, **Register interest**, and **planned room** for the current
offer. Interest is not an application, selection, membership, confirmed seat,
or evidence of an active cohort.

The external Buffalo events calendar is a separate public utility. It provides
context about independently hosted Western New York events; it is not proof of
Buffalo Projects activity. The nearer events `DESIGN.md` governs that route.

Project workspaces, public records, opportunity routing, cohort administration,
MCP, CLI, and related surfaces are inherited software capabilities. Keep them
technically accurate and private by default when touched, but do not make them
the public Open Cohorts story or a required participant path.

## Creative premise

Buffalo Projects has two deliberate visual registers rather than one theme
stretched across unlike jobs.

The design library uses **warm eggshell, near-black ink, and Buffalo cobalt**.
Geist Sans carries the hierarchy. The supplied Buffalo Projects poster is a
reference for this color relationship and for textile/banner-like contrast,
not a request for brutalist scale, distressed type, a literal image, or a
generated component. Any embroidered or screen-printed character must come
from borders, rhythm, repeated rules, restrained texture, and composition in
real code.

The inherited product workspace remains a true-black evidence environment with
Geist Sans, compact spacing, thin translucent borders, and restrained status
signals. Do not carry the library's large cobalt field into product navigation,
records, or operational surfaces.

- In the design library, cobalt marks active, selected, connected, complete,
  or focused state and may appear as one intentional compositional mass. Do not
  scatter it across decorative cards.
- In the product workspace, brand blue remains a rationed interactive,
  selected, connected, complete, or focus signal; it is not a default fill.
- Amber marks real warnings; red marks destructive actions and failures. Write
  status in text rather than relying on color alone.
- Let type, spacing, alignment, rules, and factual content create hierarchy.
  Monospace is reserved for code, paths, commands, keys, and machine values.
- Motion may explain a real state change and must settle. The interface does not
  idle, pulse, shimmer, spin, or imply background activity.

## States and trust

- Planned details, announced dates, saved interest, invitations, attendance,
  and active participation are distinct states and must never be collapsed.
- Preserve typed input across recoverable errors and show completion without
  theatrical loading.
- Participant work and identity remain private unless that person chooses to
  share them. Registration consent does not grant publication consent.
- Never fabricate people, projects, events, activity, governance, outcomes, or
  system progress.
- Keep the interest flow usable on narrow screens and low-bandwidth devices.

## Jobs and business hiring beta

The Jobs index is a separate public utility that routes people to source-owned
openings. It does not take applications or sell ranking.

The business hiring beta is a bounded intake attached to Jobs. It may collect
one real role from a Buffalo-area business, but must not create org access,
expose candidate information, or promise a hiring result. Its route-level
`DESIGN.md` owns the experiment's specific workflow and trust boundary.

## Official implementation references

| Concern                               | Source                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------- |
| Current public language               | `POSITIONING.md`                                                            |
| Authored tokens                       | `apps/web/src/tokens/source/*.tokens.json`                                  |
| Generated token consumers             | `apps/web/src/styles/tokens.generated.css`, `apps/web/src/tokens/generated` |
| Semantic roles and global behavior    | `apps/web/src/styles/globals.css`, `apps/web/src/tokens/semantic`           |
| Shared React component API            | `apps/web/src/components/ui/index.ts`                                       |
| Design-library composition            | `apps/web/app/(public)/design/page.tsx`                                     |
| Design-library scoped visual register | `apps/web/app/(public)/design/DesignLibrary.module.css`                     |
| Rendered component and state coverage | `/design`                                                                   |
| Focused primitive examples            | `apps/web/src/components/ui/*.stories.tsx`                                  |

The private hiring MCP beta may test a narrow, consent-safe discovery path.
Neither it nor any other inherited capability becomes the public Open Cohorts
story or a required participant path.

Generated token files are outputs, not editing surfaces. Shared product
primitives stay in `apps/web/src/components/ui`. Route surfaces consume
semantic roles; raw color ramps remain in the token and component layers.

## Product-specific prohibitions

- No generated component imagery, ornamental component invention, card-in-card
  layouts, translucent glass, blur, decorative glow, or ambient AI theater in
  the design library. Use installed behavior primitives and real component
  states.
- No generic startup-community photography or generated images of imaginary
  participants. Real session photography requires participant permission.
- No portfolio, GitHub account, polished project, credentials, school
  affiliation, or startup status in the current interest gate.
- No promotion of Project Drop, proof profiles, selective matching, weekly
  programming, speakers, or community-owned software as current reality.
- No broad redesign of inherited software until observed room needs justify
  that scope.
