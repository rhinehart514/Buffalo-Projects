// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { buffaloNowProjection } from "./buffaloNow";
import { compileBuffaloNowProjection } from "./compileBuffaloNow";
import { listIndexableJobFacetPages } from "./jobFacets";

import { jobKey } from "@/publicData/jobIds";
import { createPublicMapContext, publicSearchItems } from "@/search/data";
import {
  BUNDLED_JOBS,
  bundledEventContext,
  bundledProjection,
  jobsWith,
} from "@/test/publishedReads";

afterEach(() => vi.useRealTimers());

const START = Date.parse(BUNDLED_JOBS.generatedAt);

/** Set the clock to a time after the sample was collected. */
function clock(msLater: number): string {
  const now = new Date(START + msLater);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  return now.toISOString();
}

it("keeps the facts across minutes and stamps each minute afresh", () => {
  clock(0);
  const first = bundledProjection();
  expect(first.data.jobs.length).toBeGreaterThan(0);
  expect(bundledProjection()).toBe(first);

  const now = clock(60_000);
  const later = bundledProjection();
  expect(later).not.toBe(first);
  // Nothing opened or closed, so nothing was compiled again.
  expect(later.data).toBe(first.data);
  expect(later.evidence).toBe(first.evidence);
  expect(later.generatedAt).toBe(now);
  expect(later).toEqual(
    compileBuffaloNowProjection(BUNDLED_JOBS, bundledEventContext()),
  );
});

it("drops a job at its deadline, even within the same minute", () => {
  clock(0);
  const events = bundledEventContext();
  const [open] = buffaloNowProjection(BUNDLED_JOBS, events).data.jobs;
  const job = BUNDLED_JOBS.jobs.find((entry) => jobKey(entry) === open?.id)!;
  const deadline = new Date(START + 1_000).toISOString();
  const jobs = jobsWith({
    jobs: [{ ...job, deadline, facts: { ...job.facts, deadline: null } }],
  });
  expect(buffaloNowProjection(jobs, events).data.jobs).toHaveLength(1);
  clock(1_000);
  expect(buffaloNowProjection(jobs, events).data.jobs).toHaveLength(0);
});

it("starts over on a new day", () => {
  clock(0);
  const first = bundledProjection();
  clock(24 * 60 * 60 * 1_000);
  const next = bundledProjection();
  expect(next.data.asOf > first.data.asOf).toBe(true);
  expect(next.data.events).not.toBe(first.data.events);
});

it("gives the map the same facts under its own stamp, which it cannot change", () => {
  const at = clock(0);
  const events = bundledEventContext();
  const page = buffaloNowProjection(BUNDLED_JOBS, events);
  const before = JSON.stringify(page);
  const map = createPublicMapContext(BUNDLED_JOBS, events, at);
  map.field();
  map.inspectors(map.items.map(({ id }) => id));
  publicSearchItems(page);
  listIndexableJobFacetPages(page);
  expect(map.sourceProjection.data).toBe(page.data);
  expect(map.sourceProjection.generatedAt).toBe(at);
  expect(JSON.stringify(page)).toBe(before);
  const { data, evidence } = page;
  for (const kept of [
    data,
    data.jobs,
    data.jobs[0],
    data.events,
    data.events[0],
    evidence,
  ]) {
    expect(kept).toBeDefined();
    expect(Object.isFrozen(kept)).toBe(true);
  }
});

it("answers each ask that brings its own stamp with a new projection", () => {
  const today = "2026-09-25";
  const at = "2026-09-25T12:00:00.000Z";
  expect(bundledProjection(today, at)).not.toBe(bundledProjection(today, at));
});

it("compiles again as soon as it is given other openings or events", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(BUNDLED_JOBS.generatedAt));
  const events = bundledEventContext();
  const first = buffaloNowProjection(BUNDLED_JOBS, events);
  expect(first.data.jobs.length).toBeGreaterThan(0);

  const closed = buffaloNowProjection(jobsWith({ jobs: [] }), events);
  expect(closed.data.jobs).toHaveLength(0);
  const quiet = buffaloNowProjection(BUNDLED_JOBS, { ...events, events: [] });
  expect(quiet.data.jobs).toHaveLength(first.data.jobs.length);
  expect(quiet.data.events).toHaveLength(0);
});
