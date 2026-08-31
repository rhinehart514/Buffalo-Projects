import { describe, expect, it } from "vitest";

import {
  getPublicMapFieldProjection,
  getPublicMapItems,
  getPublicMapObjectInspectorProjection,
  renderBuffaloNowMap,
} from "./data";

import { getPublicJobs } from "@/jobs/publicIndex";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

function openingCount(today: string): number {
  return getPublicMapItems(today).reduce(
    (total, item) => total + (item.kind === "job" ? item.openings.length : 0),
    0,
  );
}

describe("public map data freshness", () => {
  it("publishes every active opening from the refreshed snapshot", () => {
    const checkedAt = "2026-08-24";
    const activeJobs = getPublicJobs(checkedAt);

    expect(activeJobs.length).toBeGreaterThan(0);
    expect(openingCount(checkedAt)).toBe(activeJobs.length);
  });

  it("renders a query projection without owning cross-domain composition", () => {
    const projection = getBuffaloNowProjection(
      "2026-08-24",
      "2026-08-24T18:00:00.000Z",
    );

    expect(renderBuffaloNowMap(projection)).toEqual(
      getPublicMapItems("2026-08-24"),
    );
  });

  it("ships a compact field index instead of inspector-ready records", () => {
    const today = "2026-08-24";
    const fullBytes = Buffer.byteLength(
      JSON.stringify(getPublicMapItems(today)),
    );
    const field = getPublicMapFieldProjection(
      today,
      "2026-08-24T18:00:00.000Z",
    );
    const fieldBytes = Buffer.byteLength(JSON.stringify(field));

    expect(field.kind).toBe("buffalo-field");
    expect(field.data.items.length).toBe(getPublicMapItems(today).length);
    expect(field.data.items[0]).not.toHaveProperty("openings");
    expect(field.data.items[0]).not.toHaveProperty("summary");
    expect(fieldBytes).toBeLessThan(160_000);
    expect(fieldBytes / fullBytes).toBeLessThan(0.45);
  });

  it("loads one evidence-backed public Object Inspector projection by identity", () => {
    const today = "2026-08-24";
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
      "2026-08-24T18:00:00.000Z",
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
