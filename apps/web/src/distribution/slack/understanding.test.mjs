import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { requestFromReading, createUnderstanding } from "./understanding.mjs";
import { RequestRuntime } from "./runtime.mjs";

const now = new Date("2026-11-10T17:00:00Z");
const blankEvents = {
  topic: "all",
  from: null,
  to: null,
  admission: null,
  format: null,
  count: null,
  distinct: false,
  similarTo: null,
};
const blankJobs = {
  workMode: null,
  seniority: null,
  opportunityKind: null,
  sector: null,
  techOnly: false,
  town: null,
  minAnnualPay: null,
  payAsWritten: null,
  roleWords: null,
  employer: null,
  noDegreeRequired: false,
  count: null,
};
const reading = (over) => ({
  kind: "jobs",
  followUp: false,
  events: blankEvents,
  jobs: blankJobs,
  cannotApply: [],
  notUsed: [],
  ...over,
});

test("a group of companies reads as its employer filter", async () => {
  for (const employer of [
    "43North companies",
    "the 43North portfolio",
    "43north startups",
    "43North's portfolio companies",
  ]) {
    const result = await requestFromReading(
      reading({ jobs: { ...blankJobs, employer } }),
      { now },
    );
    assert.equal(result.parsed.criteria.employer, "43North", employer);
  }
});

test("a jobs reading becomes typed criteria, with the employer and pay label", async () => {
  const result = await requestFromReading(
    reading({
      jobs: {
        ...blankJobs,
        employer: "43North",
        workMode: "remote",
        minAnnualPay: 90000,
      },
    }),
    { now },
  );
  assert.equal(result.kind, "jobs");
  assert.deepEqual(result.parsed.criteria, {
    workMode: "remote",
    employer: "43North",
    minAnnualPay: 90000,
    payLabel: "$90k+",
  });
});

test("something that cannot be applied is refused with the nearest search we can run", async () => {
  const result = await requestFromReading(
    reading({
      jobs: {
        ...blankJobs,
        workMode: "remote",
        techOnly: true,
        minAnnualPay: 90000,
      },
      cannotApply: [{ phrase: "not entry level", reason: "exclusion" }],
    }),
    { now },
  );
  assert.equal(result.parsed.criteria, undefined);
  assert.match(
    result.parsed.help,
    /leave things out.*“not entry level”.*remote mid-level tech jobs paying over \$90k.*remote senior tech jobs/,
  );
  const searched = await requestFromReading(
    reading({
      jobs: { ...blankJobs, opportunityKind: "internship" },
      cannotApply: [{ phrase: "spring semester", reason: "season" }],
    }),
    { now },
  );
  assert.deepEqual(searched.parsed.criteria, { opportunityKind: "internship" });
  assert.deepEqual(searched.parsed.ignored, ["spring semester (season)"]);
});

test("event dates come from the reading and are still checked by code", async () => {
  const ok = await requestFromReading(
    reading({
      kind: "events",
      events: {
        ...blankEvents,
        topic: "tech",
        from: "2026-11-14",
        to: "2026-11-15",
        admission: "free",
      },
    }),
    { now },
  );
  assert.deepEqual(
    [
      ok.parsed.criteria.topic,
      ok.parsed.criteria.from,
      ok.parsed.criteria.to,
      ok.parsed.criteria.admission,
    ],
    ["tech", "2026-11-14", "2026-11-15", "free"],
  );
  const tooLong = await requestFromReading(
    reading({
      kind: "events",
      events: { ...blankEvents, from: "2026-11-10", to: "2027-01-31" },
    }),
    { now },
  );
  assert.match(tooLong.parsed.help, /28 days/);
});

test("a follow-up keeps the previous filters of the same kind only", async () => {
  const previous = {
    kind: "jobs",
    criteria: { workMode: "remote", minAnnualPay: 80000, payLabel: "$80k+" },
  };
  const result = await requestFromReading(
    reading({ followUp: true, jobs: { ...blankJobs, seniority: "senior" } }),
    { now, previous },
  );
  assert.deepEqual(result.parsed.criteria, {
    workMode: "remote",
    minAnnualPay: 80000,
    payLabel: "$80k+",
    seniority: "senior",
  });
  const fresh = await requestFromReading(
    reading({ followUp: false, jobs: { ...blankJobs, seniority: "senior" } }),
    { now, previous },
  );
  assert.deepEqual(fresh.parsed.criteria, { seniority: "senior" });
});

