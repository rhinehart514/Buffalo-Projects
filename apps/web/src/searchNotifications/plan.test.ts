import type { EventSourceRecord } from "@/events/schema";
import { describe, expect, it } from "vitest";

import {
  EMPTY_SITE_STATE,
  planSearchNotifications,
  type PublishedSiteState,
} from "./plan";

import { jobPath } from "@/jobs/publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "@/jobs/publishedSnapshot";

const GENERATED_AT = "2026-10-14T12:00:00.000Z";
const SITE = "https://buffaloprojects.com";

// Any published record supplies the full schema shape; every field the public
// and indexing gates read is pinned below, so the fixture never ages.
const template = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;

function job(id: string, overrides: Partial<PublishedJob> = {}): PublishedJob {
  return {
    ...template,
    id,
    sourceId: "fixture-source",
    externalId: id,
    duplicateClusteringKey: id,
    title: `Analyst ${id}`,
    employer: "M&T Bank",
    applicationUrl: `https://jobs.example.com/${id}`,
    url: `https://jobs.example.com/${id}`,
    location: {
      ...template.location,
      original: "Buffalo, NY",
      display: "Buffalo, NY",
      city: "Buffalo",
      region: "NY",
    },
    freshness: "current",
    deadline: null,
    facts: { ...template.facts, deadline: null },
    postedAt: "2026-10-01",
    checkedAt: GENERATED_AT,
    ...overrides,
  };
}

const url = (record: PublishedJob) => `${SITE}${jobPath(record)}`;

/** Jobs with full text (`described`) emit JobPosting data. */
function state(
  jobs: PublishedJob[],
  described: PublishedJob[] = jobs,
  descriptionText = "Full posting text.",
): PublishedSiteState {
  return {
    jobs: {
      generatedAt: GENERATED_AT,
      jobs,
      descriptions: new Map(
        described.map((record) => [record.id!, descriptionText]),
      ),
    },
    events: null,
  };
}

