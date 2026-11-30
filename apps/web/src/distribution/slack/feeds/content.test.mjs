import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  thisWeek,
  eventsToday,
  jobsToday,
  gatherEvents,
  dayLabel,
} from "./content.mjs";
import { readNewJobs, readState, advanceState, postedPay } from "./jobs.mjs";

const now = new Date("2026-10-30T13:00:00Z");
const event = (over) => ({
  title: "Demo Night",
  date: "2026-10-30",
  url: "https://example.org/demo",
  organizer: "Host",
  location: "Seneca One",
  origin: "Buffalo Projects",
  ...over,
});
const job = (over) => ({
  id: "a:1",
  title: "Engineer",
  employer: "Acme",
  location: "Buffalo, NY",
  workMode: null,
  pay: null,
  url: "https://example.org/job",
  ...over,
});

test("this week groups by New York day across the DST change, Pulse first", () => {
  const draft = thisWeek(
    {
      events: [
        event({
          title: "After change",
          date: "2026-11-01",
          origin: "WNY Pulse",
          start: "2026-11-01T23:00:00Z",
        }),
        event({
          title: "Before change",
          date: "2026-10-31",
          origin: "WNY Pulse",
          start: "2026-10-31T22:00:00Z",
        }),
        event({
          title: "Local",
          date: "2026-11-01",
          url: "https://example.org/b",
        }),
      ],
      jobs: [],
      jobTotal: 0,
    },
    now,
  );
  assert.match(draft.text, /Saturday, Oct 31\*\n.*Before change.*6:00 PM/);
  assert.match(
    draft.text,
    /Sunday, Nov 1\*\n.*After change.*6:00 PM.*\n.*Local/,
  );
  assert.equal(dayLabel("2026-11-01"), "Sunday, Nov 1");
  assert.equal(draft.channel, "C0CG7D4HQEM");
  assert.equal(draft.destination, "#general");
});

test("pay appears only when posted, empty sections are left out, links are tagged", () => {
  const draft = thisWeek(
    {
      events: [],
      jobs: [
        job({ pay: "$30 per hour" }),
        job({ id: "a:2", title: "Designer" }),
      ],
      jobTotal: 9,
    },
    now,
  );
  assert.match(draft.text, /Engineer> — Acme · Buffalo, NY · \$30 per hour/);
  assert.match(draft.text, /Designer> — Acme · Buffalo, NY\n/);
  assert.match(
    draft.text,
    /utm_source=wny-slack&utm_medium=digest&utm_campaign=this-week\|And 7 more/,
  );
  assert.doesNotMatch(draft.text, /WNY Pulse|Still needs eyes|shipped/);
  assert.equal(thisWeek({ events: [], jobs: [], jobTotal: 0 }, now), null);
});

test("this week caps events and counts the rest; rescue uses counts only", () => {
  const events = Array.from({ length: 15 }, (_, index) =>
    event({ title: "E" + index, url: "https://example.org/" + index }),
  );
  const draft = thisWeek(
    {
      events,
      jobs: [],
      jobTotal: 0,
      waiting: [
        {
          ts: "1.2",
          user: "U1",
          replyCount: 0,
          postedAt: "2026-10-28T00:00:00Z",
        },
      ],
    },
    now,
  );
  assert.equal(draft.text.match(/^• /gm).length, 12);
  assert.match(draft.text, /And 3 more events/);
  assert.match(draft.text, /1 Ship Friday post has no reply yet/);
  assert.doesNotMatch(draft.text, /U1/);
});

test("events feed covers today and tomorrow only and skips an empty day", () => {
  const draft = eventsToday(
    {
      events: [
        event({}),
        event({
          title: "Next",
          date: "2026-10-31",
          url: "https://example.org/n",
        }),
        event({
          title: "Later",
          date: "2026-11-02",
          url: "https://example.org/l",
        }),
      ],
    },
    now,
  );
  assert.match(
    draft.text,
    /\*Today\*\n.*Demo Night[\s\S]*\*Tomorrow\*\n.*Next/,
  );
  assert.doesNotMatch(draft.text, /Later/);
  assert.equal(
    eventsToday({ events: [event({ date: "2026-11-02" })] }, now),
    null,
  );
});

test("gathered events keep all of Pulse and only topical Buffalo Projects events", async () => {
  const pulse = event({
    title: "Pulse social",
    origin: "WNY Pulse",
    url: "https://example.org/p",
  });
  const tech = event({ title: "Code night", url: "https://example.org/c" });
  const other = event({ title: "Story time", url: "https://example.org/s" });
  const search = async ({ topic }) => ({
    matches:
      topic === "all" ? [pulse, tech, other] : topic === "tech" ? [tech] : [],
    notes: [],
  });
  const { events } = await gatherEvents(
    search,
    "2026-10-30",
    "2026-11-05",
    now,
  );
  assert.deepEqual(
    events.map((item) => item.title),
    ["Pulse social", "Code night"],
  );
});

