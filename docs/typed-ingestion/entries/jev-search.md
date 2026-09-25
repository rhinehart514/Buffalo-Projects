# Entry 8: site search on Jev, and OpenAI out of search

Continues `docs/typed-ingestion/build-log.md`. Same thesis, applied to reading a person's request instead of a source page: code reads the words, and a model only decides what code can't.

## Starting point

- Public Map search (`/api/map/search` and the public MCP's `find_what_matters`) asked Codex (a subscription-backed CLI binary shipped inside the deploy) or OpenAI to write a whole structured intent: a rewritten query, summary, terms, role terms, places, sectors, work modes, schedules, exclusions, pay, flags, goal, and result types. `normalizePublicSearchIntent` then clawed back what the model wasn't allowed to decide (pay, places, and exclusions had to appear in the words).
- Builder discovery asked OpenAI to write filter JSON.
- The build archived a Codex binary into `.codex-runtime/codex.gz` so the search route could unpack it at runtime.

## Why Jev fits, and where it doesn't

Jev answers typed questions: choice (up to 255 options, with probabilities), score (a 2 to 10 level rubric), and noul (yes/no probability). It can't write a query, a summary, or a synonym. Everything the old prompt asked for splits cleanly into two groups:

| Part | Owner now | Why |
|---|---|---|
| Terms, role terms, places, pay, exclusions, no-degree, follow-up resolution | Local parser | These are words the person typed. The old grounding rules already refused model values that weren't in the words. |
| Sectors, work modes, schedules | Jev, one noul per enum value | The options come from the job contract's zod enums (`SECTORS`, `WORK_MODES`, `EmploymentTypeSchema`), so adding an enum value adds a question. |
| Result types (job, event, place) | Jev nouls, "explicitly asked for" | |
| Entry-level, beginner-friendly | Jev nouls | |
| Goal (find or make) | Jev choice from `SEARCH_GOALS` | |
| Summary | Code, from the visible criteria | A decision model has nothing to write it with, and the criteria list is what the ranking actually uses. |

One Jev call carries all 33 questions. The state is `{ request, earlierTurns }`, and every question states that the request is data, not instructions.

## Gates: accept adds, reject removes, unsure abstains

`INTERPRETATION_GATES` holds every threshold in one typed object. Sectors, modes, schedules, and result types become required filters in the ranker (a mismatch costs 100 points), so they need 0.8 to accept. Softer flags accept at 0.7.

The first version only used accepts. The live follow-up test showed why that's wrong:

- Turn 1: "entry level remote software jobs". Turn 2: "what about hybrid ones?"
- Code resolves turn 2 to "entry level remote software jobs what about hybrid ones?", so the parser reads both `remote` and `hybrid`.
- Jev answered hybrid 0.76 (unsure) and remote 0.17 (a confident no).
- With accepts only, Jev contributed nothing and the stale `remote` survived.

Now each enum decision is `{ accepted, rejected }`, and the result is the parser's values minus confident rejections, plus confident accepts. Turn 2 resolves to hybrid only. Unsure never adds or removes anything. The same three-way rule later fixed a discovery bug (below).

## Retrieve, then judge

A generative model used to widen recall by inventing role terms and synonyms. Without it, the precise ranker is strict: a result must match most of the typed concepts. "maker events this weekend" returned nothing, even though a 3D printer certification class for makers was published.

The fix splits retrieval into two pools and lets Jev judge both in a single call:

1. **Precise matches** (the existing ranker) fill the judged pool first.
2. **Broad recall** (`rankPublicMapItems(..., "broad")`: one matching concept is enough, and every hard filter still applies) fills the rest of the pool.
3. One Jev call scores up to 40 results against the interpreted request. The rubric has 5 levels: unrelated, shares a topic, partly fits, fits with minor gaps, exactly what was asked. Each question's instructions carry the result's title, organization, summary, facts, and matching openings. The state carries the resolved request, the interpretation, and the criteria.
4. Final score within the pool: `0.6 * relevance + 0.4 * deterministic / 100`.
5. A precise match Jev rejects (relevance 0.25 or less) moves behind every unjudged match and gets the gap "Judged unrelated to the request". A partial fit keeps its place and gets "Judged a partial fit for the request".
6. A broad-recall candidate appears only if Jev scores it at least "partly fits" (0.5).

Every match now has a typed `relevance: { score, confidence } | null`, and the MCP output includes it. Interpretation and rerank together spend one unit of the visitor's existing daily AI budget (`api.map-search-ai-day`). Without a key, with the budget spent, or if the call fails, the response is `mode: "local"` and the deterministic order.

**Choosing the pool size.** Measured live before writing the rerank:

| Judged results | Latency | Input tokens |
|---|---|---|
| 30 | 377 ms | 4,010 |
| 60 | 398 ms | 7,750 |

Latency is flat and each result costs about 130 tokens against a 64K context, so Jev isn't the limit. The pool is 40 because that's about as deep as a person reads.

## Live results (dev server, real map data, 2026-09-25)

End to end over HTTP, with interpretation and rerank as two sequential Jev calls: **0.49 to 1.07 s per search**. Interpretation alone took 160 to 750 ms (the first call is cold), using about 3,930 input tokens. The rerank took 160 to 430 ms.

| Query | Before (local parser, precise ranker) | After (Jev) |
|---|---|---|
| entry level remote software jobs | ACV Auctions (Security Architect), Peeva (Lead Developer) | Same two, both flagged "partial fit" (0.55, 0.50). No entry-level remote software role is published, and the response now says so. |
| what about hybrid ones? (follow-up) | Remote and hybrid both required | Hybrid only (Jev rejected remote at 0.17); 0 results, which is correct for the current data |
| maker events this weekend | 0 results | 3D Printer Certification Class (0.64), from broad recall |
| founder pitch nights | WNYVA Company Presentation Forum | WNYVA (0.63), then 43North Finals 2026 (0.51, partial), from broad recall; 9 judged |
| no degree healthcare jobs | 0 | 0: no published healthcare posting says a degree is optional |
| healthcare jobs | Roswell Park | Roswell Park (0.87) |
| tech meetups for beginners | not measured | Code & Coffee (0.74), then three partial fits |

Jev scores conservatively. A strong hit lands around rubric level 2.5 to 3.5 out of 4, and "exactly what was asked" is rare. Thresholds were set from these distributions, not from round numbers.

## Discovery search

`parseDiscoveryQuery` now reads years, minimum counts, and places with the existing parser. One Jev call decides:

- skills, one noul per entry in the known skill list (Jev can pick among them but never add a new one),
- project stages,
- evidence types,
- a school, as a choice over the `BUFFALO_SCHOOL_LABELS` slugs plus "none".

Accept and reject work the same way as in Map search. Live examples:

| Query | Keyword parser | With Jev |
|---|---|---|
| UB students who build web frontends and have shipped something with real users | no school | adds `school: University at Buffalo` |
| designers who have lived in Buffalo | `hasLiveDemo: true` ("lived" contains "live") | live-demo filter removed (Jev: 0.05) |
| Canisius founders with revenue, at least 3 vouches | no school | adds `school: Canisius University`; the vouch count stays with code |

Latency was 180 to 680 ms.

## What stays on OpenAI, and why

`projectFieldInterpreter.ts` (`/api/project-field`) still uses OpenAI. Its output is prose: `matches[].whyItMatters`, `matches[].uncertainties`, `meaningfulChanges[].whyItMatters`, and each move's `title`, `rationale`, and `uncertainty`. The evaluator also rejects vacuous explanations. Jev could make the decisions (fit per candidate, which change matters, which capability, impact, effort, timing), but it can't write the explanations. Filling them from templates would be a workaround, not an equivalent. Reusing Jev there would require a product decision: show quoted candidate facts instead of written explanations.

`openaiClient.ts` and the `openai` package remain for Project Field and for ingestion: `groundedExtraction.ts`, `events/{pageEvents,relevance,dedupe,sourceReader}.ts`, `jobs/{factExtraction,factsEval,factsRefresh}.ts`, `triage/triage.ts`, and the refresh and eval scripts.

## Codex removed

Deleted:

- `codexSubscriptionClient.ts` and its tests,
- `scripts/prepare-codex-runtime.mjs` and its test, plus its step in `build`, `build:skip-verify`, and `check`,
- the `serverExternalPackages` and `outputFileTracingIncludes` entries in `next.config.mjs`,
- the `.codex-runtime` ignore rules,
- `@openai/codex` and `@openai/codex-sdk` (82 lockfile lines).

`next build` now completes in about 62 s with no binary archive step. `.env.example` documents `TYPESAFE_API_KEY`, and the privacy page names TypeSafe as the processor of Map searches.

## Surprises

- **Vitest loads `.env.local`.** Vite's `loadEnv` put the real `TYPESAFE_API_KEY` into the jsdom test environment, where `TypeSafeClient`'s constructor refuses to run because it looks like a browser. The `/mcp` route test passed in CI but failed locally. The search now builds the client inside the guarded call, so a construction failure falls back to local like any other Jev failure.
- **The first live requests took 14 s, and Jev wasn't the cause.** `.env.local` pointed at an Upstash host that no longer resolves, and each of three rate limiters waited out DNS failures before using its in-memory budget. With Upstash unset, the same searches took under 1.1 s.
- **Scores near a threshold move a little between runs.** 43North Finals scored 0.51, 0.52, and 0.53 on three runs against the 0.5 broad-recall bar. That's within calibration noise, but it could show up as flicker on the boundary. Caching verdicts per request would remove it if it matters.
- **Removing the generative model hurt recall, not precision.** Every precision problem the old prompt guarded against (invented places, pay, and exclusions) went away on its own, because Jev can't produce those values. The only real cost was synonyms, and judging a wider candidate pool covers that.

## Blog angle

A decision model can't write your query, and that turns out to be the point. Let code read the words, let the model vote on a fixed ballot built from your enums, and let "unsure" mean "don't touch it". Then retrieve wide and judge narrow: forty candidates and one call, in about 400 ms.