test("programs, bot and off-topic readings get direct answers, never a search", async () => {
  assert.match(
    (await requestFromReading(reading({ kind: "programs" }), { now })).parsed
      .help,
    /can't search programs/,
  );
  assert.match(
    (await requestFromReading(reading({ kind: "about_bot" }), { now })).parsed
      .help,
    /I'm a bot/,
  );
});

test("the runtime uses the reader, and falls back to local parsing when it fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "bp-reader-"));
  const seen = [];
  const slack = {
    post: async () => ({ ts: "9.9" }),
    update: async (_ts, draft) => seen.push(draft.text),
  };
  const runtime = new RequestRuntime(dir, slack, {
    now: () => +now,
    jobs: async (criteria) => ({
      text: "jobs " + JSON.stringify(criteria),
      blocks: [],
    }),
    events: async (criteria) => ({
      text: "events " + criteria.topic,
      blocks: [],
    }),
    understand: async (text) => {
      if (/broken/.test(text)) throw new Error("outage");
      return { kind: "jobs", parsed: { criteria: { employer: "43North" } } };
    },
  });
  await runtime.init();
  const ask = async (id, text) => {
    await runtime.accept({
      event_id: id,
      event: {
        type: "app_mention",
        ts: "5.5",
        channel: "C0CG7D4HQEM",
        user: "U08C009FWK1",
        text,
      },
    });
    await runtime.queue;
  };
  await ask("R1", "<@U1> anything at 43north?");
  assert.match(seen.at(-1), /jobs \{"employer":"43North"\}/);
  await ask("R2", "<@U1> broken tech events this week");
  assert.match(seen.at(-1), /^events tech/);
});

test("the reader stays off by default and stops at its daily cap", async () => {
  const dir = await mkdtemp(join(tmpdir(), "bp-reader-cap-"));
  const config = join(dir, "understanding.json");
  await writeFile(
    config,
    JSON.stringify({
      enabled: false,
      model: "claude-haiku-5-5",
      dailyCalls: 0,
      keyFile: join(dir, "k"),
    }),
  );
  assert.equal(await createUnderstanding(config, dir), undefined);
  await writeFile(
    config,
    JSON.stringify({
      enabled: true,
      model: "claude-haiku-5-5",
      dailyCalls: 1,
      keyFile: join(dir, "k"),
    }),
  );
  let calls = 0;
  const reader = await createUnderstanding(config, dir, {
    read: async () => (
      calls++,
      reading({ jobs: { ...blankJobs, roleWords: "nurse" } })
    ),
  });
  assert.equal(
    (await reader.understand("nurse jobs", now)).parsed.criteria.role,
    "nurse",
  );
  await assert.rejects(reader.understand("nurse jobs", now), /cap/);
  assert.equal(calls, 1);
  assert.equal(
    JSON.parse(await readFile(join(dir, "model-usage.json"), "utf8")).calls,
    1,
  );
});

test("a short reply in the thread keeps earlier filters even when the reading misses the follow-up", async () => {
  const previous = {
    kind: "jobs",
    criteria: { location: "Buffalo", minAnnualPay: 70000, payLabel: "$70k+" },
  };
  const result = await requestFromReading(
    reading({ followUp: false, jobs: { ...blankJobs, workMode: "remote" } }),
    { now, previous, continues: true },
  );
  assert.deepEqual(result.parsed.criteria, {
    location: "Buffalo",
    minAnnualPay: 70000,
    payLabel: "$70k+",
    workMode: "remote",
  });
});

test("when the part that can't be applied is the whole question, it says so instead of listing everything", async () => {
  const result = await requestFromReading(
    reading({
      kind: "events",
      cannotApply: [{ phrase: "after 6pm", reason: "time_of_day" }],
    }),
    { now },
  );
  assert.equal(result.parsed.criteria, undefined);
  assert.match(result.parsed.help, /time of day.*“after 6pm”.*whole question/);
  const partial = await requestFromReading(
    reading({
      kind: "events",
      events: { ...blankEvents, topic: "tech" },
      cannotApply: [{ phrase: "after 6pm", reason: "time_of_day" }],
    }),
    { now },
  );
  assert.deepEqual(partial.parsed.ignored, ["after 6pm (time of day)"]);
});

test("“remote or onsite” searches without a work mode instead of refusing as two towns", async () => {
  const result = await requestFromReading(
    reading({
      jobs: { ...blankJobs, roleWords: "nurse", workMode: "remote" },
      cannotApply: [
        { phrase: "remote or onsite", reason: "two_towns_or_two_choices" },
      ],
    }),
    { now },
  );
  assert.deepEqual(result.parsed.criteria, { role: "nurse" });
  assert.deepEqual(result.parsed.ignored, ["remote or onsite (either)"]);
});
