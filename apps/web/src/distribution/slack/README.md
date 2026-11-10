# Ask Buffalo (Slack assistant)

Local Slack assistant for the WNY Startup Community workspace. It answers questions about **events** (WNY Pulse first, then distinct Buffalo Projects listings), **jobs** (the public Buffalo Projects job index) and **programs and funding** (the reviewed opportunity catalog, once the public server lists it). By default it is restricted to `bp-test-digest` (`C0CG7D4HQEM`) and the two authorized pilot participants in workspace `TL8MSA6FM`; every wider surface is an explicit switch in `access.json` (below) that defaults off. No automatic digest schedule, submissions, applications or registrations.

Feeds, the weekly digest and the monthly poll are separate (`cli.mjs`, `digest.mjs`, [`feeds/`](feeds/README.md)).

## What to ask

Select `@Buffalo` from Slack’s mention menu:

- “Give me 3 tech events this week”
- “What tech events are happening this week?”
- “Free tech events this Saturday”
- “Online networking events tomorrow”
- “Startup events next week”
- “In-person events November 12”
- “Events 2026-11-12 to 2026-11-15”

Mention the bot again in the same thread with “only free ones” or “what about next week?” to refine your own search. Structured criteria are retained for 30 minutes and survive service restarts. Another person’s criteria are not reused.

When `allowRequestText` is set (see *Jev reads the request*, below), Jev reads the meaning of each addressed message and code validates it; otherwise, and whenever Jev is capped out or fails, interpretation is local and deterministic. Supported topics are tech, startup, networking, and all events. Supported dates include today/tomorrow, weekdays, this/next week or weekend, named month/day, ISO ranges, and “next N days.” Windows must be upcoming, at most 28 days, within 90 days. Distances, time-of-day preferences, multiple topics, exclusions, event rankings and unknown constraints prompt clarification instead of silently widening the query. Channel history, other people's messages and unrelated text never go to a model or public search service.

Free/paid and online/in-person filters include only stated facts. Pulse uses its price/virtual fields; BP uses its admission field and stated venue. Unknown prices, unknown venues and hybrid formats are excluded when a corresponding filter is requested. BP date/cadence wording is preserved; no precise time is invented.

Jobs and programs, in the same ways:

- “Remote design jobs”, “jobs paying over 60k in Buffalo”, “entry-level healthcare jobs”, “3 tech internships”, then “only hybrid ones”
- “Accelerators for an early-stage startup”, “grants for a small business”

`routeRequest` (`route.mjs`) decides locally whether a message is about events, jobs or resources before anything leaves the process. A message naming more than one (“jobs or grants”) gets one clarifying question and no search. A follow-up with no subject word (“only hybrid ones”) stays with the same person's previous kind in that thread. With Jev request reading off, an unrecognized message that the local event grammar cannot read gets the same clarifying question.

## Jobs and resources

`jobs/searchRequests.mjs` parses the message locally into the typed filters of the public read-only `search_jobs` tool: work mode, minimum pay (hourly amounts are converted at 2,080 hours so hourly and annual postings compare), town, sector, tech, level, internship/apprenticeship/contract/temporary, no-degree, count, and role words from a fixed vocabulary (sent as `query`). Nothing else from the message leaves the process; unknown words, part-time/full-time, distances and other unfilterable constraints ask for clarification instead of widening. Results are newest first. Pay appears only when the posting stated it (`facts.pay`, or `compensation` with provenance `disclosed`); estimated pay is never shown, and a pay filter drops any opening without posted pay. Links go to the employer's application URL, https only. Jev is not used for jobs.

`opportunityActions/searchRequests.mjs` maps the message to catalog kinds (accelerator, capital, grant, permit, procurement, technical-assistance, resource-directory) and stage, and calls the public `search_opportunities` tool with a description built from those typed values. **The public server does not list that tool today** (the reviewed catalog ships only in the separate `buffalo-projects-tools` package), so the reader checks `tools/list` first and the bot answers that it can't search programs yet, pointing to `/start`. No catalog entries are copied or invented. Exposing `search_opportunities` on `buffaloprojects.com/mcp` switches this on with no Slack change.

