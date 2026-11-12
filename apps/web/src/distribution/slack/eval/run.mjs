// Asks the bot every question in a set, through the real runtime with live
// public data and a fake Slack, then checks each reply against the source rows
// it was built from. Nothing is posted.
//
//   node apps/web/src/distribution/slack/eval/run.mjs [questions.json|heldout.json] [--model]
//
// --model reads requests with the configured Claude reader (real calls, about
// $0.0003 each, counted against the bot's daily cap file in a temporary
// directory, not the live service's). Results go to eval/results/<set>[-model].json.
import process from "node:process";
import console from "node:console";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { RequestRuntime } from "../runtime.mjs";
import { PILOT_CHANNEL } from "../access.mjs";
import { searchEvents } from "../../../events/searchRequests.mjs";
import { readApproved } from "../../../events/wnyPulse/read.mjs";
import { searchJobs, widerJobSearch } from "../../../jobs/searchRequests.mjs";
import { presentEvents, presentJobs } from "../presentation.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const setFile =
  process.argv.slice(2).find((arg) => arg.endsWith(".json")) ||
  "questions.json";
const useModel = process.argv.includes("--model");
const ANNUAL = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };

async function modelReader() {
  const { createUnderstanding } = await import("../understanding.mjs");
  const directory = await mkdtemp(join(tmpdir(), "bp-eval-model-"));
  const live = JSON.parse(
    await readFile(
      join(
        homedir(),
        ".config/buffalo-projects/slack-events/understanding.json",
      ),
      "utf8",
    ),
  );
  await writeFile(
    join(directory, "settings.json"),
    JSON.stringify({ ...live, enabled: true, dailyCalls: 1000 }),
  );
  let rows;
  const reader = await createUnderstanding(
    join(directory, "settings.json"),
    directory,
    {
      pulseRows: async () => (rows ??= (await readApproved()).rows),
    },
  );
  return reader.understand;
}

/** Visible text of a draft, with Slack links reduced to their labels. */
const visible = (draft) =>
  (draft.blocks?.length ? draft.blocks : [{ text: { text: draft.text } }])
    .flatMap((block) => [
      block.text?.text,
      ...(block.elements || []).map(
        (element) => element.text?.text ?? element.text,
      ),
    ])
    .filter(Boolean)
    .join("\n")
    .replace(/<([^|>]+)\|([^>]+)>/g, "[$2]");

/** Source checks: windows, filters, posted pay shown exactly, counts. */
function check(raw, text) {
  const fails = [];
  if (/\d{4}-\d{2}-\d{2}/.test(text)) fails.push("raw ISO date visible");
  if (/\bundefined\b|\bNaN\b|\[object|\bnull\b/.test(text))
    fails.push("broken value in text");
  if (/could not finish/i.test(text)) fails.push("search failed");
  if (!raw?.criteria) return fails;
  const { criteria } = raw;
  const limit = criteria.limit || 6;
  const shown = raw.matches.slice(0, limit);
  const count = (text.match(/^\*\[/gm) || []).length;
  if (count !== shown.length) fails.push(`showed ${count} of ${shown.length}`);
  for (const row of shown) {
    if (raw.kind === "events") {
      if (row.date < criteria.from || row.date > criteria.to)
        fails.push(`event outside window: ${row.title}`);
      if (criteria.admission && row.admission !== criteria.admission)
        fails.push(`price filter broken: ${row.title}`);
      if (criteria.format && row.format !== criteria.format)
        fails.push(`format filter broken: ${row.title}`);
    } else {
      if (criteria.workMode && row.workMode !== criteria.workMode)
        fails.push(`work mode broken: ${row.title}`);
      if (criteria.minAnnualPay) {
        const low =
          (row.pay?.min ?? row.pay?.max) * (ANNUAL[row.pay?.period] || NaN);
        if (!(low >= criteria.minAnnualPay))
          fails.push(`pay floor broken: ${row.title}`);
      }
      for (const value of [row.pay?.min, row.pay?.max].filter(
        (amount) => amount != null,
      )) {
        const exact = Number(value).toLocaleString("en-US", {
          minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
          maximumFractionDigits: 2,
        });
        if (!text.includes(exact))
          fails.push(`pay not shown exactly: ${value}`);
      }
    }
  }
  return fails;
}

const questions = JSON.parse(await readFile(join(here, setFile), "utf8"));
const understand = useModel ? await modelReader() : null;
const results = [];
let index = 0;
for (const question of questions) {
  const thread = `${1794300000 + ++index}.000100`;
  let raw = null;
  let final = null;
  const slack = {
    post: async (draft) => ((final = draft), { ts: thread + "9" }),
    update: async (_ts, draft) => void (final = draft),
    respond: async (_url, draft) => void (final = draft),
  };
  const runtime = new RequestRuntime(
    await mkdtemp(join(tmpdir(), "bp-eval-")),
    slack,
    {
      now: () => Date.now(),
      understand,
      events: async (...args) =>
        presentEvents(
          (raw = { kind: "events", ...(await searchEvents(...args)) }),
        ),
      jobs: async (criteria) => {
        raw = { kind: "jobs", ...(await searchJobs(criteria)) };
        if (!raw.matches.length && !raw.unavailable)
          raw.wider = await widerJobSearch(criteria).catch(() => null);
        return presentJobs(raw);
      },
    },
  );
  await runtime.init();
  const ask = async (text, id) => {
    raw = null;
    final = null;
    await runtime.accept({
      event_id: id,
      event: {
        type: "app_mention",
        ts: thread,
        thread_ts: thread,
        channel: PILOT_CHANNEL,
        user: "U08C009FWK1",
        text: "<@UBOT> " + text,
      },
    });
    await runtime.queue;
  };
  let error = null;
  const started = Date.now();
  try {
    if (question.previous) await ask(question.previous, `E${index}a`);
    await ask(question.q, `E${index}b`);
  } catch (caught) {
    error = String(caught?.message || caught);
  }
  const text = final ? visible(final) : "";
  const fails = [
    ...(error ? [`crashed: ${error}`] : []),
    ...(final ? [] : ["no reply"]),
    ...check(raw, text),
  ];
  results.push({
    q: question.q,
    previous: question.previous,
    expect: question.expect,
    kind: raw?.kind || "answer",
    criteria: raw?.criteria,
    shown: raw?.matches
      ?.slice(0, raw.criteria?.limit || 6)
      .map((row) => row.title),
    reply: text.slice(0, 1500),
    ms: Date.now() - started,
    fails,
  });
  process.stdout.write(fails.length ? "x" : ".");
}
const output = join(
  here,
  "results",
  `${basename(setFile, ".json")}${useModel ? "-model" : ""}.json`,
);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(results, null, 1));
const failing = results.filter((result) => result.fails.length);
console.log(
  `\n${results.length} questions, ${failing.length} with source-check failures → ${output}`,
);
for (const result of failing)
  console.log(`- “${result.q}”: ${result.fails.join("; ")}`);