test("the original source replaces its Pulse copy, and Rochester stays out", async () => {
  const copy = event({
    title: "43North × TechBuffalo Career Summit",
    date: "2026-12-02",
    origin: "WNY Pulse",
    url: "https://example.org/pulse-copy",
  });
  const source = event({
    title: "43North × TechBuffalo Career Summit ",
    date: "2026-12-02",
    dateLabel: "2026-12-02 2:00 PM to 6:00 PM",
    url: "https://luma.com/career-summit",
  });
  const rochester = event({
    title: "Flower City AI",
    origin: "WNY Pulse",
    location: "The Little Theatre",
    description: "Rochester's growth in AI",
    url: "https://example.org/r",
  });
  const search = async ({ topic }) => ({
    matches: topic === "all" ? [copy, rochester, source] : [],
    notes: [],
  });
  const { events } = await gatherEvents(
    search,
    "2026-12-01",
    "2026-12-07",
    now,
  );
  assert.deepEqual(
    events.map((item) => item.url),
    ["https://luma.com/career-summit"],
  );
});

test("every event shows its start time, Pulse overnight entry errors show none", () => {
  const draft = thisWeek(
    {
      events: [
        event({ title: "Night", dateLabel: "Tue, Oct 30, 6–9 PM" }),
        event({ title: "Talk", dateLabel: "2026-10-30 9:30 AM to 10:30 AM" }),
        event({
          title: "Flipped",
          origin: "WNY Pulse",
          start: "2026-10-30T08:30:00+00:00",
        }),
        event({
          title: "Lunch",
          origin: "WNY Pulse",
          start: "2026-10-30T16:00:00Z",
        }),
      ],
      jobs: [],
      jobTotal: 0,
    },
    now,
  );
  assert.match(
    draft.text,
    /Talk.*9:30 AM.*\n.*Lunch.*12:00 PM.*\n.*Night.*6:00 PM.*\n.*Flipped> — Seneca One/,
  );
});

test("jobs feed never repeats a role and only advances after a confirmed send", async () => {
  const file = join(
    await mkdtemp(join(tmpdir(), "bp-jobs-")),
    "jobs-feed.json",
  );
  const found = {
    jobs: [job({}), job({ id: "a:2", title: "Designer" })],
    total: 2,
    checkedAt: "2026-10-30T12:00:00Z",
  };
  const first = jobsToday(found, await readState(file));
  assert.equal(first.jobCount, 2);
  await assert.rejects(readFile(file), { code: "ENOENT" });
  assert.equal(jobsToday(found, await readState(file)).jobCount, 2);
  await advanceState(file, first);
  assert.equal(jobsToday(found, await readState(file)), null);
  const next = jobsToday(
    {
      ...found,
      jobs: [...found.jobs, job({ id: "a:3", title: "Welder" })],
      total: 3,
    },
    await readState(file),
  );
  assert.match(next.text, /Welder/);
  assert.doesNotMatch(next.text, /Designer|And \d+ more/);
  assert.equal((await readState(file)).since, "2026-10-30T12:00:00Z");
});

test("jobs reader keeps posted pay only and fails closed on a changed response", async () => {
  const reply = (content) => async () => ({
    ok: true,
    text: async () =>
      JSON.stringify({ result: { structuredContent: content } }),
  });
  const row = {
    id: "x:1",
    title: "Nurse",
    employer: "Kaleida",
    applicationUrl: "https://example.org/x",
    workMode: "unknown",
    location: { display: "Buffalo, NY" },
  };
  const result = await readNewJobs(
    "2026-10-23T00:00:00Z",
    5,
    reply({
      jobs: [
        {
          ...row,
          compensation: { display: "$40 per hour", provenance: "disclosed" },
        },
        {
          ...row,
          id: "x:2",
          compensation: { display: "$50k", provenance: "estimated" },
        },
        { ...row, id: "x:3", applicationUrl: "http://insecure.example" },
      ],
      pagination: { totalMatching: 3 },
      coverage: { checkedAt: "2026-10-30T12:00:00Z" },
    }),
  );
  assert.deepEqual(
    result.jobs.map((item) => item.pay),
    ["$40 per hour", null],
  );
  assert.equal(result.jobs[0].workMode, null);
  assert.equal(
    postedPay({
      provenance: "disclosed",
      display: null,
      currency: "USD",
      min: 25.5,
      max: 31,
      period: "hour",
    }),
    "$25.50–$31 an hour",
  );
  assert.equal(
    postedPay({
      provenance: "disclosed",
      display: null,
      currency: "USD",
      min: 75000,
      max: 75000,
      period: "year",
    }),
    "$75,000 a year",
  );
  assert.equal(
    postedPay({
      provenance: "unknown",
      min: 1,
      max: 2,
      currency: "USD",
      period: "hour",
    }),
    null,
  );
  await assert.rejects(
    readNewJobs("2026-10-23T00:00:00Z", 5, reply({ jobs: [] })),
    /response changed/,
  );
});