Both share the events lifecycle: journal, dedupe, five-minute disk cache with labeled stale fallback, five-search queue, 30-second timeout and “Searching…” then update. `lib/publicMcp.mjs` is the shared public MCP client.

## Surfaces, access and feedback

All surfaces go through one admission (`bot.mjs` `admission`, `commandPermitted`, `interactionPermitted`) and one request path (`runtime.mjs`). Workspace and app ID must always match. People and places follow `~/.config/buffalo-projects/slack-events/access.json` (`access.mjs`), which `service.mjs install` creates once with these defaults and never overwrites:

```json
{ "channels": [], "directMessages": false, "slashCommand": false, "slashVisibility": "ephemeral",
  "allMembers": false, "welcome": false, "home": false, "unfurl": false, "feedback": true }
```

Unknown keys or wrong types reject the whole file and the bot falls back to the pilot defaults (`health.json` shows `access.valid: false`). The service re-reads the file every minute, so turning on a channel is an edit, not a code change or reinstall. The sender (`slack.mjs`) re-checks every write: workspace and bot identity, then the pilot channel's exact membership, or a configured channel's live membership, or that a DM is with an admitted person. Unadmitted destinations are refused before any network call. Slash replies go only to `https://hooks.slack.com/` response URLs and are ephemeral unless `slashVisibility` is `in_channel` (then only in admitted channels).

- **Mentions** answer in a thread, as before. **DMs** answer in the conversation. **`/buffalo <question>`** answers privately; the response URL is held in memory only, so a slash search interrupted by a restart is marked interrupted without a reply.
- **Feedback.** Every search answer ends with *Helpful* / *Not helpful* buttons keyed to the journaled request ID. A click records one vote per person per answer (a later vote replaces it) in `state/feedback.json` and replaces the buttons with a short thank-you (for everyone viewing that message). *Not helpful* also opens a modal with one optional note. `/buffalo feedback <text>`, a DM or mention starting with `feedback:` saves a free-standing note without searching. Items store time, user ID, request kind and surface, structured criteria, rating and note. Raw request text is stored only while `allowRequestText` is on. `node apps/web/src/distribution/slack/service.mjs feedback` prints counts by rating and kind and every note, newest first.
- **Welcome DM** (`team_join`, `welcome`): one message asking “What are you trying to do?” with example questions, journaled by event ID so a retry never sends twice.
- **App Home** (`app_home_opened`, `home`): this week's events, five newest jobs and how to ask, from the same caches; published at most once a minute per person.
- **Link previews** (`link_shared`, `unfurl`): buffaloprojects.com `/jobs/…`, `/events/…`, `/exhibits/…` and `/asks/…` links pasted in admitted conversations get a card built only from that page's own published title, description and https image (`unfurl.mjs`). People's profile links are never previewed.

### Interactive handlers

Button clicks and modal submissions are routed by prefix in `actions.mjs`: a click by its `action_id`, a submission by its view's `callback_id`. A handler module exports `{ prefix, handle(action, context) }` and is added to `ACTION_HANDLERS`; prefixes end in `:` and must not overlap (checked at startup). `context` is `{ payload, slack, runtime, feedback, access, after }`: the admitted Slack payload, the admission-checked sender, the runtime (`runtime.describe(requestId)` returns the structured request record), the feedback journal, the current access settings, and `after(promise)` for work that must not delay Slack's three-second acknowledgement. Registered: `feedback:`. The feeds' `pulse:` poll handler (`feeds/`) is registered separately.

### What each feature needs

`manifest.json` is the proposed manifest for the finished app (named Buffalo, with the Buffalo Projects rocket icon since November 10). The current install was granted `groups:read`, `groups:history`, `app_mentions:read`, `chat:write`, `groups:write` (read from `auth.test` on November 10) and subscribes to `app_mention` only. The manifest drops `groups:history` and `groups:write`, which no code uses.

