# Join flow rebuild — Drop → Become → Keep

Status: directed 2026-06-15 (founder picked synthesis-as-centerpiece). Arc:
Creation (full rebuild, not polish). Supersedes the six-beat flow in
`SYNTHESIS-SESSION.md` for the onboarding sequence; the synthesis *engine*
contract there is unchanged — only the surfaces around it change.

## The decision

The cold-start join flow collapses from **six surfaces to three moments**:

```
arrive → DROP → [synthesis] → BECOME → KEEP → workspace
         one input            live assembly  claim
                              + inline curate
```

Synthesis is the centerpiece (founder call 2026-06-15): "Become" is the
Lovable-style live assembly — the wow and the whole reason to use this over a
portfolio site. Bet is contingent on synthesis being fast (sub-10s feels
alive) and good (clusters that aren't embarrassing); flag a latency/quality
gut-check before the layout is locked to it.

## Why the old flow failed (read against the live code, not the screenshots)

1. **Two products bolted together.** `JoinWorkStep` is a hand-curation
   workbench (three input methods, Record/Page/Agent preview tabs, include
   checkboxes, a "primary" radio, editable titles). Beats 2–5 are a lean-back
   magic show. They fight.
2. **Double curation.** The builder includes/excludes + picks a primary in the
   preview (beat 1), then `BeatCuration` (beat 5) re-triages the synthesized
   result. The manual work in beat 1 is thrown away. Curate **once**.
3. **The slider is theater that doesn't do its job.** Synthesis fires in
   `screen.tsx onWorkContinue` *before* `BeatSlider` renders, using the default
   register (`0.3`) and `intent: null`. The slider you drag does not feed the
   synthesis you're watching — it only flavors a later routing step. Its honest
   job is latency filler, in a dead-space screen asking two questions at the
   one moment the user has no context.
4. **The wow is buried behind the chore.** The magic (scattered work → a
   structured record) lands fifth, after a dense two-column form. Every strong
   reference puts it first.
5. **Chrome flips** windowed card → full-bleed theater → windowed card. Reads
   as three different apps.

## The three moments

### 1 · DROP — one input, no workbench

- **One primary thing:** a single large input that takes anything (paste a
  link / drop a file / connect GitHub as a secondary affordance). Vertically
  centered, calm, dark.
- **Claims:** "give me your stuff, I'll handle the rest." It does NOT claim
  "curate your record by hand."
- **What dies here:** the three numbered `WorkSection`s, the Record/Page/Agent
  preview tabs, include checkboxes, the primary radio, manual title editing.
  Those were the pre-synthesis paradigm synthesis made redundant.
- A quiet running list of what's been added sits beneath the input (text rows,
  not cards, no toggles). One button when ≥1 item: **Build my record.**
- Anonymous + IP-rate-limited parse APIs unchanged (`/api/artifacts/parse`,
  `/api/artifacts/extract`). GitHub stays a source, never a gate.

### 2 · BECOME — live assembly + curate once (the wow)

- **One primary thing:** the record assembling in real time. The Lovable
  split — raw dump on the left, the record building on the right, the identity
  line resolving at the top as synthesis figures the builder out.
- **Claims:** "your scattered work is becoming one readable record, now."
- Curation is **inline on the assembled cards** (keep / quiet / reframe),
  happening once, here — not a separate full-screen beat afterward.
- The register/intent control, if kept, is one quiet optional affordance on
  this surface that *actually* feeds synthesis (fire synthesis from here, not
  before) — or it's cut. Default: cut from the critical path; intent can be
  asked later in-context for routing.
- Replaces `BeatSlider` + `BeatWatch` + `BeatReveal` + `BeatCuration` with one
  continuous surface. Keeps the skip path.
- Honest latency: deterministic progress tied to real synthesis work, no
  pulsing dots (DESIGN.md motion rules).

### 3 · KEEP — the only form

- Handle + account (LinkedIn / email+password). `JoinAccountStep` stays close
  to today in spirit — it is the single "form" in the flow.
- The privacy promise stays: private by default, public is always a later
  deliberate step.

## Screens / files touched

