import { describe, expect, it } from "vitest";

import {
  getPublicMapFieldProjection,
  getPublicMapItems,
  getPublicMapObjectInspectorProjection,
  renderBuffaloNowMap,
} from "./data";

import { getPublicJobs } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() +
    24 * 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

function openingCount(today: string): number {
  return getPublicMapItems(today).reduce(
    (total, item) => total + (item.kind === "job" ? item.openings.length : 0),
    0,
  );
}

describe("public map data freshness", () => {
  it("publishes every active opening from the refreshed snapshot", () => {
    const activeJobs = getPublicJobs(SNAPSHOT_READ_DATE);

    expect(activeJobs.length).toBeGreaterThan(0);
    expect(openingCount(SNAPSHOT_READ_DATE)).toBe(activeJobs.length);
  });

  it("keeps source-check status in the public field when aged openings are omitted", () => {
    const current = getPublicMapFieldProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );
    expect(current.data.jobsEvidence).toMatchObject({ status: "current" });
    const expiredAt = new Date(
      new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() +
        15 * 24 * 60 * 60 * 1_000,
    ).toISOString();
    const expired = getPublicMapFieldProjection(
      expiredAt.slice(0, 10),
      expiredAt,
    );
    expect(expired.data.counts.jobs).toBe(0);
    expect(expired.data.items.some((item) => item.kind === "job")).toBe(false);
    expect(expired.data.jobsEvidence).toEqual({
      status: "expired",
      checkedAt: current.data.jobsEvidence?.checkedAt,
    });
    expect(expired.data.jobsEvidence?.checkedAt).toEqual(expect.any(String));
  });

  it("renders a query projection without owning cross-domain composition", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(renderBuffaloNowMap(projection)).toEqual(
      getPublicMapItems(SNAPSHOT_READ_DATE),
    );
  });

  it("ships a compact field index instead of inspector-ready records", () => {
    const today = SNAPSHOT_READ_DATE;
    const fullBytes = Buffer.byteLength(
      JSON.stringify(getPublicMapItems(today)),
    );
    const field = getPublicMapFieldProjection(today, SNAPSHOT_READ_ISO);
    const fieldBytes = Buffer.byteLength(JSON.stringify(field));

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBe(getPublicMapItems(today).length);
    expect(field.data.items[0]).not.toHaveProperty("openings");
    expect(field.data.items[0]).not.toHaveProperty("summary");
    expect(fieldBytes).toBeLessThan(160_000);
    expect(fieldBytes / fullBytes).toBeLessThan(0.45);
  });

  it("loads one evidence-backed public Object Inspector projection by identity", () => {
    const today = SNAPSHOT_READ_DATE;
    const target = getPublicMapItems(today).find(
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