| Feature | Scopes | Events / settings | Switch (default) | Works on current install? |
| --- | --- | --- | --- | --- |
| Mentions: events, jobs, resources | `app_mentions:read`, `chat:write`, `groups:read` | `app_mention` | pilot channel always; more via `channels` ([]) | Yes in the pilot channel. Public channels need `channels:read` |
| Feedback buttons and note modal | `chat:write` | Interactivity on | `feedback` (true) | No: interactivity is off, so clicks never arrive |
| `feedback:` notes | as the surface used | as the surface used | `feedback` (true) | Yes via mention |
| Direct messages | `im:history`, `im:read`, `chat:write` | `message.im`, Messages tab | `directMessages` (false) | No |
| `/buffalo` | `commands` | slash command `/buffalo` | `slashCommand` (false), `slashVisibility` (ephemeral) | No |
| Welcome DM | `users:read`, `im:write`, `chat:write` | `team_join` | `welcome` (false) | No |
| App Home | (none beyond bot) | `app_home_opened`, Home tab | `home` (false) | No |
| Link previews | `links:read`, `links:write` | `link_shared`, unfurl domain `buffaloprojects.com` | `unfurl` (false) | No |
| Channel inventory | `channels:read` | none | command, read-only | No: `missing_scope` |
| Who may ask | none | none | `allMembers` (false: the two pilot people) | n/a |

## User experience and safety

A request posts one “Searching…” response (threaded for mentions), then updates that same bot response with results or a visible retry message. Existing digest messages and other people’s posts are never edited. Unrecognized requests receive help without querying sources. The default is six results; explicit numeric or word counts from 1 to 10 are enforced. Results appear Pulse first, with source links and a single source-provided featured image when available.

Duplicate matching compares the occurrence date and canonical organizer link, or normalized event name with compatible organizer identity. Tracking parameters and known Meetup/Eventbrite/Luma URL variants are normalized; identifying query parameters are retained. Separate dates and events from distinct known organizers are preserved. Differently named cross-posts without a shared link can still require review; there is no universal event identity across these sites.

The sender revalidates workspace, bot identity, active private joined channel and exact pilot membership before every post/update. Socket admission validates app, workspace, channel, user and event type. The current install subscribes only to `app_mention`; the manifest adds the events in the table above. No broad history listener: channel `message` events are never subscribed, and `message.im` covers only DMs to the bot. Socket retries are deduplicated using a durable request journal, claimed before acknowledgement. Uncertain message writes are never reposted automatically. A known Slack rate-limit rejection may be retried within a bounded delay. At most five source searches queue; overload gets a visible response. Searches time out after 30 seconds. If the service restarts mid-search, it replaces its known searching message with a retry instruction rather than sending another post.

## Sources and caching

`events/wnyPulse/read.mjs` reads the public Pulse calendar’s current anonymous Supabase configuration from its public JavaScript. This is not a documented partner API. It selects only approved public event fields, not account or submitter metadata, and makes no backend writes. Interface changes fail closed. A supported feed/API from Pulse remains preferable before a wider rollout.

Pulse UTC DTSTART/RRULE values, deleted/modified exceptions, and their stated DST behavior are preserved. New York calendar dates determine search windows. BP uses the public read-only `search_events` MCP tool with dates and pagination only; no raw Slack text leaves the listener. BP pages are fetched with concurrency capped at four.

Public inventories are cached on disk for five minutes and concurrent identical reads coalesce. The current week is warmed on startup and every five minutes. Source failures use a cache no older than 24 hours with an explicit stale timestamp; older data is refused. Missing sources are disclosed. Cached inventory checks and upstream event-source checks remain distinct. A failed fetch never means an event was cancelled.

## Installed service

Installed November 9, 2026 as a user launchd agent: `com.buffaloprojects.slack-events`. It runs independently of the chat and terminal, starts at login, and restarts after a crash. This Mac must be awake, logged in, and online. This is not a hosted service or a production website deployment.

