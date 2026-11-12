import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import {
  getPublicMapFieldProjectionWithPublishedSpaces,
  getPublicMapItemsWithPublishedSessions,
  getPublicMapObjectInspectorWithPublishedSpaces,
} from "./publicMap";

import { todayIso } from "@/time/buffaloDate";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const sources = {
  listSpaces: async () => [],
  listSessions: async () => [],
};

describe("published Map composition", () => {
  it("builds the field and inspector from the same public Space references", async () => {
    const field = await getPublicMapFieldProjectionWithPublishedSpaces(
      todayIso(),
      new Date().toISOString(),
      sources,
    );
    const job = field.data.items.find((item) => item.kind === "job");

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBeGreaterThan(0);
    expect(job).toBeDefined();
    if (!job) {
      throw new Error("Expected a published job on the Map");
    }

    const inspector = await getPublicMapObjectInspectorWithPublishedSpaces(
      job.id,
      sources,
    );
    expect(inspector?.data.item.id).toBe(job.id);
  });

  it("returns Map items when published Cohort sessions are unavailable", async () => {
    const items = await getPublicMapItemsWithPublishedSessions({
      ...sources,
      listSessions: async () => {
        throw new Error("Cohort service unavailable");
      },
    });

    expect(items.length).toBeGreaterThan(0);
    expect(items.some((item) => item.kind === "job")).toBe(true);
  });
});
