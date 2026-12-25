import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import {
  getPublicMapItems,
  getPublicMapObjectInspector,
  loadPublishedMapContext,
} from "./publicMapRead";

import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

describe("published Map composition", () => {
  it("builds the field and inspector from the same published records", async () => {
    const field = (await loadPublishedMapContext()).field();
    const job = field.data.items.find((item) => item.kind === "job");

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBeGreaterThan(0);
    expect(job).toBeDefined();
    if (!job) {
      throw new Error("Expected a published job on the Map");
    }

    const inspector = await getPublicMapObjectInspector(job.id);
    expect(inspector?.data.item.id).toBe(job.id);
  });

  it("returns Map items", async () => {
    const items = await getPublicMapItems();

    expect(items.length).toBeGreaterThan(0);
    expect(items.some((item) => item.kind === "job")).toBe(true);
  });
});