- Frozen application and local state: `~/Library/Application Support/Buffalo Projects/SlackEvents/`
- Private token files: `~/.config/buffalo-projects/slack-events/`, mode 0600
- Launch agent: `~/Library/LaunchAgents/com.buffaloprojects.slack-events.plist`
- Logs: `~/Library/Logs/buffalo-projects/slack-events{,-error}.log`

The installation bundles the application composition, shared TypeScript modules, and existing pinned dependencies into a self-contained Node service using the compiler already pinned by `tsx`. It builds and syntax-checks a staging artifact before replacing the application; the previous artifact is retained for rollback. Checkout edits do not change the running service. No new dependency installation, added hosting, paid model activation, or expanded Slack scope.

```sh
node apps/web/src/distribution/slack/service.mjs status
node apps/web/src/distribution/slack/service.mjs stop
node apps/web/src/distribution/slack/service.mjs start
node apps/web/src/distribution/slack/service.mjs restart
node apps/web/src/distribution/slack/service.mjs feedback   # feedback summary
node apps/web/src/distribution/slack/service.mjs channels   # read-only public channel inventory (needs channels:read)
```

To install an approved code update after checks, point at the existing private credential files, without printing values:

```sh
BP_SLACK_BOT_TOKEN_FILE="$HOME/.config/buffalo-projects/slack-events/bot-token" BP_SLACK_APP_TOKEN_FILE="$HOME/.config/buffalo-projects/slack-events/app-token" node apps/web/src/distribution/slack/service.mjs install
```

Install freezes the current local code and reloads the service. Stop the old terminal prototype first if it is still running. The first installation migrated its processed event IDs, preserving duplicate suppression. Status should report `connected`, `running: true`, and the expected private channel. Logs contain connection status, not tokens or raw Slack payloads. Never remove request state to repair a connection: that can allow duplicate replies.

## Manually reviewed digest

Standalone digest posts still require Jacob’s approval of exact wording and layout. A generated hash binds the content; it is not human authorization.

```sh
node apps/web/src/distribution/slack/cli.mjs preview /tmp/wnypulse-slack-draft.json
```

Review JSON `text` and `blocks`, then, only after approval:

```sh
BP_SLACK_BOT_TOKEN_FILE=/private/token/file node apps/web/src/distribution/slack/cli.mjs send /tmp/wnypulse-slack-draft.json APPROVED_SHA256
```

Drafts expire in one hour. A send-attempt marker blocks automatic retries after uncertain outcomes; check Slack before retrying. Do not remove the marker just because a timeout occurred. The app is Buffalo (the Buffalo Projects bot), with WNY Pulse attribution; it does not impersonate an official Pulse account.

## Verification

```sh
node --test apps/web/src/events/search*.test.mjs apps/web/src/distribution/slack/*.test.mjs apps/web/src/jobs/searchRequests.test.mjs apps/web/src/opportunityActions/searchRequests.test.mjs
pnpm --filter @buffalo/web exec vitest run src/distribution/slack/judgment.test.ts src/queries/searchJudgment.test.ts
pnpm --filter @buffalo/web exec eslint --no-ignore --max-warnings=0 'src/distribution/slack/*.{mjs,ts}' 'src/events/search*.mjs' 'src/events/wnyPulse/*.mjs' 'src/jobs/searchRequests*.mjs' 'src/opportunityActions/searchRequests*.mjs' src/lib/publicMcp.mjs
node scripts/check-architecture-boundaries.mjs
```

November 10 (Ask Buffalo build, not installed): 63 Node tests and 10 Vitest tests passed; targeted eslint, architecture boundaries and `pnpm lint:workspace` (no anti-slop growth) passed; the frozen bundle built outside the checkout and passed `node --check`. All Slack calls in tests are fakes. The only live Slack calls were read-only `auth.test` and the refused `conversations.list`. A live public `search_jobs` read with typed filters rendered three remote openings with posted pay. Nothing was posted, updated or installed; the running service is unchanged.

