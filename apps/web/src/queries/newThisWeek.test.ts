import { describe, expect, it } from "vitest";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { selectNewThisWeek } from "./newThisWeek";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

// Project as of the committed snapshot: jobs checked after "now" are hidden,
// and the snapshot is refreshed daily.
const projection = getBuffaloNowProjection(
  PUBLISHED_JOBS_SNAPSHOT.generatedAt.slice(0, 10),
  PUBLISHED_JOBS_SNAPSHOT.generatedAt,
);

describe("new this week", () => {
  const [newJob, oldJob] = projection.data.jobs;
  const upcoming = projection.data.events.filter((event) => event.upcomingDate);
  const [newEvent, oldEvent] = upcoming;
  if (!newJob || !oldJob || !newEvent || !oldEvent) {
    throw new Error("expected published jobs and upcoming events");
  }
  // Every source was read before the window, so its jobs count as new.
  const sourcesReadBefore = Object.fromEntries(
    projection.data.jobs.map((job) => [
      `${job.sourceId}:earlier`,
      {
        firstSeenAt: "2026-08-01T12:00:00.000Z",
        removedAt: "2026-08-15T12:00:00.000Z",
      },
    ]),
  );
  const ledger = {
    updatedAt: "2026-09-25T12:00:00.000Z",
    jobs: {
      ...sourcesReadBefore,
      [newJob.id]: { firstSeenAt: "2026-09-23T12:00:00.000Z", removedAt: null },
      [oldJob.id]: { firstSeenAt: "2026-09-01T12:00:00.000Z", removedAt: null },
    },
    events: {
      [newEvent.id]: {
        firstSeenAt: "2026-09-25T12:00:00.000Z",
        removedAt: null,
      },
      [oldEvent.id]: {
        firstSeenAt: "2026-09-02T12:00:00.000Z",
        removedAt: null,
      },
    },
  };

  it("selects records first seen in the seven days before the latest refresh", () => {
    const update = selectNewThisWeek(projection, ledger);
    expect(update.since).toBe("2026-09-18T12:00:00.000Z");
    expect(update.jobs.map((job) => job.id)).toEqual([newJob.id]);
    expect(update.events.map((event) => event.id)).toEqual([newEvent.id]);
  });

  it("ranks new jobs by builder fit, unknown fit last", () => {
    const [a, b, c] = projection.data.jobs;
    if (!a || !b || !c) {
      throw new Error("expected three published jobs");
    }
    const withFit = {
      ...projection,
      data: {
        ...projection.data,
        jobs: [
          { ...a, builderFit: null },
          { ...b, builderFit: 0.33 },
          { ...c, builderFit: 1 },
        ],
      },
    };
    const seen = { firstSeenAt: "2026-09-24T12:00:00.000Z", removedAt: null };
    const update = selectNewThisWeek(withFit, {
      ...ledger,
      jobs: { ...sourcesReadBefore, [a.id]: seen, [b.id]: seen, [c.id]: seen },
    });
    expect(update.jobs.map((job) => job.id)).toEqual([c.id, b.id, a.id]);
  });

  it("groups a newly added board's first read by employer, not as new jobs", () => {
    const [added, posted] = projection.data.jobs.filter(
      (job) => job.sourceId === newJob.sourceId,
    );
    if (!added || !posted) {
      throw new Error("expected two jobs from one source");
    }
    const firstRead = "2026-09-22T12:00:00.000Z";
    const update = selectNewThisWeek(projection, {
      ...ledger,
      jobs: {
        [added.id]: { firstSeenAt: firstRead, removedAt: null },
        // A posting the board added after its first read is new.
        [posted.id]: {
          firstSeenAt: "2026-09-24T12:00:00.000Z",
          removedAt: null,
        },
      },
    });
    expect(update.jobs.map((job) => job.id)).toEqual([posted.id]);
    expect(update.addedEmployers).toEqual([
      {
        employer: added.employer,
        employerPath: added.employerPath,
        openings: 1,
        firstSeenAt: firstRead,
      },
    ]);
  });

  it("keys the committed ledger by published job and event ids", () => {
    expect(
      projection.data.jobs.filter(
        (job) => FIRST_SEEN_LEDGER.jobs[job.id]?.removedAt !== null,
      ),
    ).toEqual([]);
    expect(
      projection.data.events.filter(
        (event) => FIRST_SEEN_LEDGER.events[event.id]?.removedAt !== null,
      ),
    ).toEqual([]);
  });

  it("lists new events most useful to builders first, then by date", () => {
    const [first, second, third] = upcoming;
    if (!first || !second || !third) {
      throw new Error("expected three upcoming events");
    }
    const scored = {
      ...projection,
      data: {
        ...projection.data,
        events: [
          { ...first, builderFit: 0.5 },
          { ...second, builderFit: null },
          { ...third, builderFit: 2.8 },
        ],
      },
    };
    const seen = { firstSeenAt: "2026-09-24T12:00:00.000Z", removedAt: null };
    const update = selectNewThisWeek(scored, {
      ...ledger,
      events: { [first.id]: seen, [second.id]: seen, [third.id]: seen },
    });

    expect(update.events.map((event) => event.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
  });
});
