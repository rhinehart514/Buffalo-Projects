// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  checkDataFreshness,
  freshnessAlertText,
  type FreshnessDependencies,
} from "./dataFreshness";

const now = new Date("2026-10-16T15:00:00Z");

function deps(
  overrides: Partial<FreshnessDependencies> = {},
): FreshnessDependencies {
  return {
    now,
    snapshots: [
      { name: "jobs", generatedAt: "2026-10-16T11:30:00Z" },
      { name: "events", generatedAt: "2026-10-16T11:35:00Z" },
    ],
    lastAlertAt: vi.fn(async () => null),
    sendAlert: vi.fn(async () => undefined),
    recordAlert: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe("checkDataFreshness", () => {
  it("does nothing while both snapshots are fresh", async () => {
    const d = deps();
    const result = await checkDataFreshness(d);
    expect(result).toMatchObject({ stale: false, alert: "not-needed" });
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("alerts once when a snapshot is older than 36 hours", async () => {
    const d = deps({
      snapshots: [
        { name: "jobs", generatedAt: "2026-10-14T15:30:53Z" },
        { name: "events", generatedAt: "2026-10-16T11:35:00Z" },
      ],
    });
    const result = await checkDataFreshness(d);
    expect(result.alert).toBe("sent");
    expect(d.recordAlert).toHaveBeenCalledWith(now);
    expect(d.sendAlert).toHaveBeenCalledWith([
      expect.objectContaining({ name: "jobs", stale: true }),
    ]);
  });

  it("stays quiet when an alert went out within the quiet period", async () => {
    const d = deps({
      snapshots: [{ name: "jobs", generatedAt: "2026-10-10T00:00:00Z" }],
      lastAlertAt: vi.fn(async () => new Date("2026-10-16T01:00:00Z")),
    });
    const result = await checkDataFreshness(d);
    expect(result.alert).toBe("already-sent");
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("treats an unreadable timestamp as stale", async () => {
    const d = deps({ snapshots: [{ name: "events", generatedAt: "unknown" }] });
    expect((await checkDataFreshness(d)).stale).toBe(true);
  });

  it("tells the maintainer how to restart the refresh", () => {
    const text = freshnessAlertText([
      {
        name: "jobs",
        generatedAt: "2026-10-14T15:30:53Z",
        ageHours: 47.5,
        stale: true,
      },
    ]);
    expect(text).toContain("47 hours ago");
    expect(text).toContain("com.buffaloprojects.refresh");
  });
});