Earlier November 9 evidence: 21 focused tests passed for parsing, filter admission, follow-up context, source failure, cache restart/expiry, duplicate identity, channel restrictions, searching-to-result updates, and durable duplicate suppression. Targeted lint and architecture boundaries pass. Full `pnpm verify` was not run; nothing was merged or deployed to the website.

Earlier real human mention `1794246400.955649` received a private reply in 12.88 seconds. The managed-service cutover test reused the event-request path in that original thread, posting/updating one new bot response `1794247054.838079`; cached completion took 952 ms. This was an explicitly announced local verification, not a new human Slack message. Exact-message API readback confirmed the result. Re-admission after loading the persisted journal was suppressed. The launchd service connected and reconnected after a restart; a fresh human mention through the newly managed listener remains a user acceptance check. Cold public reads observed during this change took about 4–8 seconds, so cached latency is not an uncached guarantee.

## Shared judgment and activation

`queries/searchJudgment.ts` owns typed interpretation and relevance judgments shared with the existing web search. `lib/jevContract.ts` owns pure SDK questions, response validators and probability gates; the credential-bearing runner remains `services/jev.ts`. Query modules never construct clients or read credentials. `queries/eventSearchJudgment.ts` adapts explicit event criteria and public event candidates to that shared logic. Events enforces hard filters and Pulse-first identity; `distribution/slack/presentation.mjs` alone renders Slack blocks.

The private service reads `~/.config/buffalo-projects/slack-events/judgment.json`. Fresh installations default to **disabled**, zero daily calls, no external criteria processing and an empty source allowlist. Jacob explicitly approved the installed private pilot on November 9 at 20 provider calls per UTC day, structured-criteria processing, and seven exact public-source IDs. A key alone never enables calls. Activation requires explicit approval of provider usage and the call cap, an existing provider key through a private file, `allowCriteriaProcessing: true`, and exact `allowedSourceIds`. Pulse is `wny-pulse`; BP candidates use their stable feed ID where available, falling back to published source identity for curated records. Unallowlisted source records never reach the provider.

Only fixed structured criteria (topic, purpose, date/filter context) and allowlisted published candidate fields are supplied. People, thread IDs and conversation history are not sent; the text of the addressed message is sent only under `allowRequestText` (below). Two bounded calls may be used per search; retries are disabled for this caller and every attempt reserves a persisted daily call before contacting Jev. Malformed budgets fail closed. Exhaustion or provider failure falls back to local source-backed results. Jev can return candidate relevance/order, not new events or replacement facts. It cannot override exact counts, dates, price/format filters, source attribution, duplicate identity or Pulse priority. Suitability judgments do not establish who will attend.

Recognized meeting/learning purposes are bounded structured values, not an unrestricted chatbot. Without activated semantic matching, those requests explicitly identify results as topic matches rather than claiming the requested fit was judged. A fresh standalone request starts fresh; only actual follow-ups inherit the same person's recent structured criteria.

Refactor validation, November 9: 24 Node integration/policy tests and 49 shared/web/provider Vitest regressions passed (73 total), as did targeted lint, workspace lint and architecture boundaries. The frozen bundle was tested outside the checkout. Full web typechecking reports an existing error at `organizations/postingRead.ts:168` in unrelated local work; no errors remain in the changed search/judgment modules. Full release `pnpm verify` was not run, and no website merge or deployment occurred.

Private count verification reused the original event-request thread, posted/updated one new bot response `1794249437.117109`, and API readback confirmed exactly three event sections. Cached completion took 857 ms. Persisted re-admission was suppressed. No paid model calls were made. The initial refactor artifact connected with `judgment: local`; the subsequent approved activation is recorded below.


## Approved live Jev activation — November 9

