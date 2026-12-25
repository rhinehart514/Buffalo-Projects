import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { checkCrons, judgeCrons, previousRun, readScheduledJobs, SCHEDULE_SCRIPT } from "./check-crons.mjs";

const NOW = new Date("2026-12-09T17:20:00Z");
const NIGHTLY = { name: "record-read", schedule: "30 9 * * *", path: "/api/cron/record-read" };
const HOURLY = { name: "record-notices", schedule: "7 * * * *", path: "/api/cron/record-notices" };

const job = (name, fields = {}) => ({
  name: `projects/p/locations/us-central1/jobs/${name}`,
  state: "ENABLED",
  status: {},
  ...fields,
});

test("the job list is read from schedule-crons.sh, every row with a route", () => {
  const jobs = readScheduledJobs(readFileSync(SCHEDULE_SCRIPT, "utf8"));
  assert.ok(jobs.length >= 3);
  for (const entry of jobs) {
    assert.match(entry.path, /^\/api\/cron\/[a-z-]+$/);
    assert.equal(entry.schedule.split(" ").length, 5);
  }
  assert.ok(jobs.some((entry) => entry.name === "record-read"));
});

test("the scheduler waits at least as long as each route may run", () => {
  for (const { path, deadline } of readScheduledJobs(readFileSync(SCHEDULE_SCRIPT, "utf8"))) {
    const route = readFileSync(new URL(`../apps/web/app${path}/route.ts`, import.meta.url), "utf8");
    const limit = Number(/^export const maxDuration = (\d+);/m.exec(route)?.[1]);
    assert.ok(Number.parseInt(deadline, 10) >= limit, `${path} may run ${limit}s, the scheduler gives it ${deadline}`);
  }
});

test("every scheduled job retries, so one outage minute does not cost a night", () => {
  const script = readFileSync(SCHEDULE_SCRIPT, "utf8");
  assert.doesNotMatch(script, /--max-retry-attempts=0/);
  assert.match(script, /--max-retry-attempts="\$attempts"/);
  for (const row of script.match(/^\s*"[a-z-]+\|[^"]+"/gm)) {
    assert.match(row, /\|\$(NIGHTLY|HOURLY)_RETRY"$/, `${row.trim()} has no retry config`);
  }
});

test("previousRun finds the last firing minute of daily and hourly schedules", () => {
  assert.equal(previousRun("30 9 * * *", NOW).toISOString(), "2026-12-09T09:30:00.000Z");
  assert.equal(previousRun("30 9 * * *", new Date("2026-12-09T09:00:00Z")).toISOString(), "2026-12-08T09:30:00.000Z");
  assert.equal(previousRun("7 * * * *", NOW).toISOString(), "2026-12-09T17:07:00.000Z");
  assert.equal(previousRun("0 15 * * 1", NOW).toISOString(), "2026-12-07T15:00:00.000Z");
  assert.equal(previousRun("*/15 * * * *", NOW).toISOString(), "2026-12-09T17:15:00.000Z");
  assert.equal(previousRun("not a cron", NOW), null);
});

test("a job that ran and answered 2xx is ok", () => {
  const [verdict] = judgeCrons({
    expected: [NIGHTLY],
    actual: [job("record-read", { lastAttemptTime: "2026-12-09T09:30:00.889Z" })],
    now: NOW,
  });
  assert.equal(verdict.level, "ok");
  assert.equal(verdict.lastOk, true);
  assert.match(verdict.text, /record-read ok 8h ago/);
});

test("today's outage: a failed last attempt is red with its code named", () => {
  const [verdict] = judgeCrons({
    expected: [NIGHTLY],
    actual: [job("record-read", { status: { code: 14 }, lastAttemptTime: "2026-12-09T09:30:00.889Z" })],
    now: NOW,
  });
  assert.equal(verdict.level, "red");
  assert.equal(verdict.lastOk, false);
  assert.match(verdict.text, /record-read last attempt failed 8h ago \(UNAVAILABLE\)/);
});

test("a run that never happened is red once it is ten minutes late", () => {
  const lastNight = { lastAttemptTime: "2026-12-08T09:30:01Z" };
  const [late] = judgeCrons({ expected: [NIGHTLY], actual: [job("record-read", lastNight)], now: NOW });
  assert.equal(late.level, "red");
  assert.match(late.text, /missed its 2026-12-09T09:30Z run/);

  const [notYet] = judgeCrons({
    expected: [NIGHTLY],
    actual: [job("record-read", lastNight)],
    now: new Date("2026-12-09T09:35:00Z"),
  });
  assert.equal(notYet.level, "ok");
});

test("an hourly job that skipped an hour is red", () => {
  const [verdict] = judgeCrons({
    expected: [HOURLY],
    actual: [job("record-notices", { lastAttemptTime: "2026-12-09T15:07:02Z" })],
    now: NOW,
  });
  assert.equal(verdict.level, "red");
  assert.match(verdict.text, /missed its 2026-12-09T17:07Z run/);
});

test("paused, missing, rescheduled and unknown jobs are all reported", () => {
  const verdicts = judgeCrons({
    expected: [NIGHTLY, HOURLY, { name: "data-freshness", schedule: "0 15 * * *" }],
    actual: [
      job("record-read", { state: "PAUSED", lastAttemptTime: "2026-12-09T09:30:00Z" }),
      job("record-notices", { schedule: "0 * * * *", lastAttemptTime: "2026-12-09T17:00:00Z" }),
      job("project-import", { lastAttemptTime: "2026-12-09T09:30:00Z" }),
    ],
    now: NOW,
  });
  const byName = Object.fromEntries(verdicts.map((verdict) => [verdict.name, verdict]));
  assert.equal(byName["record-read"].level, "red");
  assert.match(byName["record-read"].text, /paused/);
  assert.equal(byName["record-notices"].level, "red");
  assert.match(byName["record-notices"].text, /rerun the script/);
  assert.equal(byName["data-freshness"].level, "red");
  assert.match(byName["data-freshness"].text, /not in Cloud Scheduler/);
  assert.equal(byName["project-import"].level, "warn");
});

test("checkCrons judges the script's jobs against what the scheduler lists", async () => {
  const expected = readScheduledJobs(readFileSync(SCHEDULE_SCRIPT, "utf8"));
  const healthy = expected.map((entry) =>
    job(entry.name, { schedule: entry.schedule, lastAttemptTime: previousRun(entry.schedule, NOW).toISOString() }),
  );
  const verdicts = await checkCrons({ now: NOW, list: async () => healthy });
  assert.deepEqual(
    verdicts.map((verdict) => verdict.level),
    expected.map(() => "ok"),
  );
});
