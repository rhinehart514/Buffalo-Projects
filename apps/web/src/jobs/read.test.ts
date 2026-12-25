import { describe, expect, it } from "vitest";

import {
  publicJobFixture,
  publicSnapshotFixture,
  PUBLIC_JOBS_READ_AT,
} from "./__fixtures__/publicJobs";
import { MAX_JOB_EVIDENCE_AGE_MS } from "./activeEvidence";
import { readJobCollections } from "./publicIndex";
import { readPublicJobs } from "./read";

const later = (ms: number) => new Date(PUBLIC_JOBS_READ_AT.getTime() + ms);

function jobClosing(id: string, deadline: string | null) {
  return publicJobFixture({ id, externalId: id, title: id, deadline });
}

function titles(now: Date, snapshot: ReturnType<typeof publicSnapshotFixture>) {
  return readPublicJobs(now, snapshot).jobs.map((job) => job.title);
}

describe("the shared list of live jobs", () => {
  it("is the same list until something in it changes", () => {
    const snapshot = publicSnapshotFixture([jobClosing("open", null)]);
    const first = readPublicJobs(PUBLIC_JOBS_READ_AT, snapshot);
    expect(readPublicJobs(later(3_600_000), snapshot)).toBe(first);
    expect(readJobCollections(later(3_600_000), snapshot)).toBe(
      readJobCollections(PUBLIC_JOBS_READ_AT, snapshot),
    );
  });

  // Read at noon UTC on Oct 26, which is 8 AM in Buffalo.
  it.each([
    ["a time with a zone", "2026-10-26T12:30:00Z", "2026-10-26T12:30:00Z"],
    ["a Buffalo time", "2026-10-26T09:15:00", "2026-10-26T13:15:00Z"],
    ["a day", "2026-10-26", "2026-10-27T04:00:00Z"],
  ])("drops a job the moment %s passes", (_, deadline, closesAt) => {
    const snapshot = publicSnapshotFixture([
      jobClosing("open", null),
      jobClosing("closing", deadline),
    ]);
    const closes = new Date(closesAt);
    expect(titles(PUBLIC_JOBS_READ_AT, snapshot)).toContain("closing");
    expect(titles(new Date(closes.getTime() - 1), snapshot)).toContain(
      "closing",
    );
    expect(titles(closes, snapshot)).toEqual(["open"]);
    const [employer] = readJobCollections(closes, snapshot).employers;
    expect(employer?.jobs).toHaveLength(1);
  });

  it("drops a job the moment its source check is too old", () => {
    const snapshot = publicSnapshotFixture([jobClosing("open", null)]);
    expect(titles(later(MAX_JOB_EVIDENCE_AGE_MS), snapshot)).toEqual(["open"]);
    const aged = readPublicJobs(later(MAX_JOB_EVIDENCE_AGE_MS + 1), snapshot);
    expect(aged.jobs).toHaveLength(0);
    expect(aged.evidence.status).toBe("expired");
  });

  it("never answers one snapshot with another's jobs", () => {
    const both = publicSnapshotFixture([
      jobClosing("stays", null),
      jobClosing("withdrawn", null),
    ]);
    const without = { ...both, jobs: both.jobs.slice(0, 1) };
    expect(titles(PUBLIC_JOBS_READ_AT, both)).toHaveLength(2);
    expect(titles(PUBLIC_JOBS_READ_AT, without)).toEqual(["stays"]);
  });

  it("cannot be changed by a caller", () => {
    const snapshot = publicSnapshotFixture([jobClosing("open", null)]);
    const { jobs, evidence } = readPublicJobs(PUBLIC_JOBS_READ_AT, snapshot);
    const collections = readJobCollections(PUBLIC_JOBS_READ_AT, snapshot);
    for (const kept of [
      jobs,
      evidence,
      collections,
      collections.employers,
      collections.employers[0],
      collections.employers[0]?.jobs,
    ]) {
      expect(Object.isFrozen(kept)).toBe(true);
    }
  });
});