Jacob approved enabling the 20-call daily cap and processing only structured criteria plus allowlisted public event facts. The existing Buffalo Projects provider key was copied into a private 0600 service credential file; its value is never recorded here. The installed allowlist is fixed to `wny-pulse`, `libcal-buffalo-erie-library`, `meetup-buffalo-startup-founder-101`, `meetup-buffalo-wordpress`, `meetup-buffalogamespace`, `tribe-sportsmens-tavern`, and `ub-calendar`. Unrecognized/new feeds remain excluded from external processing until explicitly added.

A real provider-backed “give me 3 tech events this week” verification posted/updated private reply `1794250014.273349` in the original request thread. Jev successfully returned eight candidate judgments; Slack readback confirmed exactly three event sections. End-to-end cached latency was 1461 ms, and the persisted daily counter recorded two calls used. This verifies provider access and the integration path, not general language understanding or independently calibrated semantic quality. No raw Slack text/history was transmitted. Source failures and cap exhaustion continue to fall back to local results. Background cache warming does not call Jev.

BP cache identity moved to `buffalo-v4` so old per-record source identities cannot accidentally bypass the stable feed allowlist. The existing reader regression now asserts feed-ID precedence. All 24 Node checks and targeted lint passed for this activation change; the earlier shared/web/provider regressions remain unchanged.


## Recommendation-language fix — November 9

The real request “give me 5 different events i should go see” was rejected by the local grammar gate before Jev. A failing regression reproduced that exact symptom. Ordinary recommendation wording is now accepted and its count remains exact. `distinct` is an Events-owned hard criterion: one representative per event/series is selected across dates, retaining separate known organizers and preserving Pulse priority. The fix also removes generic words such as “at” from topic classification. Unsupported real constraints (distance, unknown conditions) still ask for clarification.

27 Node regressions and seven shared-Jev/policy tests passed for this fix, along with targeted lint. The frozen bundle startup check passed. No paid calls or new Slack messages were made during the repair; the installed managed listener was updated for the next human retry. Prior error messages remain unchanged.

The first repair installation failed after stopping the old process; a repeated installation succeeded and the new listener was verified connected. Installer diagnostics now include a non-secret error code, and backup cleanup precedes stopping the live process so a cleanup failure cannot cause that interruption. No provider calls or messages were made during this installer recovery.


## Reference-based similarity — November 9

The reported request “stuff that is similar to oepn coffee club?” now takes a reference-search path rather than the strict filter grammar. `events/searchReference.mjs` resolves names against the approved public Pulse catalog locally, including one-edit typos and adjacent transpositions. Unknown/ambiguous names ask for a fuller public event name. Counts, dates and other recognized constraints remain validated by the Events contract. Only the canonical public reference (ID/title/organizer/description/tags) is retained with the structured criteria; misspelled reference wording and raw messages are not journaled or sent to Jev.

The runtime acknowledges a deferred reference request before performing source lookup. It journals the canonical criteria only after resolution. Shared event judgment compares candidates with the allowlisted public reference facts, checks the reference's own source permission, and returns only accepted alternatives. The reference itself is excluded, including its BP cross-listing when the co-host wording differs. Similarity requests do not backfill with model-rejected results. Follow-ups such as “only free ones” preserve the public reference for the same person/thread.

Validation: 32 Node checks, nine shared-Jev/policy checks, targeted lint and architecture boundaries passed. A real provider check resolved the exact misspelling to Buffalo Open Coffee Club and returned Code & Coffee, Women in Tech Meetup and WP Buffalo Morning Coffee Meetup at SPoT Coffee Elmwood, with the reference itself excluded. That check used the approved daily cap and did not post or edit Slack messages. The managed private service was rebuilt and reconnected for a human retry; existing error replies remain unchanged.

## Jev reads the request — November 9

Jacob approved sending Jev the text of messages explicitly addressed to the bot in the private test channel. Channel history and unrelated messages stay excluded, and the 20-call daily cap is unchanged. The permission is the strict `allowRequestText: true` field in `judgment.json`; without it nothing below runs.

Flow: Jev interprets the request → code validates the intent → search retrieves real events → Jev judges relevance.

