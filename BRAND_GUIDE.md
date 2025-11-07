Buffalo Projects — Brand Guide (Monochrome + Geist)

Purpose

- Create a durable, community-first identity that feels SF/YC: founder-forward, minimal, and long-term.
- Keep the existing platform intact; focus on copy, typography, and a monochrome visual system.

Brand North Star

- One-liner: A home for builders and their projects.
- Promise: Be seen, supported, and shipped — together, for the long run.
- Voice: Clear, warm, no fluff. Celebrate progress, not perfection.

Visual System

- Palette: Pure black backgrounds with white/ink type. Minimal grays for hierarchy.
  - Canvas: #000000
  - Surfaces: #0A0A0A / #0F0F0F / #171717
  - Type Primary: #FAFAFA
  - Type Secondary: #A1A1A1
  - Borders: #2E2E2E
- Accent: White-as-accent. Use sparingly for CTAs, focus rings, small chips.
- Typography: Geist Sans for UI/headings; Geist Mono only for code/measurements.
- Motion: Fast and subtle (80–120ms), opacity+translate only.

Copy Blocks

- Hero
  - Build in public. Belong for the long run.
  - A home for builders and their projects.
  - Apply to Season 01. Ship, get seen, get better.
- Subhead
  - Share your work, get kind teardowns, and earn a lasting place in the gallery — beyond launch day.
- CTAs
  - Primary: Apply to Season 01
  - Secondary: Browse the Gallery
- Pillars
  - Be Seen — A project card that travels.
  - Get Support — Teardowns, office hours, signal boosts.
  - Leave a Trace — Your work lives in the gallery and field guide.

Rituals (not just events)

- Weekly Show & Tell (3 builders, archived replays)
- Teardown Thursdays (before/after snapshots)
- Signal Boost Friday (one post, one ask)
- Office Hours (rotating stewards)
- Seasons (8-week cycles with a closing Gallery drop)

Implementation

- Fonts are already integrated via `geist/font` in app/layout.
- To enable monochrome accent (white-as-primary) without changing the whole site, add `brand-mono` to the root element:
  - app/layout.tsx:21 — `<html lang="en" className="bg-background brand-mono">`
- The class toggles CSS vars (primary, ring, accent) defined in `src/styles/globals.css`.

Design Tokens (reference)

- Use Tailwind tokens that map to CSS vars:
  - Colors: `bg-background`, `text-foreground`, `text-muted-foreground`, `border`, `bg-primary`, `text-primary-foreground`.
  - Typography: `font-sans`, `font-mono`. Use tracking-tight and generous line-height for long copy.
  - Components: outline/ghost buttons by default; on hover, fill white.

Component Guidelines

- Buttons: outline by default; fill on hover. Label case: Title Case. No icons unless essential.
- Cards: 1px white/[0.08] border, subtle hover to elevation-2.
- Chips/Badges: monotone outlines; very sparing fills.
- Imagery: black/white captures with simple frames; avoid illustration clutter.

No Emoji Policy

- No emojis in UI copy, docs, commit messages, or PR titles.
- Use clear language and typographic hierarchy for emphasis instead of symbols.

Analytics (community vs SaaS)

- Events: `community_apply_clicked`, `gallery_viewed`, `teardown_viewed`, `office_hours_requested`.
  Avoid product-y copy like `upgrade_clicked`.

FAQ Microcopy

- Who is this for? Founders, designers, indie devs.
- What do I get? A project card, kind teardowns, and a lasting place in the gallery.
- What’s the commitment? Share one update a week during the season.

Changelog

- v1: Added `.brand-mono` theme variant and aligned fonts to Geist in `src/styles/theme.ts`.
