# Scheduled content

No scheduler, Slack history reader or model calls. All drafts retain the private pilot target and use the existing exact-content approval sender. No service installation was performed.

Preview commands (output path required):
- `node apps/web/src/distribution/slack/cli.mjs pulse /private/tmp/pulse.json`
- `node apps/web/src/distribution/slack/cli.mjs pulse-results /private/tmp/results.json /absolute/tally.json`
- `node apps/web/src/distribution/slack/cli.mjs ship-friday-rescue /private/tmp/rescue.json /absolute/counts.json`

Results without an input tally are empty, not live participation. Rescue without eligible count records writes null (skip). Do not send null drafts.

`pulse.mjs` is registered in `../actions.mjs` under the `pulse:` prefix. A click counts only for the current New York month, is answered privately through Slack's response URL, and is written to `pulse.json` in the state directory (`BP_SLACK_STATE_DIR`). User IDs stay local to enforce one answer per question; never publish the raw tally file. Retention needs the owner's agreement before a poll is posted.

Recommended schedule intent in America/New_York: Monday 8:30am This Week; daily 8am events and jobs; first Tuesday monthly 9am Pulse, aggregate after seven days; Friday sharing with Saturday human follow-through. None installed. Human approval remains required for every outbound draft.

## This Week, events feed, jobs feed (added November 10)

- `cli.mjs this-week /private/tmp/this-week.json [COUNTS.json]`: events for the next seven New York days grouped by day, up to six new openings from the last seven days, and an optional "still needs eyes" line from Ship Friday reply counts. Intended for #general on Mondays.
- `cli.mjs events-today /private/tmp/events-today.json`: today and tomorrow only. Writes `null` and prints "Skipped" when there is nothing.
- `cli.mjs jobs-today /private/tmp/jobs-today.json`: up to twelve openings first published since the last confirmed post, as one message. Skips when nothing is new.
- `cli.mjs jobs-confirm /private/tmp/jobs-today.json`: run only after `send` wrote its receipt. This is the only step that advances `jobs-feed.json` in the state directory (`BP_SLACK_STATE_DIR`), so a preview or a failed send can never hide a role.

`content.mjs` composes the drafts; `jobs.mjs` reads the public read-only `search_jobs` tool (new openings, builder-relevant first) and owns the posted-roles memory. Events come from the Events search (`searchEvents`): everything on WNY Pulse plus Buffalo Projects events that match the tech, startup or networking topics, with its de-duplication and Pulse-first order. Sections with nothing real are left out. Pay is shown only when the posting disclosed it. Links to buffaloprojects.com carry `utm_source=wny-slack&utm_medium=digest&utm_campaign=<post>`; event and job links go straight to the source or employer, because the public jobs tool does not return a Buffalo Projects page address.

Known limits: Buffalo Projects events carry a date but no start time, so a same-day event that already ended can still appear; post in the morning. There is no "what builders shipped" section because no verified public source exists. The jobs feed is one message, not a thread, so the approval fingerprint covers every role shown. The older `preview` command still builds the original Pulse-only weekly digest. Rescue uses reply counts only and has no listener; a person still has to write the replies.
