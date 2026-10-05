# Sources that push an agent past its owners' expertise

Research for [#161](https://github.com/rhinehart514/Buffalo-Projects/issues/161), part of map [#159](https://github.com/rhinehart514/Buffalo-Projects/issues/159). Checked 2026-10-05.

## The answer

None of these sources belongs in the ~2K-token session load. What belongs there is a **scout block of about 150 tokens**: one "last checked" date per source, the Project's standing queries (competitor names, stack, buyer words), and at most 3 open proposals, each with a link and the goal it serves.

A **scout pass** does the reading. It runs as a subagent or a scheduled job, pulls only what changed since the cursor date, throws away anything that doesn't touch a stated goal, and writes back at most 3 proposals. The owner's agent reads the proposals. It never reads the feeds.

Here is a real example from this week's feeds. A Project calls `claude-sonnet-4-5`. The scout reads the Claude release notes since its last check and finds "deprecation of Claude Sonnet 4.5 … retirement … November 30, 2026," along with the Sonnet 5.5 launch at $2 / $10 per MTok. It proposes: "Migrate to `claude-sonnet-5-5` before Nov 30; same price tier, 1M context." The owner never had to know a deprecation feed exists.

I measured every free source below with live requests. Each one returns its answer in under a second, and each fits in 80–200 tokens once compacted. A weekly scout pass for one Project should cost about **$0.10 and 30K tokens** (my estimate, not measured end to end). The paid search tools cost real money per query, so they belong in the scout pass, never in the session.

## What each source surfaces, how to call it, and what it costs

"Measured" means I made a live request on 2026-10-05 from this machine. Token counts are characters ÷ 4, an approximation.

### 1. New model and API capabilities

| Source | What it surfaces | How an agent calls it | Measured cost | Fits the session? |
|---|---|---|---|---|
| Claude release notes, Markdown | Launches, deprecations, new API features, price changes | `GET https://platform.claude.com/docs/en/release-notes/overview.md`, then split on `### <date>` and keep entries newer than the cursor | 116 KB / ~29K tok for the whole file in 0.43 s. One week (Sep 28 to Oct 1) is ~750 tok. Sep 3 to Oct 1 is ~3.2K tok. Free. | Scout only. The delta is cheap, but a full month is already larger than the whole session budget. |
| Claude docs index `llms.txt` | A map of all 753 English doc pages, each with its `.md` URL | `GET https://platform.claude.com/llms.txt` | 82 KB / ~20K tok, 0.18 s. Free. | No. Use it to find a page, then fetch that one page. |
| Claude Models API | `max_input_tokens`, `max_tokens`, a `capabilities` object, and (since Oct 1, 2026) `line` | `GET /v1/models` with an API key | Not measured (needs a key). Free per the docs. | Scout only. Diff it against the models a Project actually calls. |
| OpenAI API changelog | Model launches, API features, pricing | `GET https://developers.openai.com/api/docs/changelog` (redirected from platform.openai.com). HTML, with month headings. | 520 KB HTML / ~14.7K tok of text, 0.28 s. **No RSS:** `/changelog/rss.xml` returned 404. | Scout only. It has to be sliced by month heading. |
| Gemini API changelog, Markdown | Model launches, API features | `GET https://ai.google.dev/gemini-api/docs/changelog.md.txt`, split on `## <date>` | 59 KB, 0.25 s. The two newest entries are ~444 tok. Free. | Scout only. |
| OpenRouter models list | Every hosted model across vendors (464 today), with `created`, `pricing`, `context_length`, `supported_parameters`, `knowledge_cutoff`, `expiration_date` | `GET https://openrouter.ai/api/v1/models`, no key | **772 KB / ~190K tok raw**, 0.49 s. The 12 newest, one line each, come to ~150 tok. | Scout only, and only if filtered in code. Never put the raw response in context. |
| GitHub release feeds | Releases of tools the Project depends on (for example, Claude Code is at v2.1.289, released Oct 3) | `GET https://github.com/<owner>/<repo>/releases.atom` or `api.github.com/repos/<o>/<r>/releases?per_page=3` | Claude Code atom feed: 210 KB. MCP spec atom feed: 12 KB. 0.3–0.4 s. | Scout only. Keep the titles and drop the bodies. |

What these turned up on 2026-10-05, all from primary sources:

- Claude Opus 5.5 launched Sep 22. It has 1M context and costs $4 / $20 per MTok.
- Claude Sonnet 5.5 launched Sep 28 at $2 / $10 per MTok.
- Sonnet 4.5 retires on the API Nov 30, 2026.
- Haiku 4.5's retirement is listed as "not sooner than October 15, 2026."
- OpenAI added computer use to its Agents API on Sep 29, and released `gpt-6.1-sol` the same day.

Any of these could force a move or open one on a Project. The owners would not go looking for any of them.

### 2. New tools an agent could connect to

| Source | What it surfaces | How an agent calls it | Measured cost | Fits the session? |
|---|---|---|---|---|
| Official MCP Registry | MCP servers with name, description, version, repo, and `updatedAt` | `GET https://registry.modelcontextprotocol.io/v0.1/servers?search=<word>&limit=N`. It also accepts `updated_since=<RFC3339>` and a cursor. No key. | `search=calendar&limit=3`: 2.7 KB raw (~670 tok), **~84 tok compacted**. `updated_since` for one week returned a **full page of 100** servers, mostly unrelated (Dubai grocery prices, UAE tax). 0.75–1.8 s. | Yes for an on-demand keyword search. No as a "what's new" feed, because the volume is too high. **Preview:** the repo README says "breaking changes or data resets may occur." |
| Context7 | Up-to-date library docs, with `trustScore`, `totalTokens`, and `lastUpdateDate` | `GET https://context7.com/api/v1/search?query=<lib>`, then fetch docs with a token limit | Search: 15 KB, 0.53 s, no key needed in my test. Full doc sets run to millions of tokens (Supabase: 2.38M), so a fetch must cap tokens. | Search fits. Doc fetches are on demand and capped. Whether the free tier needs a key or has rate limits: **unverified**. |
| npm registry search | New packages for a keyword | `GET https://registry.npmjs.org/-/v1/search?text=<q>&size=5` | 6 KB, 0.51 s. Free. | On demand. |
| Claude tool search tool (`defer_loading`) | Not a source. It is the mechanism that lets an agent carry hundreds of tools without paying for them up front. | `tool_search_tool_bm25_20251119` in `tools`, plus `defer_loading: true` on the rest | Docs: a typical 5-server setup uses "~55k tokens in definitions," and tool search "typically reduces this by over 85 percent," loading 3–5 tools. It is not metered separately. | Yes. Use it so a scout-discovered MCP server costs nothing until it is called. |

### 3. Competitors, open source, adjacent products

| Source | What it surfaces | How an agent calls it | Measured cost | Fits the session? |
|---|---|---|---|---|
| GitHub search API | New repos for a topic, sortable by stars, filterable by `created:>DATE` | `GET api.github.com/search/repositories?q=<q>+created:>DATE&sort=stars&per_page=5` | 35 KB raw (~8.8K tok) for 5 repos, **~124 tok compacted**, 0.46 s. Limits: 10 req/min unauthenticated, 30/min authenticated, 1,000 results max per query (GitHub docs). | On demand, compacted. |
| Hacker News (Algolia) | Launches ("Show HN"), discussions, points over time | `GET hn.algolia.com/api/v1/search_by_date?query=<q>&tags=story&numericFilters=created_at_i>T,points>N&attributesToRetrieve=title,url,points,created_at` | 10 hits: 2.5 KB, **~184 tok**, 0.38 s. No key. | On demand. **Noisy:** "fantasy" matched "Elastic fantastic" and "Meta's Muse is fantastic." It needs exact phrases plus a points floor. |
| Product Hunt API v2 | Daily launches by topic | GraphQL at `api.producthunt.com/v2/api/graphql` | **Returned 401 without an OAuth token.** Each owner would need a developer token. Commercial-use terms: **unverified**. | Not until someone gets a token. |
| Claude web search tool (server-side) | Open-web results with citations and `page_age` | `{"type":"web_search_20260318","name":"web_search","max_uses":3,"allowed_domains":[…]}` | **$10 per 1,000 searches**, plus result tokens as input. The docs' single-search example used 6,039 input tokens. Versions from `20260209` on filter results in code before they reach context, which cuts tokens. | Scout only. Cap it with `max_uses`. |
| Claude web fetch tool | Full text of a known URL | `web_fetch_20260318` with `max_content_tokens` | No per-fetch fee, tokens only. Docs: an average page is ~2,500 tok, a large docs page ~25K, a paper PDF ~125K. It can only fetch URLs that already appear in the conversation. | On demand, with `max_content_tokens` set. |
| Exa | Neural web search, company and people search | REST or MCP | $4 per 1K searches (instant), $7 per 1K (auto), $1 per 1K pages of contents. $10 in free credits each month. | Scout only. |
| Tavily | Search plus extraction made for agents | REST or MCP | Basic search is 1 credit, advanced is 2. 1,000 free credits a month, then $0.008 per credit. | Scout only. |
| Brave Search API | Independent web index | REST | $5 per 1K requests, with $5 free each month (a card is required). | Scout only. |

### 4. Patterns agents already use for this

- **Just-in-time context.** Anthropic's context-engineering post: agents "maintain lightweight identifiers (file paths, stored queries, web links, etc.) and use these references to dynamically load data into context at runtime." Applied here, the scout block holds the stored queries and links, not the results.
- **Progressive disclosure.** Agent Skills docs: metadata costs "~100 tokens per Skill" and is always loaded. Instructions load only when triggered, at "under 5k tokens." Resources cost "none until accessed." The scout block should follow the same tiers: one line in the session, details behind a link, raw data never in context.
- **Structured note-taking.** The same post says agents write notes "persisted to memory outside of the context window" and read them back later. The scout's 3 proposals are those notes, and #159's "write only on real change" rule already covers them.

Jacob's own environment already has a `latent` skill ("capability discovery … ambitious ideation") and a `strategy` MCP (`strategy_challenge`, `strategy_reframe`, `strategy_fanout`). How they work inside was not examined. Before building a new scout, check whether either can run the scout pass.

## How a scout run fits the budget (estimate)

These are per Project per run, assuming one competitor term, one stack term, and one buyer term:

| Step | Input tokens | Money |
|---|---|---|
| Claude, Gemini, and OpenAI changelog deltas for one week | ~3K | free |
| OpenRouter newest models, filtered in code | ~0.2K | free |
| MCP Registry, GitHub, and HN searches (3 each), compacted | ~1.2K | free |
| 3 Claude web searches | ~18K (using the docs' 6K example per search) | $0.03 |
| Reasoning plus writing 3 proposals on Sonnet 5.5 ($2 / $10 per MTok) | ~25K in, ~2K out | ~$0.07 |
| **Total** | **~30K** | **~$0.10** |

Wall-clock time: every free endpoint answered in 0.18–1.8 s, so in parallel they finish in about 2 s. I did not measure Claude web search latency.

What the session pays: about 150 tokens for the scout block, plus whatever the owner chooses to open.

## What is still unproven

- That scout proposals are actually ones the owners wouldn't have thought of. This needs a test on Rodent Radar, NoPunt, and Puckcast: run the scout once, then have the owner mark each proposal "new to me" or "knew it."
- How well a model separates a real move from noise. The HN and MCP Registry results show the raw feeds are noisy.
- A real end-to-end cost. The $0.10 figure is arithmetic from the docs and my measured sizes, not a metered run.
- Commercial terms for Product Hunt and Context7, and whether Context7 needs a key.
- The OpenAI changelog has no feed, so slicing its HTML will break whenever the page layout changes.
- None of these sources covers revenue or people goals directly (pricing changes at competitors, grants, partner programs). Web search is the only general-purpose route, which makes it the most expensive part of the scout. A goal-specific source list per Project is the next thing to work out.

## Sources

- Claude release notes: https://platform.claude.com/docs/en/release-notes/overview.md
- Claude docs index: https://platform.claude.com/llms.txt
- Models overview and Models API: https://platform.claude.com/docs/en/models/overview
- Web search tool: https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Web fetch tool: https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
- Tool search tool: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Agent Skills overview: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Effective context engineering: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- OpenAI API changelog: https://developers.openai.com/api/docs/changelog
- Gemini API changelog: https://ai.google.dev/gemini-api/docs/changelog
- OpenRouter models: https://openrouter.ai/api/v1/models
- MCP Registry: https://github.com/modelcontextprotocol/registry, API at https://registry.modelcontextprotocol.io/v0.1/servers
- GitHub search API: https://docs.github.com/en/rest/search/search
- HN Algolia API: https://hn.algolia.com/api
- Context7: https://context7.com/api/v1/search
- Exa pricing: https://exa.ai/pricing
- Tavily credits: https://docs.tavily.com/documentation/api-credits
- Brave Search API: https://brave.com/search/api/
- Product Hunt API: https://api.producthunt.com/v2/api/graphql (401 without a token)
