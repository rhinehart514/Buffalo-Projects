# What a cold agent session loads today

Research for [#162](https://github.com/rhinehart514/Buffalo-Projects/issues/162), part of map [#159](https://github.com/rhinehart514/Buffalo-Projects/issues/159). Measured October 5, 2026 on Jacob's machine: Claude Code 2.1.285, codex-cli 0.160.0, repo at `main` (`c3a86e474`) with the working tree as found.

**Token method:** characters ÷ 4 (`wc -c`), rounded. Not a tokenizer count; treat as ±20%.

## The answer

A cold Claude Code session in this repo **auto-loads ~2.4K tokens** of instructions. A cold Codex session **auto-loads ~4.4K**. Both are then told to read much more: if an agent follows every "read first" instruction literally before substantive work, it reads **~102K tokens**, 58% of which is `PRODUCT_MODEL.md`.

The state, goals, and next moves that actually steer a decision fit in **~1.8K tokens**, but today they live as fragments in five different files, and those fragments disagree on what the next move is.

## What loads automatically, per the official docs

**Claude Code** ([memory docs](https://code.claude.com/docs/en/memory)):

- `~/.claude/CLAUDE.md` and every `CLAUDE.md` from the filesystem root down to the working directory load at launch.
- `AGENTS.md` is read **only when no `CLAUDE.md` exists** in the working directory or above (default `instructionFiles: claude-md-or-agents-md`). This repo has a `CLAUDE.md`, and no `agents-md@builtin` setting exists in `~/.claude/settings.json`, so **repo `AGENTS.md` is not loaded at launch**.
- `@path` imports are expanded at launch. Plain Markdown links like `[AGENTS.md](AGENTS.md)` are not. Every pointer in repo `CLAUDE.md` is a plain link or backticked path, so everything it names is instructed, not loaded.
- Auto memory: the first 200 lines or 25KB of `MEMORY.md` load every session; topic files load only on demand.
- `~/.claude/CLAUDE.md` here is a symlink to `~/.agents/AGENTS.md`. The docs say Cowork desktop sessions skip a symlinked user `CLAUDE.md`, so in Cowork Claude would start with only the repo file and memory.

Direct evidence: this research session's own context contained exactly `~/.claude/CLAUDE.md`, repo `CLAUDE.md`, and `MEMORY.md`, and nothing else from the list.

**Codex** ([AGENTS.md docs](https://learn.chatgpt.com/docs/agent-configuration/agents-md)):

- Loads `~/.codex/AGENTS.override.md` or `~/.codex/AGENTS.md`, then `AGENTS.override.md`/`AGENTS.md` from the git root down to the working directory. Combined cap `project_doc_max_bytes`, default 32 KiB; no override is set in `~/.codex/config.toml`.
- Linked files are not loaded automatically.
- `~/.codex/AGENTS.md` is a symlink to the same `~/.agents/AGENTS.md`, so the global layer is identical across both tools.
- Codex does not read `CLAUDE.md` (no `project_doc_fallback_filenames` set; fallback names only apply when `AGENTS.md` is missing anyway).
- `~/.codex/config.toml` sets `[memories] use_memories = false`, so Codex has no equivalent of `MEMORY.md` at startup. `~/.codex/JACOB.md` and `DESIGN.md` exist but nothing loads or references them.

Codex auto-load: 5,747 + 11,680 = 17,427 bytes, under the 32 KiB cap.

## Token table

| File | Chars | ~Tokens | Claude Code | Codex | State / goals / next moves / authority | Boilerplate |
| --- | ---: | ---: | --- | --- | --- | --- |
| `~/.claude/CLAUDE.md` = `~/.codex/AGENTS.md` = `~/.agents/AGENTS.md` | 5,747 | 1,436 | **Auto** | **Auto** | Authority: L9–16 "How we work" (~157: off-limits list, stop points, pick-at-a-fork). Stack L67–69 (~19). No project state. | L18–40 product philosophy (~631), L41–66 voice and writing (~539). Stable persona, not state. |
| Repo `CLAUDE.md` | 2,531 | 632 | **Auto** | No | Goal + date: L9–13 Oct 5–11 one-shipment-a-day sprint (~148). Pointers L15–25. | L1–8 read-first pointers (~147); learning/teaching style L20–25. |
| `MEMORY.md` (Claude auto memory index) | 1,515 | 378 | **Auto** | No (memories off) | 11 one-line pointers to topic notes. Most carry dated decisions or standing constraints (deploy path, venue wording rule, data strategy, CI runtime). Topic files total ~5.3K, on demand. | None; already compact. |
| Repo `AGENTS.md` | 11,680 | 2,920 | Instructed (CLAUDE.md L5) | **Auto** | Sprint goal L26–41 (~529, duplicates CLAUDE.md L9–13 with more detail). Authority L73–79 (~228), L97–103 (~222). Oct 13 fact L95. | Read-first list L7–24, stack/engineering values L43–58, learning L60–71, verification method L81–87 (~1.2K together). |
| `~/.agents/OUTPUT.md` | 3,594 | 898 | Instructed, before every output | Instructed (global L7) | None. | All of it: voice and output shape. |
| Repo `OUTPUT.md` | 2,373 | 593 | Instructed | Instructed (AGENTS L9) | None. | All of it; overlaps the global OUTPUT.md. |
| `~/.agents/WRITING.md` | 10,596 | 2,649 | Instructed, before longer prose | Instructed | None. | All of it: launch shape and examples (L80–196 are examples). |
| `state.md` | 43,437 | 10,859 | Instructed (CLAUDE.md L17) | Instructed (AGENTS L14) | Summary L1–7 (~316). Oct 13 facts L9–28 (~671). What works now L84–104 (~1.2K, with real counts). Finish-before-Oct-13 L186–194 (~442). Next move L202–208 (~355). Oct 5 production numbers L226–240. | Release history table L106–145, audit narrative L210–247 (~2K) are history and evidence, better behind a link. |
| `PRODUCT_MODEL.md` | 235,835 | 58,958 | Instructed, "relevant parts" | Instructed | `context.intent/focus/constraints` L16–27 (~274). `selection_status`, `active_company_bets`, `business_priority_note` L166–195 (~550). `coverage[].next_check` L28–157 (~1.6K). | `sources` (~7.7K), `nodes` (~28K), `edges` (~12K), `questions` (~2.5K), `changes` (~3.1K): ledger detail, fetch on demand. |
| `docs/product/next-ships.md` | 21,674 | 5,418 | Instructed | Instructed | Business priority + bet table L7–24 (~1.3K). Five proposed ships L73–186 (~2.3K). | L26–72 twelve-question frame and backend map; L187–201 maintenance notes. A derived view of PRODUCT_MODEL. |
| `CONTEXT.md` | 10,288 | 2,572 | Not instructed by CLAUDE/AGENTS (reached via CONTEXT-MAP.md L5; named in #159 notes) | Same | Domain vocabulary and authority definitions (Project owner vs collaborator, WorkEntry privacy). Shapes correctness, not priorities. | No state, goals, or next moves. |

Also on the AGENTS.md L11–18 read-first list (instructed, not loaded): `docs/product/operating-model.md` ~964, `docs/roadmap/README.md` ~1.6K, `docs/architecture/codebase.md` ~2.4K, `CONTEXT-MAP.md` ~2.2K, `docs/architecture/domain-model.md` ~7.4K, `CONTRIBUTING.md` ~2.4K, `docs/runbooks/ship-or-open.md` ~748.

Not measured: Claude Code's and Codex's own system prompts, tool schemas, MCP server instructions, and skill listings. In this session those are larger than all the instruction files combined, but they are outside the repo's control.

### Totals

| Path | ~Tokens |
| --- | ---: |
| Claude Code auto-load (global + repo CLAUDE.md + MEMORY.md) | 2,446 |
| Codex auto-load (global + repo AGENTS.md) | 4,356 |
| Added before any user-facing reply (two OUTPUT.md) | +1,491 |
| Added before longer prose (WRITING.md) | +2,649 |
| Literal read of every "read first" file before substantive work (Claude path) | ~102,400 |

## Findings that matter for #159

1. **The two agents start from different files.** Claude gets `CLAUDE.md` + memory and only reaches `AGENTS.md` by obeying a link. Codex gets `AGENTS.md` and never sees `CLAUDE.md` or memory. The authority rules survive in both because they are restated in each file, but the decision context does not match.
2. **Nothing auto-loaded carries current project state.** The auto-loaded layer holds persona, voice, authority, and a dated sprint. Project state, goals, and next moves only arrive if the agent chooses to read `state.md`, `PRODUCT_MODEL.md`, or `next-ships.md`.
3. **Three "next move" statements disagree.**
   - Repo `CLAUDE.md` L9–13 and `AGENTS.md` L26–41: one shipment a day, Oct 5–11.
   - `state.md` L202–208: a complete October 13 attendee path with a real result.
   - `PRODUCT_MODEL.md` L166, L195 and `next-ships.md` L7–24: one accepted customer result and response loop with cost receipts; the earlier ship order is marked `selection_freshness: "stale"` (L176).
   An agent's priority depends on which file it read last.
4. **Goals have no target numbers.** Real current numbers exist (14 interest records, one non-admin account active in 30 days, 34 WorkEntries across three Builders, 1,331 live jobs in `state.md` L210–240), but no file pairs them with a target. #159 requires "goals with real current numbers"; today there is the number or the goal, never both.
5. **Counts drift between sections.** `state.md` L88 says 1,495 job postings; L214 says 1,331 current jobs and explains 1,495 is postings, not openings. A 2K summary needs one number per goal with a date and source.
6. **Authority rules are repeated four times**: global L9–16, repo `CLAUDE.md` L11–13, repo `AGENTS.md` L97–103, `PRODUCT_MODEL.md` L19–27. Same content, ~600 tokens total. One copy in the always-loaded layer is enough.
7. **Output guidance is ~4.1K tokens across three files** (two OUTPUT.md + WRITING.md) and carries no project state. It is the largest instructed block after the state files.

## Minimum set that carries state, goals, and next moves (~1.8K)

If a cold session read only these slices, it would know what the product is, what is true now, what Jacob is aiming at, what to do next, and what it may not do:

| Slice | ~Tokens | Carries |
| --- | ---: | --- |
| Global AGENTS L9–16 (already auto-loaded) | 157 | Authority: off-limits, stop points, decide at forks |
| Repo `CLAUDE.md` L9–13 | 148 | This week's goal and its dates |
| `PRODUCT_MODEL.md` L16–27 | 274 | Intent, focus, hard constraints |
| `PRODUCT_MODEL.md` L166 + L190–195 | ~140 | Current business priority, active bets, what is stale |
| `state.md` L1–7 | 316 | What is live vs unproven, as of a date |
| `state.md` L186–194 | 442 | Concrete finish list before Oct 13 |
| `state.md` L202–208 | 355 | Stated next move |
| **Total** | **~1,830** | |

Plus `MEMORY.md` (~378) for Claude only, already loaded. With it, Claude's total is ~2.2K.

Left out on purpose: OUTPUT/WRITING (style, not state), `CONTEXT.md` (vocabulary; fetch when touching the domain), the ledger's nodes/edges/sources (evidence; fetch by ID), release history.

This set still has two gaps that only a new artifact fixes: the next-move conflict in finding 3, and goals without targets in finding 4. That is the case for #159's Project model: one generated ~2K block with each goal's current number, target, and date, and a single next-move list, instead of seven slices that disagree.

## What is unproven

- **Which parts change decisions** was judged by content, not by experiment. No ablation was run (same task with and without each slice, compare choices). That is the test that would prove the minimum set is sufficient.
- Token counts are chars ÷ 4, not a tokenizer.
- How strictly agents obey "read first" instructions was not measured; the ~102K figure is the ceiling, not observed behavior.
- Claude Code behavior is from docs plus this session's own context; Codex behavior is from docs and config only. No cold Codex session was captured.
