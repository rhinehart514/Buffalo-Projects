// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { buffaloNowProjection } from "./buffaloNow";

import {
  BUNDLED_JOBS,
  bundledEventContext,
  bundledProjection,
  jobsWith,
} from "@/test/publishedReads";

afterEach(() => vi.useRealTimers());

it("reuses the default projection within a minute and recompiles after it", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-25T12:00:05.000Z"));
  const first = bundledProjection();
  expect(bundledProjection()).toBe(first);

  vi.setSystemTime(new Date("2026-09-25T12:01:05.000Z"));
  const later = bundledProjection();
  expect(later).not.toBe(first);
  expect(later.data.asOf).toBe(first.data.asOf);
});

it("always compiles a projection asked for with its own inputs", () => {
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
