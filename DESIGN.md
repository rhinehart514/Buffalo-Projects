---
name: Buffalo Projects
description: A ground-up, in-person room for Buffalo people moving real projects forward.
colors:
  canvas: "#000000"
  text-primary: "#FFFFFF"
  text-secondary: "#A3A3A3"
  border-default: "#FFFFFF18"
  accent: "#4C86F4"
---

# Buffalo Projects Design

Status: current public design direction, updated 2026-08-11.

Implementation tokens and rendered behavior remain the source of truth for the
existing application. This file governs new public work. `POSITIONING.md` owns
the words and truth claims.

## North star

The interface should feel like the entrance to a real local room, not a SaaS
platform pretending a community already exists.

The public landing composition is the **workshop door notice**: one direct
invitation, an exact planned-room fact list, and the registration action. It
does not use organization-story sections or feature-tour structure to explain
the offer.

It should be direct, dense, calm, and useful:

- true black (`#000`) background;
- white primary text;
- minimal copy;
- no decorative cards, pill chrome, or ornamental dashboards;
- no light-gray eyebrow subtitles above sections;
- no continuously repainting animation, pulse, shimmer, blur, or spinner;
- no translucent glass or decorative glow on controls, fields, cards, docks,
  or overlays; use opaque surfaces and semantic borders;
- Buffalo-specific details stated plainly;
- no fabricated people, activity, projects, or outcomes.

## Current first viewport

The first viewport must communicate:

1. Buffalo Projects Open Cohorts is gathering interest.
2. The plan is a free, in-person working room for people moving real projects
   forward. Software, hardware, AI, automation, research, and practical local
   work all belong.
3. Beginners are welcome.
4. The planned location is 469 Franklin Makerspace, twice monthly from
   5–8 PM, for 12 people.
5. Dates are not announced and no cohort is active.
6. The action is **Register interest**.

"No pitches. No funnel." should be visible without becoming decorative
badging.

## Interest intake

Interest intake should feel low ceremony. Ask only for information needed to
understand interest, availability, access needs, and follow-up. Do not style it
as an application, assessment, or competitive selection process.

Registering interest is the first useful result. It requires only an email and
explicit communication consent; name is optional. Save that result before
offering optional questions about what the person hopes to try, which planned
weekday evenings may work, or what would make the room easier to attend.

- Do not ask for a portfolio, GitHub account, polished project, credentials,
  or startup status unless a later, explicit decision changes the offer.
- Explain what happens after submission.
- Describe registration as interest and explain that dates and invitations are
  confirmed separately when the schedule is ready.
- Preserve typed input and avoid duplicate entry.
- Give accessible error and completion states without theatrical loading.

## Visual hierarchy

Prefer type, spacing, alignment, and thin borders over containers. Use one
dominant action per view. Keep line lengths readable and information compact.

Blue is a rationed interactive or focus signal, not a default surface fill.
Status must be written in text rather than communicated by color alone.

Typography should read editorial and human, with monospace reserved for
technical content. Avoid generic startup-community photography and generated
images of imaginary members. If real session photography is used later,
obtain clear participant permission.

## External events

An external Buffalo events calendar can remain useful context. Make source and
ownership obvious. Do not visually merge third-party events with Buffalo
Projects sessions, and do not use calendar density as implied Buffalo Projects
activity.

## Jobs and business hiring beta

The Jobs index is a separate public utility that routes people to source-owned
openings. It does not take applications or sell ranking.

The business hiring beta is a bounded intake attached to Jobs. It may collect
one real role from a Buffalo-area business, but must not create org access,
expose candidate information, or promise a hiring result. Its route-level
`DESIGN.md` owns the experiment's specific workflow and trust boundary.

## Inherited software surfaces

The repository contains project workspaces, public records, opportunity
routing, cohort administration, MCP, CLI, and related interfaces from earlier
directions. Maintain their safety and technical accuracy when touched, but do
not let their information architecture dictate the current landing or intake.

The private hiring MCP beta may test a narrow, consent-safe discovery path.
Neither it nor any other inherited capability becomes the public Open Cohorts
story or a required participant path.

When an inherited surface is visible:

- describe it as an available software capability, not the Open Cohorts offer;
- preserve private-by-default behavior;
- never fabricate evidence or completion state;
- do not promote proof profiles, Project Drop, selective matching, or weekly
  programming through current public copy;
- avoid a broad redesign until real room needs justify the surface.

## Accessibility and performance

- Meet WCAG AA contrast at minimum.
- Preserve visible keyboard focus.
- Use semantic controls and headings.
- Respect reduced motion and avoid nonessential motion entirely.
- Do not use color as the only carrier of meaning.
- Keep the interest flow usable on small screens and low-bandwidth devices.
- Prefer static feedback to animation that repaints continuously.

## Truth test

Before shipping a public surface, ask:

- Does it distinguish interest from participation?
- Does it distinguish planned details from confirmed dates?
- Could a beginner reasonably think this is for them?
- Is it clear the room is free and not a pitch funnel?
- Does it protect ownership and consent?
- Does it imply people, software, governance, or outcomes that do not exist?

If any answer is wrong or unclear, the surface is not ready.
