# Living Workspace — shared build contract

Status: prototype (2026-06-12). Target surface: the authenticated builder
hub at `app/(authenticated)/app/HomeScreen.tsx` ("Your work").

## Intent

The builder's hub today renders as a static changelog of a finished thing.
The product promise is the opposite: a record that **fills itself, live,
and is read and written by AI agents**. This work makes that promise visible
in the interface. The hub should feel like telemetry from a healthy system —
the builder opens it and sees their record breathing.

Three composable pieces are built independently against this contract, then
wired into the hub. Each lives in its own file and does not modify shared
files.

## Non-negotiable design rules (the house style)

- **Dark, cool-paper canvas.** Never pure black. Surfaces step up by hairline
  borders, not heavy shadows.
- **Brand blue is reserved.** `hsl(var(--primary))` (#2F73F0) means one thing:
  live / active / connected / done. It is information, never decoration.
  Do not paint neutral UI blue.
- **Motion = real state change.** Animation may only reflect something that
  actually happened (an event arrived, a source is connected). It must never
  imply background intelligence that is not running. No looping "thinking"
  shimmers on idle data.
- **Missing data renders as nothing — or as an honest empty state.** Never
  invent counts, activity, or filler copy to fill space. If a signal is not
  tracked, say so plainly; do not show a fake number.
- **Respect `prefers-reduced-motion`.** Every animated piece has a calm static
  fallback.

## Stack & tokens

- Next.js 15 App Router, React 19, TypeScript, Tailwind v3. All three files are
  client components (`"use client"`).
- Motion: `framer-motion` (v12, already a dependency) — use `AnimatePresence`
  and `layout` for enter/reorder.
- Icons: `lucide-react`.
- Shader/generative: `@paper-design/shaders-react` (installed). Inspect the
  package's actual exports before using; provide a graceful fallback when WebGL
  is unavailable.
- Surfaces: use the `MaterialLayer` primitive from `@/components/ui-next`
  (props include `tone="strong" | "quiet"`) and the radius token classes
  `rounded-shell` / `rounded-card`.
- Text colors: `text-foreground`, `text-foreground-secondary`,
  `text-foreground-tertiary`. Muted fills: `bg-muted`. Borders: `border-border`
  (often used at `/50` opacity). Brand: `bg-primary` / `text-primary`.

## Shared data types (already in the codebase)

From `app/(authenticated)/app/lib/workLog.ts`:

```ts
export type LogActorKind = "you" | "github" | "agent" | "cli";

export interface LogEntry {
  id: string;
  title: string;
  annotation?: string;
  date: string | Date;
  projectId?: string;
  visibility?: "public" | "private";
  source?: string;              // raw stored source
  sourceEntryId?: string;       // present when editable
  actor: { kind: LogActorKind; label: string };
  contributionStatus?: string;
}
```

`actor.kind === "agent"` already exists and is produced for entries whose
stored `source` is `mcp` / `agent` / `agent-draft`, or whose `agentDrafted`
flag is set. Its label is "logged by your AI co-pilot". This is the real
signal that an AI agent wrote to the record.

Heat-map / velocity (from the hub): `WorkActivityHeatMapDay[]` where each day
has `{ dateKey: string; total: number; sources: {...} }`.

## Pieces to build (one file each, no shared-file edits)

### A — `components/LiveTail.tsx`
A live event-stream rendering of the work log. Replaces the static list block.

Props:
```ts
{
  groups: Array<{ label: string; entries: LogEntry[] }>;
  projectTitleFor: (projectId?: string) => string | undefined;
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
  sourcesLive: number;   // count of connected streaming sources; 0 = no live pulse
}
```
Behavior: newest entries animate in (fade + small slide) via `AnimatePresence`
+ `layout`; reordering is animated. A small "LIVE" pill with a pulsing brand
dot appears **only when `sourcesLive > 0`**. Each row: a round actor glyph
(Bot for agent — brand blue; Github; Terminal for cli; PenLine for you),
title, relative time ("just now" / "12m ago" for < 24h, else short date),
actor label, and `→ project`. Rows are buttons with `aria-pressed`, selectable,
selected state uses an inset brand rule. Dense, telemetry-like rhythm.

### D — `components/AgentPresence.tsx`
Makes the agent-readable / agent-writable nature of the record visible. This
is the most differentiated panel; keep it honest.

Props:
```ts
{
  agentEntries: LogEntry[];     // real entries with actor.kind === "agent"
  agentWriteCount: number;      // agentEntries.length (last 30d)
  readsTracked: boolean;        // false today (not instrumented)
  agentReadCount?: number;      // only meaningful when readsTracked === true
}
```
Render:
- If `agentWriteCount > 0`: a confident header ("Your AI co-pilot logged N
  updates") with the most recent agent entries (title + relative time), brand
  blue used for the agent identity.
- If `agentWriteCount === 0`: an honest, inviting empty state that explains
  agents (Claude, Cursor) can write work here once MCP is connected — link to
  `/app/settings#sources`. No fake numbers.
- Reads: when `readsTracked === false`, a single quiet honest line — agent
  reads of the machine-readable `/json` record are not tracked yet. Never show
  a fabricated read count.

### C — `components/TheField.tsx`
An ambient generative backdrop for the hub header — the signature visual,
driven by the builder's real cadence.

Props:
```ts
{
  intensity: number;   // 0..1, derived from recent velocity (more shipping = more)
  className?: string;
}
```
Behavior: an absolutely-positioned, low-opacity generative field using
`@paper-design/shaders-react`, palette = brand blue over near-black, sitting
behind header content (pointer-events-none, aria-hidden). `intensity` scales
its motion/density so the visual reflects real activity. When
`prefers-reduced-motion` is set or WebGL is unavailable, render a calm static
gradient instead. It is ambient brand texture, kept subtle — content
legibility always wins.

## Definition of done (per agent)

- The one file compiles under the project's TypeScript config (no `any`
  leaks, no unused imports).
- Self-contained: imports only from the stack/tokens above and the shared
  types. Does not edit `HomeScreen.tsx` or other shared files.
- Honest by the rules above (no faked liveness, counts, or filler).
- Reduced-motion fallback present where animated.
