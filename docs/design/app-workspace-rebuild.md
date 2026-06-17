# /app workspace home — rebuild (Creation arc)

> From-scratch rebuild of the authenticated workspace home
> (`apps/web/app/(authenticated)/app/HomeScreen.tsx`). `/design` Creation arc,
> 2026-06-16, branch `feat/launch-craft-recordcard`. Founder picked **Direction A
> — "your current work, lit"** + two requirements (past/retired resume value;
> anticipatory UX for opportunities + future). Stack: inherit the existing Next
> app (no relitigation). Reuse the keystone atoms; rebuild the composition.

## The one monumental focal
**Your current work, lit** — the single most-active project as a monumental
`RecordCard` (featured), glowing *in* `TheField`, not on a flat panel. You open
to the work itself, looming and alive. This refuses the activity-log shape.

## Mobbin grounding
- **The trap (avoid):** [Todoist](https://mobbin.com/screens/9498bf1a-3271-4e83-9df1-8404049e9bf7) · [Basecamp](https://mobbin.com/screens/07c624fa-c79f-43dd-b4ef-dcbea12ba13b) · [ClickUp](https://mobbin.com/screens/1e483a85-2dc9-4485-82f8-8d478d684451) — reverse-chron "you added a task" activity logs. The competent-log-that-means-nothing.
- **The import (ride):** [Opal — Focus Score](https://mobbin.com/screens/ef0c22e2-f299-4aa1-83b2-27aa847b6c30) — one monumental glowing focal object over an alive dark atmosphere + a live state control. The proof that "studio, not task list" + "keep the background motion" compose. Plus [Headspace](https://mobbin.com/screens/d195f494-9060-4b0b-919f-fb0c9a7a73e2) (greeting + one featured card) and [Mimo](https://mobbin.com/screens/0fc493a3-6e4a-4571-ad2c-28e0cbce2908) (one "now" focal + quiet support).

## The composition (top → bottom, all over TheField)

1. **Identity ribbon (quiet).** Avatar · name · track·city · Tend/Preview toggle · Settings. Deferential, never a focal. *(reuse existing ribbon)*
2. **THE LIT FOCAL — current work.** Most-active project as featured `RecordCard`, glowing in the field (intensity ties to real cadence). Live state via `StatusGlyph`. Sparse/first-run → honest "start your first work" invitation, no fake glow. *(reuse `RecordCard` featured + `FeaturedRecord` + `StatusGlyph`)*
3. **Your work over time — the tense spine.**
   - **In motion** — other active/recent projects as compact `RecordCard`s.
   - **Shipped / retired (the resume value).** Past projects collapsed-but-findable, framed as your durable record: each retired project still shows evidence, stays **exportable as proof/resume**, and still **counts toward opportunity matching**. Requirement #1 → "nothing you shipped goes cold." *(reuse `RecordCard` compact + a new "Past work" section; retired = a status/visibility, surfaced not hidden)*
4. **Anticipatory horizon — what your work unlocks (forward-pointing).** Requirement #2.
   - **Opportunities** — matched to your work (current + past evidence), surfaced *because the work earned them* (not a browse list). BETA. *(reuse the targets matcher + `MatchCard`)*
   - **Horizon slot** — honest, designed affordances for what's next as the record matures (more sources, a vouch, a cohort when a threshold is met). Progressive/adaptive reveal tied to **real thresholds**, never fake data. *(new small "Horizon" component)*
5. **Sources (self-fill proof).** GitHub · MCP · CLI — the record fills itself. *(reuse)*
6. **Live presence / work log.** Agent + source writes as living presence (settles, never loops; `TheField` flashes on a real write). *(reuse work-log + agent presence)*

## What it claims (hierarchy = positioning)
The ONE primary thing on open is **the work, lit** — claiming "you ship, and it's alive here," not "here are your tasks." The forward layer claims "your work is already earning what's next."

## Constraints honored
Keep `TheField` (founder loves it) · reuse `RecordCard`/`StatusGlyph`/`CatchButton`/`useAppData` · rationed blue · LazyMotion strict (settle never loop) · light+dark · no fake activity/opportunities · no quality-scoring · artifact-agnostic · say each fact once.

## Build = renders, not a plan
Rebuild `HomeScreen.tsx` composition to this stack, reusing data + components; add the **Past work** section and the **Horizon** slot. Done = the new `/app` renders in the browser, founder-judged.
