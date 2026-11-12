# Buffalo (Slack bot)

`@Buffalo` answers Buffalo events and jobs questions in the WNY Startup Community Slack. Today it answers only in the private test channel `bp-test-digest` (`C0CG7D4HQEM`) for the two pilot people; widening it is a settings change (below). Scheduled posts (This Week, feeds, the monthly poll) live in [`feeds/`](feeds/README.md) and are always drafts a person approves.

## How a question is answered

```
Slack event ─► bot.mjs (admission) ─► runtime.mjs ─► interpreter.mjs ─► answers.mjs ─► presentation.mjs
                                        │ journal.mjs     │ understanding.mjs (Claude reads)
                                        │                 └ local parsers (fallback)
```

1. **Admission** (`bot.mjs`, `access.mjs`): workspace, app, person, channel and event type are checked against `access.json` before anything runs.
2. **Journal** (`journal.mjs`): the event is claimed in `requests.json` before Slack is acknowledged, so a redelivered event is never answered twice. Rows hold structured filters only, never message text.
3. **Meaning** (`interpreter.mjs`): feedback, help and direct answers are decided locally. Every other message is read by Claude Haiku 5.5 (`understanding.mjs`, through `queries/requestReading.ts` and `services/claude.ts`) into typed filters; when the reader is off, capped, refusing or failing, the local parsers (`events/searchCriteria.mjs`, `jobs/searchRequests.mjs`, `route.mjs`) read the same message.
4. **Rules kept in code**, whatever reads the message: dates and windows (at most 28 days), counts (1–10), pay labels, exact posted pay, Pulse-first order, and refusals. A search is refused only when running it without the missing part would be wrong: leaving something out of a job search (“not entry level”), two towns or two topics at once, or when the unusable part is the whole question (“events after 6pm”). Each refusal offers searches it can run. Otherwise the search runs and names what it couldn't use (“Not used: …”).
5. **Search and reply** (`answers.mjs`, `presentation.mjs`): Events, Jobs and opportunity search own the facts. The runtime posts “Looking that up…” and replaces it within 30 seconds; an uncertain write is never reposted. A short reply in the same thread (“only free ones”, “senior”) refines the person's last search for 30 minutes.

Programs and funding are not searchable yet: the bot says so and links to buffaloprojects.com/start. Searching jobs by employer or job board (“43north jobs”) needs the `employer` filter on the public `search_jobs` tool; until that is deployed the bot says the filter isn't switched on and offers the rest of the search.

## Running it

The bot runs on Jacob's Mac as the launch agent `com.buffaloprojects.slack-events` (Socket Mode, starts at login, restarts after a crash). The Mac must be awake and online.

```sh
node apps/web/src/distribution/slack/service.mjs status     # connected, running, reader, access switches
node apps/web/src/distribution/slack/service.mjs restart
node apps/web/src/distribution/slack/service.mjs feedback   # ratings and notes, newest first
node apps/web/src/distribution/slack/service.mjs channels   # public channel inventory (needs channels:read)
BP_SLACK_BOT_TOKEN_FILE="$HOME/.config/buffalo-projects/slack-events/bot-token" \
BP_SLACK_APP_TOKEN_FILE="$HOME/.config/buffalo-projects/slack-events/app-token" \
  node apps/web/src/distribution/slack/service.mjs install   # freeze this checkout's code and reload
```

`install` bundles the current code into `~/Library/Application Support/Buffalo Projects/SlackEvents/app` (the previous build is kept as `app-previous`) and retries launchd until the service is back, usually within two seconds. Checkout edits do not change the running bot until the next install. Never delete `state/requests.json` to fix a problem: that can cause duplicate replies.

## Settings (`~/.config/buffalo-projects/slack-events/`, all 0600)

| File                                   | What it controls                                                                                                                                                                                                         | Fresh install           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| `bot-token`, `app-token`               | Slack credentials                                                                                                                                                                                                        | copied by `install`     |
| `access.json`                          | `channels`, `directMessages`, `slashCommand`, `slashVisibility`, `allMembers`, `welcome`, `home`, `unfurl`, `feedback`. Re-read every minute; an invalid file means pilot only.                                          | pilot only, feedback on |
| `understanding.json` + `anthropic-key` | The Claude reader: `enabled`, `model`, `dailyCalls` (persisted in `state/model-usage.json`). Only the addressed message and the previous structured filters are sent, never channel history. About $0.0003 per question. | off                     |
| `judgment.json` + `typesafe-key`       | Jev ordering of event results by relevance (`dailyCalls`, `allowedSourceIds`, `allowRequestText`). It never reads what a message means.                                                                                  | off                     |

Live since November 10: reader on (Haiku 5.5, 500 calls a day), Jev ordering on (20 calls a day, seven allowlisted sources), feedback buttons off until interactivity is enabled.

DMs, `/buffalo`, buttons, the Home tab, welcome DMs and link previews need the scopes and events in `manifest.json` applied to the Slack app (api.slack.com → the app → App Manifest), then a reinstall to the workspace, then the matching switch in `access.json`. The app still holds unused user-token scopes from an earlier experiment; remove them in OAuth & Permissions.

## Feedback

Every search answer can end with _Helpful_ / _Not helpful_ buttons (`feedback.mjs`); _Not helpful_ opens a one-field note. `/buffalo feedback …` or a DM starting with `feedback:` saves a note without searching. One vote per person per answer; a later click replaces it. Feedback stores the structured search, never the message text.

Interactive payloads are routed by prefix in `actions.mjs`: a handler module exports `{ prefix, handle(action, context) }` (`feedback:` and the poll's `pulse:`). Prefixes end in `:` and may not overlap.

## Checking changes

```sh
node --test apps/web/src/events/search*.test.mjs apps/web/src/jobs/*.test.mjs apps/web/src/opportunityActions/*.test.mjs \
  apps/web/src/distribution/slack/*.test.mjs apps/web/src/distribution/slack/feeds/*.test.mjs
pnpm --filter @buffalo/web exec vitest run src/distribution/slack/judgment.test.ts src/queries/searchJudgment.test.ts
node apps/web/src/distribution/slack/eval/run.mjs questions.json [--model]   # 83 questions
node apps/web/src/distribution/slack/eval/run.mjs heldout.json [--model]     # 54 held-out questions
```

The eval asks every question through the real runtime with live public data and a fake Slack, checks each reply against its source rows (window, price, format, work mode, pay floor, exact posted pay, count) and writes `eval/results/` (git-ignored). Source checks catch wrong facts; whether a reply answered what was asked needs a reader. On November 10 an independent reviewer graded the model reader ahead of the local parsers (104 / 30 / 3 pass / minor / fail against 94 / 40 / 3); compare against those numbers before changing how requests are read. Never show the held-out questions to whoever tunes the reader.

## Sources

WNY Pulse is read from its public calendar (`events/wnyPulse/read.mjs`) through the anonymous configuration in its public JavaScript; this is not a partner API and fails closed when it changes. Buffalo Projects events, jobs and opportunities come from the public read-only MCP server (`lib/publicMcp.mjs`). Reads are cached on disk for five minutes; a source that fails uses a cache no older than 24 hours with its age stated, and a failed fetch never means an event was cancelled.