- **New:** `JoinDropStep.tsx` (replaces `JoinWorkStep.tsx`'s role).
- **New/fused:** `BeatBecome.tsx` (fuses `BeatWatch` + `BeatReveal` +
  `BeatCuration` into one surface).
- **Retire:** `BeatSlider.tsx`, `SynthesisSlider.tsx` (slider theater);
  `JoinRecordPreview.tsx`'s tab system at onboarding (Record/Page/Agent belongs
  on the real record later, not here).
- **Change:** `screen.tsx` orchestrator — three states (drop / become /
  account) instead of work + four beats; fire synthesis from BECOME entry so
  any calibration actually feeds it; keep both save paths.
- **Keep:** `JoinAccountStep.tsx`, the parse/extract APIs, `synthesisSession.ts`
  engine, the draft persistence, the privacy note.

## Primitives — enhance / add (founder is open to this)

- **Add `DropField`** (or extend `Textarea`): the universal input — one field
  that accepts paste, drag-drop, and a file picker, with a client-side source
  marker (text, per DESIGN.md — never fake activity). Reused on the hub later.
- **Reuse `Row` presets** for the quiet added-items list (calm register) and
  for the assembling record list in BECOME (dense register).
- **Reuse `Card`** for the assembled project cards in BECOME (single
  inspectable object — allowed). No cards-in-cards.
- **No new glass / no gradients.** Blue stays rationed (live/active/done).
- The `/design` showcase must render any new primitive in every state (the
  gate in PRIMITIVES.md §4).

## Mobbin references (what each proves)

- [Chronicle — Create a new Chronicle](https://mobbin.com/screens/d8cc6eeb-0644-4536-a8ca-8b581c708bf5)
  — one dark, centered entry; input methods as one choice, not stacked
  sections. The DROP model.
- [Gamma — Create with AI](https://mobbin.com/screens/b5761aab-ebe2-4882-909f-7a74c0955dca)
  — same: methods presented as one decision with a recommended default.
- [Pi — what's your name](https://mobbin.com/screens/009c58f1-13a7-45c3-a451-be2e59579b74),
  [Cosmos](https://mobbin.com/screens/5bde881f-126d-4e6e-9de0-2d7742d51ace),
  [Fabric](https://mobbin.com/screens/29349a07-6bb1-470a-8244-04bf578d8ae5) —
  one question, one centered input, vertically centered (the dead-space fix).
- [Lovable — building a portfolio live](https://mobbin.com/screens/b6847b07-4933-471b-9153-0f1838ada822)
  — the BECOME model: actions stream on the left, the artifact (a builder
  portfolio) assembles on the right. Our synthesis session, done well.
- [Gamma — content streaming into the doc](https://mobbin.com/screens/6154cf8d-d6ca-4fc0-8e6f-8d40c4d1288d)
  — same split, content filling in as it generates.
- [mymind — Serendipity keep/forget](https://mobbin.com/screens/853ba953-4a43-4bb3-8081-ceb7b9fe87b6)
  — the strange-adjacency import: calm card-at-a-time triage. Inline curate
  feel for BECOME.
- [Substack — Recommend 3 and continue](https://mobbin.com/screens/54a7f989-dd23-46f3-a44c-08c844d21f0d)
  — the checklist alternative for inline curation (uncheck what's out).

## Build sequence

1. `DropField` primitive + render it on `/design` (all states).
2. `JoinDropStep` (the new front door); wire into the orchestrator behind the
   existing flow so nothing breaks; render in browser.
3. `BeatBecome` (the fused wow); fire synthesis on entry; inline curation.
4. Orchestrator rewrite to the three-state machine; retire the slider beats.
5. Trim `JoinAccountStep` copy to match the new flow.
6. Delete the retired beat files + slider.

## Proof / gate

- Done = each surface renders in a browser (`pnpm dev:emulator`, seeded dev
  login) at desktop + mobile, steady AND sparse data.
- Gate ship on the adversarial screenshot critique vs DESIGN.md + this spec —
  not on lint/typecheck (those are the floor). Specifically check: DROP is
  vertically centered with no dead space; BECOME has one primary thing (the
  assembly), curation happens once; chrome does not flip register mid-flow.
- Latency/quality gut-check on real synthesis before locking BECOME's layout
  to the live timing.
