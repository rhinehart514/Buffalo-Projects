import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { createPublicMapContext, renderBuffaloNowMap } from "./data";

import { getPublicJobs } from "@/jobs/read";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

function openingCount(today: string): number {
  return createPublicMapContext(today, SNAPSHOT_READ_ISO).items.reduce(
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
      createPublicMapContext(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO).items,
    );
  });

  it("keeps acquired-source counts and evidence separate from published sessions", () => {
    const baseline = createPublicMapContext(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );
    const event = baseline.sourceProjection.data.events[0];
    if (!event) {
      throw new Error("Expected a source-backed event");
    }
    const session = {
      ...event,
      id: "cohort:test-session",
      seriesKey: "cohort:test-session",
      sourceId: "cohort:test",
    };
    const composed = createPublicMapContext(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
      undefined,
      [session],
    );

    expect(composed.sourceProjection).toEqual(baseline.sourceProjection);
    expect(
      composed.sourceProjection.evidence.some(
        (entry) => entry.sourceId === session.sourceId,
      ),
    ).toBe(false);
    expect(composed.buffaloNow).toEqual(
      getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO, [session]),
    );
    expect(composed.buffaloNow.data.counts.upcomingEvents).toBe(
      baseline.buffaloNow.data.counts.upcomingEvents + 1,
    );
  });

  it("ships a compact field index instead of inspector-ready records", () => {
    const today = SNAPSHOT_READ_DATE;
    const fullBytes = Buffer.byteLength(
      JSON.stringify(createPublicMapContext(today, SNAPSHOT_READ_ISO).items),
    );
    const field = createPublicMapContext(today, SNAPSHOT_READ_ISO).field();
    const fieldBytes = Buffer.byteLength(JSON.stringify(field));

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBe(
      createPublicMapContext(today, SNAPSHOT_READ_ISO).items.length,
    );
    expect(field.data.items[0]).not.toHaveProperty("openings");
    expect(field.data.items[0]).not.toHaveProperty("summary");
    expect(fieldBytes).toBeLessThan(160_000);
    expect(fieldBytes / fullBytes).toBeLessThan(0.45);
    // One event series is one map item, so the field cites only the sources
    // of the occurrences it shows, not every dated occurrence.
    const shown = new Set(
      createPublicMapContext(today, SNAPSHOT_READ_ISO).items.flatMap((item) =>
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
    const target = createPublicMapContext(today, SNAPSHOT_READ_ISO).items.find(
      (item) => item.kind === "job" && item.openings?.length,
    );
    expect(target).toBeDefined();
    if (!target) {
      throw new Error("Expected a published Map object");
    }

    const inspector = createPublicMapContext(today, SNAPSHOT_READ_ISO)
      .inspectors([target.id])
      .get(target.id);
    expect(inspector).toMatchObject({
      kind: "object-inspector",
      scope: { kind: "public" },
      data: { item: { id: target.id } },
    });
    expect(inspector?.evidence.length).toBeGreaterThan(0);
    expect(
      createPublicMapContext(today)
        .inspectors(["event:not-published"])
        .get("event:not-published"),
    ).toBeNull();
  });
});
