import { describe, expect, it } from "vitest";

import { MAX_JOB_EVIDENCE_AGE_MS } from "./activeEvidence";
import { readPublishedJob, readPublishedJobs } from "./publicRead";
import {
  publicJobFixture,
  publicSnapshotFixture,
  PUBLIC_JOBS_READ_AT as now,
} from "./__fixtures__/publicJobs";

const job = publicJobFixture();
const snapshot = publicSnapshotFixture([job]);

function publishedId() {
  return job.id ?? `${job.sourceId}:${job.title}`;
}

describe("single published opening reads", () => {
  it("projects the same admitted record as the inventory read", () => {
    const opening = readPublishedJob(publishedId(), now, snapshot);
    expect(opening).toMatchObject({
      id: "fixture-employer:opening-1",
      title: "Production Technician",
      employer: "Fixture Employer",
      city: "Buffalo",
      applicationUrl: "https://employer.example/jobs/opening-1",
      sourceId: "fixture-employer",
      sourceUrl: "https://employer.example/careers",
      sourceName: "Fixture Employer",
      pay: null,
      postedPay: null,
    });
    expect(readPublishedJobs(now, snapshot).jobs).toEqual([opening]);
  });

  it("rechecks source age and posting deadlines at the supplied instant", () => {
    expect(
      readPublishedJob(
        publishedId(),
        new Date(Date.parse(job.checkedAt) + MAX_JOB_EVIDENCE_AGE_MS + 1),
        snapshot,
      ),
    ).toBeNull();
    expect(
      readPublishedJob(publishedId(), now, {
        ...snapshot,
        jobs: [{ ...job, deadline: "2000-01-01" }],
      }),
    ).toBeNull();
  });

  it("keeps the first admitted match when an inadmissible duplicate precedes it", () => {
    expect(
      readPublishedJob(publishedId(), now, {
        ...snapshot,
        jobs: [{ ...job, title: null }, job],
      }),
    ).toEqual(readPublishedJobs(now, snapshot).jobs[0]);
  });
  it("withholds missing, out-of-region, and unattributed openings from both read entrypoints", () => {
    const outside = {
      ...job,
      location: {
        ...job.location,
        city: "Austin",
        region: "TX",
        display: "Austin, TX",
        original: "Austin, TX",
      },
    };
    for (const rejected of [
      outside,
      { ...job, title: null },
      { ...job, employer: null, source: { ...job.source, organization: null } },
      {
        ...job,
        applicationUrl: null,
        url: null,
        source: { ...job.source, sourceUrl: null, url: null },
      },
    ]) {
      const rejectedSnapshot = publicSnapshotFixture([rejected]);
      expect(readPublishedJob(publishedId(), now, rejectedSnapshot)).toBeNull();
      expect(readPublishedJobs(now, rejectedSnapshot).jobs).toEqual([]);
    }
    expect(readPublishedJob("missing", now, snapshot)).toBeNull();
  });

  it("publishes pay only with the employer's source evidence", () => {
    const stated = {
      ...job,
      facts: {
        ...job.facts,
        pay: {
          value: { min: 22, max: 26, currency: "USD", period: "hour" as const },
          quote: "$22–$26 per hour",
          origin: "description" as const,
        },
      },
    };
    const opening = readPublishedJob(
      publishedId(),
      now,
      publicSnapshotFixture([stated]),
    );
    expect(opening?.pay).toBe("$22.00–$26.00 an hour");
    expect(opening?.postedPay).toEqual({
      min: 22,
      max: 26,
      currency: "USD",
      period: "hour",
    });
    expect(
      readPublishedJob(publishedId(), now, snapshot)?.postedPay,
    ).toBeNull();
  });
});
