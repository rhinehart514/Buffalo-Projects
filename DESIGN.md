---
name: Buffalo Projects
description: A ground-up, in-person room for Buffalo people learning and building with AI.
colors:
  canvas: "#000000"
  text-primary: "#FFFFFF"
  text-secondary: "#A3A3A3"
  border-default: "#FFFFFF18"
  accent: "#4C86F4"
---

# Buffalo Projects Design

Status: current public design direction, reconciled 2026-07-31.

Implementation tokens and rendered behavior remain the source of truth for the
existing application. This file governs new public work. `POSITIONING.md` owns
the words and truth claims.

## North star

The interface should feel like the entrance to a real local room, not a SaaS
platform pretending a community already exists.

It should be direct, dense, calm, and useful:

- true black (`#000`) background;
- white primary text;
- minimal copy;
- no decorative cards, pill chrome, or ornamental dashboards;
- no light-gray eyebrow subtitles above sections;
- no continuously repainting animation, pulse, shimmer, blur, or spinner;
- Buffalo-specific details stated plainly;
- no fabricated people, activity, projects, or outcomes.

## Current first viewport

The first viewport must communicate:

1. Buffalo Projects Open Cohorts is gathering interest.
2. The plan is a free, in-person group for people learning and building with
   AI.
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

- Do not ask for a portfolio, GitHub account, polished project, credentials,
  or startup status unless a later, explicit decision changes the offer.
- Explain what happens after submission.
- Never imply a confirmed seat or date.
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

## Inherited software surfaces

The repository contains project workspaces, public records, opportunity
routing, cohort administration, MCP, CLI, and related interfaces from earlier
directions. Maintain their safety and technical accuracy when touched, but do
not let their information architecture dictate the current landing or intake.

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
