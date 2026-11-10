import process from "node:process";
import console from "node:console";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFile, writeFile, open, access } from "node:fs/promises";
import { readApproved, occurrences } from "../../events/wnyPulse/read.mjs";
import { searchEvents } from "../../events/searchRequests.mjs";
import { localDay, addDays } from "../../events/searchCriteria.mjs";
import { makeDraft, deliver } from "./digest.mjs";
import { pulse, pulseResults, rescue } from "./feeds/drafts.mjs";
import {
  thisWeek,
  eventsToday,
  jobsToday,
  gatherEvents,
} from "./feeds/content.mjs";
import { readNewJobs, readState, advanceState } from "./feeds/jobs.mjs";

const DAY = 86400000;
const jobsStateFile = join(
  process.env.BP_SLACK_STATE_DIR ||
    join(
      homedir(),
      "Library/Application Support/Buffalo Projects/SlackEvents/state",
    ),
  "jobs-feed.json",
);
const json = async (file, fallback) =>
  file ? JSON.parse(await readFile(file, "utf8")) : fallback;
const period = () => new Date().toISOString().slice(0, 7);

/** Each builder returns a draft, or null when there is nothing real to post. */
const builders = {
  async preview() {
    const from = new Date();
    const to = new Date(+from + 7 * DAY);
    const events = occurrences(await readApproved(), from, to);
    return makeDraft(events, new Date().toISOString(), from, to);
  },
  pulse: async () => pulse(period()),
  "pulse-results": async (input) => pulseResults(await json(input, {}), period()),
  "ship-friday-rescue": async (input) => rescue(await json(input, [])),
  async "this-week"(input) {
    const now = new Date();
    const from = localDay(now);
    const [found, recent] = await Promise.all([
      gatherEvents(searchEvents, from, addDays(from, 6), now),
      readNewJobs(new Date(+now - 7 * DAY).toISOString(), 6),
    ]);
    return thisWeek(
      {
        ...found,
        jobs: recent.jobs,
        jobTotal: recent.total,
        waiting: await json(input, []),
      },
      now,
    );
  },
  async "events-today"() {
    const now = new Date();
    const from = localDay(now);
    return eventsToday(
      await gatherEvents(searchEvents, from, addDays(from, 1), now),
      now,
    );
  },
  async "jobs-today"() {
    const state = await readState(jobsStateFile);
    const since = state.since || new Date(Date.now() - DAY).toISOString();
    return jobsToday(await readNewJobs(since), state);
  },
};

const USAGE = `Usage: node cli.mjs COMMAND /absolute/draft.json [INPUT.json]
  Drafts:  ${Object.keys(builders).join(" | ")}
  send /absolute/draft.json APPROVED_SHA256
  jobs-confirm /absolute/draft.json   (after a confirmed jobs-today send)`;

const [command, file, extra] = process.argv.slice(2);
try {
  if (builders[command] && file) {
    const draft = await builders[command](extra);
    await writeFile(file, JSON.stringify(draft, null, 2) + "\n", {
      mode: 0o600,
    });
    if (draft) {
      console.log(draft.text);
      console.log(
        `\nDraft saved: ${file}\nIntended for: ${draft.destination ?? "private test channel"}\nApproval fingerprint: ${draft.sha256}`,
      );
    } else console.log("Skipped: nothing to post.");
  } else if (command === "send" && file && extra) {
    // Never retry an uncertain send automatically. Exclusive marker survives crashes.
    const draft = JSON.parse(await readFile(file, "utf8"));
    if (!draft) throw new Error("Skipped draft: nothing to send");
    const tokenFile = process.env.BP_SLACK_BOT_TOKEN_FILE;
    if (!tokenFile) throw new Error("Missing BP_SLACK_BOT_TOKEN_FILE");
    const token = (await readFile(tokenFile, "utf8")).trim();
    const marker = await open(`${file}.send-attempt`, "wx", 0o600);
    await marker.close();
    const result = await deliver(draft, extra, token);
    await writeFile(
      `${file}.receipt.json`,
      JSON.stringify({
        channel: result.channel,
        ts: result.ts,
        sha256: draft.sha256,
      }),
      { mode: 0o600 },
    );
    console.log("Draft sent to private test channel; receipt saved.");
  } else if (command === "jobs-confirm" && file) {
    // The receipt exists only after Slack accepted the post.
    await access(`${file}.receipt.json`);
    await advanceState(jobsStateFile, JSON.parse(await readFile(file, "utf8")));
    console.log("Jobs feed position advanced.");
  } else throw new Error(USAGE);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