describe("planSearchNotifications", () => {
  it("turns added, changed and closed job pages into Google notifications", () => {
    const kept = job("kept");
    const edited = job("edited");
    const closed = job("closed");
    const added = job("added");
    const before = state([kept, edited, closed]);
    const after: PublishedSiteState = {
      ...state([kept, edited, added]),
      jobs: {
        ...state([kept, edited, added]).jobs,
        descriptions: new Map([
          [kept.id!, "Full posting text."],
          [edited.id!, "Rewritten posting text."],
          [added.id!, "Full posting text."],
        ]),
      },
    };

    const plan = planSearchNotifications(before, after);

    expect(
      plan.google.notifications.map(({ url: page, type, reason }) => [
        page,
        type,
        reason,
      ]),
    ).toEqual([
      [url(added), "URL_UPDATED", "new"],
      [url(edited), "URL_UPDATED", "changed"],
      [url(closed), "URL_DELETED", "gone"],
    ]);
    expect(plan.google.deferred).toEqual([]);
    expect(plan.indexNow).toEqual(
      expect.arrayContaining([
        url(added),
        url(edited),
        url(closed),
        `${SITE}/jobs`,
      ]),
    );
    expect(plan.indexNow).not.toContain(url(kept));
  });

  it("announces the entry-level IT page when an opening with no id joins it", () => {
    const technician = (id: string, overrides: Partial<PublishedJob> = {}) =>
      job(id, {
        title: `Help Desk Technician ${id}`,
        facts: {
          ...template.facts,
          deadline: null,
          experience: null,
          degree: null,
        },
        classified: { ...template.classified, seniority: null, degree: null },
        ...overrides,
      });
    const listed = ["a", "b", "c", "d", "e"].map((id) => technician(id));
    const plan = planSearchNotifications(
      state(listed),
      state([...listed, technician("f", { id: null })], listed),
    );

    expect(plan.indexNow).toContain(`${SITE}/jobs/entry-level-it`);
  });

  it("deletes a listed job whose evidence aged out of the public window", () => {
    const listed = job("aging");
    const aged = { ...listed, checkedAt: "2026-09-01T00:00:00.000Z" };

    const plan = planSearchNotifications(state([listed]), state([aged]));

    expect(plan.google.notifications).toMatchObject([
      { url: url(listed), type: "URL_DELETED", reason: "no-longer-indexable" },
    ]);
  });

  it("sends Google only indexable job pages that carry JobPosting data", () => {
    const posting = job("posting");
    const noDescription = job("no-description", {
      compensation: null,
      postedAt: null,
      employmentType: "unknown",
      workMode: "unknown",
    });
    const undated = job("undated", { postedAt: null });
    const stale = job("stale", { checkedAt: "2026-09-01T00:00:00.000Z" });
    const closedToday = job("closed-today", { freshness: "expired" });

    const plan = planSearchNotifications(
      EMPTY_SITE_STATE,
      state(
        [posting, noDescription, undated, stale, closedToday],
        [posting, undated, stale, closedToday],
      ),
    );

    expect(plan.google.notifications.map((item) => item.url)).toEqual([
      url(posting),
    ]);
    // The undated page is indexable through its full text, just not a
    // JobPosting, so IndexNow still hears about it.
    expect(plan.indexNow).toContain(url(undated));
    expect(plan.indexNow).not.toContain(url(stale));
    expect(plan.indexNow).not.toContain(url(closedToday));
    expect(plan.counts.googleEligibleAfter).toBe(1);
  });

  it("does not announce a page whose only change is a newer source check", () => {
    const original = job("rechecked", {
      checkedAt: "2026-10-13T12:00:00.000Z",
    });
    const rechecked = { ...original, checkedAt: GENERATED_AT };

    const plan = planSearchNotifications(state([original]), state([rechecked]));

    expect(plan.google.notifications).toEqual([]);
    expect(plan.indexNow).toEqual([]);
  });

  it("caps Google at the daily limit, newest updates first, then deletions", () => {
    const day = (index: number) =>
      `2026-${String(9 + Math.floor(index / 28)).padStart(2, "0")}-${String((index % 28) + 1).padStart(2, "0")}`;
    const closed = Array.from({ length: 5 }, (_, index) =>
      job(`closed-${index}`),
    );
    const opened = Array.from({ length: 210 }, (_, index) =>
      job(`opened-${index}`, { postedAt: day(index % 40) }),
    );

    const plan = planSearchNotifications(state(closed), state(opened));
    const { notifications, deferred } = plan.google;

    expect(notifications).toHaveLength(200);
    expect(notifications.every((item) => item.type === "URL_UPDATED")).toBe(
      true,
    );
    const posted = notifications.map((item) => item.postedAt ?? "");
    expect(posted).toEqual([...posted].sort().reverse());
    expect(deferred).toHaveLength(15);
    expect(deferred.slice(-5).map((item) => item.type)).toEqual(
      Array(5).fill("URL_DELETED"),
    );
    expect(deferred[0]!.postedAt! <= posted.at(-1)!).toBe(true);
  });

  it("orders new pages before changed pages before deletions under a small limit", () => {
    const changedOld = job("changed-old", { postedAt: "2026-09-01" });
    const gone = job("gone", { postedAt: "2026-10-10" });
    const freshNew = job("fresh-new", { postedAt: "2026-10-12" });
    const olderNew = job("older-new", { postedAt: "2026-09-15" });

    const plan = planSearchNotifications(
      state([changedOld, gone], [changedOld, gone], "Old text."),
      state([changedOld, freshNew, olderNew], undefined, "New text."),
      { googleLimit: 3 },
    );

    expect(plan.google.notifications.map((item) => item.url)).toEqual([
      url(freshNew),
      url(olderNew),
      url(changedOld),
    ]);
    expect(plan.google.deferred).toMatchObject([
      { url: url(gone), type: "URL_DELETED" },
    ]);
  });

  it("announces collection pages whose openings changed to IndexNow", () => {
    const members = ["a", "b", "c"].map((id) => job(`collection-${id}`));
    const extra = job("collection-d");

    const plan = planSearchNotifications(
      state(members),
      state([...members, extra]),
    );

    expect(plan.indexNow).toContain(`${SITE}/jobs/employer/m-and-t-bank`);
    expect(plan.indexNow).toContain(`${SITE}/jobs/location/buffalo`);
  });

  it("announces facet and employer-by-town pages, not only employers and towns", () => {
    const openings = [
      ...Array.from({ length: 8 }, (_, index) =>
        job(`remote-${index}`, { workMode: "remote" }),
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        job(`amherst-${index}`, {
          location: {
            ...template.location,
            original: "Amherst, NY",
            display: "Amherst, NY",
            city: "Amherst",
            region: "NY",
          },
        }),
      ),
    ];

    const plan = planSearchNotifications(state([]), state(openings));

    expect(plan.indexNow).toEqual(
      expect.arrayContaining([
        `${SITE}/jobs/remote`,
        `${SITE}/jobs/employer/m-and-t-bank/amherst`,
      ]),
    );
  });

  it("leaves out a job page without the posting's text, as the sitemap does", () => {
    const textless = job("textless");

    const plan = planSearchNotifications(state([]), state([textless], []));

    expect(plan.indexNow).not.toContain(url(textless));
  });

  it("announces every current page once when backfilling", () => {
    const records = [job("one"), job("two")];

    const plan = planSearchNotifications(EMPTY_SITE_STATE, state(records));

    expect(plan.google.notifications).toHaveLength(2);
    expect(plan.counts.googleEligibleBefore).toBe(0);
  });
});

const eventFixture: EventSourceRecord = {
  id: "fixture-evening-2026-10-15",
  name: "Technology community evening",
  eventFamily: "Fixture organizer",
  type: "technology meetup",
  status: "upcoming",
  dateOrCadence: "2026-10-15 6:00 PM to 8:00 PM",
  host: "Fixture organizer",
  venue: "Buffalo, NY",
  audience: "everyone",
  sourceUrl: "https://example.org/evening",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-10-15",
  isRecurring: false,
  feedId: null,
};

describe("event search notifications", () => {
  it("finds indexable event changes in the supplied states without a live-index prerequisite", () => {
    const after = {
      ...state([]),
      events: { generatedAt: GENERATED_AT, records: [eventFixture] },
    };
    const plan = planSearchNotifications(state([]), after, { siteUrl: SITE });
    expect(plan.indexNow).toContain(`${SITE}/events/${eventFixture.id}`);
    expect(plan.indexNow).toContain(`${SITE}/events`);
  });
  it("does not reannounce identical facts after a successful source recheck", () => {
    const before = {
      ...state([]),
      events: { generatedAt: GENERATED_AT, records: [eventFixture] },
    };
    const after = {
      ...state([]),
      events: {
        generatedAt: "2026-10-14T18:00:00.000Z",
        records: [
          { ...eventFixture, sourceCheckedAt: "2026-10-14T18:00:00.000Z" },
        ],
      },
    };
    expect(
      planSearchNotifications(before, after, { siteUrl: SITE }).indexNow,
    ).toEqual([]);
  });
});
