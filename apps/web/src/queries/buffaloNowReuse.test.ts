// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import { getBuffaloNowProjection } from "./buffaloNow";

afterEach(() => vi.useRealTimers());

it("reuses the default projection within a minute and recompiles after it", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-25T12:00:05.000Z"));
  const first = getBuffaloNowProjection();
  expect(getBuffaloNowProjection()).toBe(first);

  vi.setSystemTime(new Date("2026-09-25T12:01:05.000Z"));
  const later = getBuffaloNowProjection();
  expect(later).not.toBe(first);
  expect(later.data.asOf).toBe(first.data.asOf);
});

it("always compiles a projection asked for with its own inputs", () => {
  const today = "2026-09-25";
  const at = "2026-09-25T12:00:00.000Z";
  expect(getBuffaloNowProjection(today, at)).not.toBe(
    getBuffaloNowProjection(today, at),
  );
});
