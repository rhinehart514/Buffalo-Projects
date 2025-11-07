Buffalo Projects — Brand Manual

Overview

- Identity: Community-first, founder-forward, minimal. SF/YC vibe without SaaS gloss.
- Promise: Be seen, supported, and shipped — together, for the long run.
- Positioning: A home for builders and their projects; rituals and artifacts over features.

1. Voice & Tone

- Clear, direct, warm. Short sentences. No hype.
- Celebrate progress, not perfection. Use plain verbs.
- Avoid jargon and metaphors; prefer concrete outcomes.
- No emojis anywhere (UI, docs, commits, PRs).

2. Naming & Structure

- Programs: “Seasons” (8 weeks) with a closing Gallery Drop.
- Spaces: Gallery, Field Guide, Programs, Essays, Members.
- Actions: Apply, Share, Teardown, Signal Boost, Office Hours.

3. Copy Standards

- Hero: 6–9 words max. Example: “Build in public. Belong for the long run.”
- Subhead: 1 sentence, benefit-first. Example: “Share your work, get kind teardowns, and earn a lasting place in the gallery — beyond launch day.”
- CTAs: Primary “Apply to Season 01”, Secondary “Browse the Gallery”.
- Microcopy: “No fees. No fluff. Weekly updates during the season.”

4. Visual Identity

- Palette (Monochrome):
  - Canvas: #000000
  - Surfaces: #0A0A0A / #0F0F0F / #171717
  - Type Primary: #FAFAFA
  - Type Secondary: #A1A1A1
  - Border: #2E2E2E
- Accent: White-as-accent for CTAs, focus states, and sparse fills.
- Typography: Geist Sans for all UI/text; Geist Mono for code only.
- Motion: 80–120ms, opacity+translate. No bouncy or rotating effects.

5. Implementation Tokens

- Tailwind colors via CSS vars:
  - Background/Foreground: `bg-background`, `text-foreground`
  - Primary/Accent: `bg-primary`, `text-primary-foreground`, `ring`
  - Surfaces: `bg-card`, `bg-popover`, `border`
- Typography:
  - Fonts from `geist/font` (see `app/layout.tsx`).
  - Classes: `font-sans`, `font-mono`, tracking-tight, generous leading.
- Brand switch (monochrome): add `brand-mono` on `<html>` or page wrapper.

6. Layout & Components

- Buttons: Outline first; hover fills white. Title Case labels. Minimal icon use.
- Cards: 1px white/[0.08] border, hover to elevation-2, rounded-lg.
- Navigation: Single-line, ample breathing room, lowercase links ok.
- Forms: One-column, generous spacing; show clear, text-only validations.
- Imagery: Simple frames, minimal post-processing; black/white preferred.

7. Program Rituals (evergreen rhythm)

- Weekly Show & Tell: 3 builders, archived to essays/replays.
- Teardown Thursdays: Before/after snapshots on project cards.
- Signal Boost Friday: One post, one ask; snippets provided.
- Office Hours: Rotating stewards; short form via Project Cards.

8. Content Rules

- Case studies highlight: one metric, three decisions, assets snapshot.
- Field Guide: checklists and templates that ship; no fluff.
- Essays: short, declarative; favor specific examples and links.

9. Accessibility & Inclusion

- Contrast AA minimum. Respect `prefers-reduced-motion`.
- Global time zone sensitivity for live sessions.
- Credit helpers and collaborators on Project Cards.

10. Governance

- Stewards moderate with a clear Code of Conduct.
- Application asks: what you’re building, latest progress link, help needed next week, weekly update commitment.

Appendix

- Files:
  - Colors/typography: `src/styles/globals.css`, `src/styles/theme.ts`
  - Brand class: `.brand-mono` (globals.css)
  - Layout fonts: `app/layout.tsx`
  - Policy update: `AGENTS.md` (no emojis in commits/PRs)
