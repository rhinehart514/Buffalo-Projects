import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import {
  getPublicMapFieldProjection,
  getPublicMapItems,
  getPublicMapObjectInspectorProjection,
  renderBuffaloNowMap,
} from "./data";

import { getPublicJobs } from "@/jobs/read";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

function openingCount(today: string): number {
  return getPublicMapItems(today, SNAPSHOT_READ_ISO).reduce(
    (total, item) => total + (item.kind === "job" ? item.openings.length : 0),
    0,
  );
}

describe("public map data freshness", () => {
  it("publishes every active opening from the refreshed snapshot", () => {
    const activeJobs = getPublicJobs(SNAPSHOT_READ_AT);

    expect(activeJobs.length).toBeGreaterThan(0);
    expect(openingCount(SNAPSHOT_READ_DATE)).toBe(activeJobs.length);
  });

  it("renders a query projection without owning cross-domain composition", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(renderBuffaloNowMap(projection)).toEqual(
      getPublicMapItems(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO),
    );
  });

  it("ships a compact field index instead of inspector-ready records", () => {
    const today = SNAPSHOT_READ_DATE;
    const fullBytes = Buffer.byteLength(
      JSON.stringify(getPublicMapItems(today, SNAPSHOT_READ_ISO)),
    );
    const field = getPublicMapFieldProjection(today, SNAPSHOT_READ_ISO);
    const fieldBytes = Buffer.byteLength(JSON.stringify(field));

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBe(
      getPublicMapItems(today, SNAPSHOT_READ_ISO).length,
    );
    expect(field.data.items[0]).not.toHaveProperty("openings");
    expect(field.data.items[0]).not.toHaveProperty("summary");
    expect(fieldBytes).toBeLessThan(160_000);
    expect(fieldBytes / fullBytes).toBeLessThan(0.45);
    // One event series is one map item, so the field cites only the sources
    // of the occurrences it shows, not every dated occurrence.
    const shown = new Set(
      getPublicMapItems(today, SNAPSHOT_READ_ISO).flatMap((item) =>
        (item.sources ?? []).map((source) => source.id),
      ),
    );
    const jobSources = new Set(getPublicJobs().map((job) => job.sourceId));
    expect(
      field.evidence.filter(
        (entry) =>
          !shown.has(entry.sourceId) && !jobSources.has(entry.sourceId),
      ),
    ).toEqual([]);
  });

  it("loads one evidence-backed public Object Inspector projection by identity", () => {
    const today = SNAPSHOT_READ_DATE;
    const target = getPublicMapItems(today, SNAPSHOT_READ_ISO).find(
      (item) => item.kind === "job" && item.openings?.length,
    );
    expect(target).toBeDefined();
    if (!target) {
      throw new Error("Expected a published Map object");
    }

    const inspector = getPublicMapObjectInspectorProjection(
      target.id,
      today,
      SNAPSHOT_READ_ISO,
    );
    expect(inspector).toMatchObject({
      kind: "object-inspector",
      scope: { kind: "public" },
      data: { item: { id: target.id } },
    });
    expect(inspector?.evidence.length).toBeGreaterThan(0);
    expect(
      getPublicMapObjectInspectorProjection("event:not-published", today),
    ).toBeNull();
  });
});
