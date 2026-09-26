import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { getBuffaloNowProjection } from "./buffaloNow";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() +
    24 * 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

describe("BuffaloNowProjection", () => {
  it("compiles current domain truth into an evidence-backed public read model", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(projection.kind).toBe("buffalo-now");
    expect(projection.scope).toEqual({ kind: "public" });
    expect(projection.data.counts.currentOpenings).toBe(
      projection.data.jobs.length,
    );
    expect(projection.data.counts.upcomingEvents).toBe(
      new Set(
        projection.data.events.map((event) => event.seriesKey || event.id),
      ).size,
    );
    expect(projection.data.events.length).toBeGreaterThan(
      projection.data.counts.upcomingEvents,
    );
    expect(projection.data.jobs.length).toBeGreaterThan(0);
    expect(projection.data.events.length).toBeGreaterThan(0);
    expect(projection.evidence.length).toBeGreaterThan(0);
  });

  it("keeps Jobs and Events as distinct domain projections", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(projection.data.jobs[0]).toMatchObject({
      title: expect.any(String),
      employer: expect.any(String),
      applicationUrl: expect.anything(),
      openingKind: expect.any(String),
      sourceId: expect.any(String),
    });
    expect(projection.data.events[0]).toMatchObject({
      name: expect.any(String),
      host: expect.any(String),
      dateOrCadence: expect.any(String),
      sourceId: expect.stringMatching(/^source:/),
      organizationId: expect.stringMatching(/^organization:/),
      checkedAt: expect.any(String),
    });
    expect("meaningfulChanges" in projection.data).toBe(false);
  });

  it("preserves reviewed Organization identity across public projections", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );
    const bonadio = projection.data.jobs.find(
      (job) => job.employer === "The Bonadio Group",
    );

    expect(bonadio?.organizationId).toBe(
      "organization:the-bonadio-group-1b0nfz1",
    );
  });

  it("leaves archived Event lifecycle records out of Buffalo Now", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(
      projection.data.events.some(
        (event) => event.id === "bnmc-startup-grind-archive",
      ),
    ).toBe(false);
  });

  it("freezes nested projection data at the interface boundary", () => {
    const projection = getBuffaloNowProjection(
      SNAPSHOT_READ_DATE,
      SNAPSHOT_READ_ISO,
    );

    expect(Object.isFrozen(projection)).toBe(true);
    expect(Object.isFrozen(projection.data)).toBe(true);
    expect(Object.isFrozen(projection.data.jobs)).toBe(true);
    expect(Object.isFrozen(projection.data.jobs[0])).toBe(true);
  });
});