- `queries/eventSearchJudgment.ts` `interpretEventRequest` asks typed questions about the message (is it an event search, topic, purpose, price, format, follow-up, a named event, distinct events, and whether it requires something we cannot filter). Choices below 0.55 confidence count as unstated. Doubt about an unfilterable constraint counts as yes, so the bot says what it cannot apply instead of silently widening the search.
- `events/searchUnderstanding.mjs` turns that reading into criteria. Dates, counts, the 28-day/90-day window and the schema stay in code (`dateWindow`, `requestedCount` and `validateCriteria` in `searchCriteria.mjs`). A named event resolves only against the approved Pulse catalog (`findPublicReference`, typo-tolerant). Follow-ups inherit the previous criteria only when Jev reads one.
- The relevance judgment receives the same message instead of re-interpreting a synthetic string, so a request still costs two bounded calls. The message is held in memory for the reply. It is never written to `requests.json`.
- If the interpretation fails or the cap is reached, the runtime falls back to the local parser (`resolveEventRequest`). `health.json` shows `judgment: "jev-request"` while this mode is on.

## Question testing and the "Not used" rule — November 10

The local parser was tested with 83 written questions plus 50 held-out questions written by a separate agent that never saw the code. Each run feeds the questions through the real runtime with live public data and a fake Slack. It checks every reply against its source rows: dates in the window, price and format filters, work mode, posted-pay floor, exact posted pay, and counts. An independent reviewer graded replies against what each person asked: 37 pass / 13 fail on the first round, 51 / 6 after round four.

Rules that came out of it:
- Words that are not filters are searched without and shown back under the heading (“Not used: …”), so a search is never quietly wider than asked. A message with no recognizable filter at all still asks.
- Constraints that would change the answer if dropped still refuse with what to type instead: exclusions (“not at M&T”), distance, time of day, part-time, seasons, programming languages, two towns, and pay amounts it can't place.
- Pay is shown exactly as posted, cents included. Duplicate job postings (same title, employer, place and pay) are shown once.
- Program and funding questions, including 43North and money amounts “to start”, get the one honest “can't search yet” answer with the /start link.
- Direct answers for help, “are you a bot”, thanks, “show more” (points to the full list) and off-topic messages.

The test harness and question sets live in the session scratchpad, not the repo; the regression cases that matter are in the unit tests.

## The model reads each question — November 10

Jacob approved Claude Haiku 5.5 (`claude-haiku-5-5`, Anthropic TypeScript SDK) to read every search question addressed to the bot, after the word parser failed about half of naturally worded held-out questions.

- `queries/requestReading.ts` holds the reading schema (events, jobs or programs, the filters, what can't be applied, words not used, follow-up or not) and the instructions with a 28-day New York calendar. `services/claude.ts` is the only code holding the key; it uses structured outputs (`messages.parse` with a zod schema), effort `low`, one retry.
- `understanding.mjs` turns a reading into the runtime's request. Code still owns date windows, counts, pay labels, Pulse-first order, exact posted pay and refusals. It blocks only what would make the answer wrong: leaving something out of a job search and two towns or two topics at once (offered as one search each). Everything else is searched and named under the heading (“Not used: …”). Filler words are never listed.
- Feedback, help and direct answers stay local. When the model is off, capped, refuses or fails, the local parser answers the same question.
- Settings: `~/.config/buffalo-projects/slack-events/understanding.json` (`enabled`, `model`, `dailyCalls`, `keyFile`); key in `anthropic-key` (0600). Fresh installs write it disabled. Usage is persisted in `state/model-usage.json`. Only the addressed message and the previous structured filters are sent; never channel history.
- Cost: about $0.0002–$0.0003 per question. The 500-call cap bounds a day at roughly $0.15.
- “43north jobs” uses the new public `employer` filter. Until that change is deployed, the jobs reader sees the live tool lacks it and replies that searching by employer isn't switched on yet, offering the rest of the search.

Validation, November 10: 84 Node tests; both question sets (83 + 54 held-out) run through the live model with source-checked replies; an independent reviewer compared model and parser replies question by question.
