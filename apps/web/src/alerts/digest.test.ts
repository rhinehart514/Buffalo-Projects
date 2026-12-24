import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import type { AlertPreferences, SavedSearch } from "./contracts";
import {
  buildDigests,
  DIGEST,
  hasContent,
  isDigestDue,
  jevRelevanceJudge,
  jevReinterpreter,
  matchSavedSearch,
  newMapItems,
  searchSince,
} from "./digest";
import type { Subscriber } from "./store";

import type { SavedEventAlert } from "@/events/changeAlerts";
import type { FirstSeenLedger } from "@/changes/firstSeen";
import { buildLocalSearchIntent } from "@/search/publicSearch";
import type { PublicMapItem, PublicMapOpening } from "@/search/types";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const LEDGER_AT = "2026-09-25T17:00:00.000Z";

function opening(id: string, title: string, sector: string): PublicMapOpening {
  return {
    id,
    title,
    description: null,
    detailPath: `/jobs/${id}`,
    sourceUrl: `https://example.com/${id}`,
    locationLabel: "Buffalo, NY",
    compensation: "$60,000",
    deadline: null,
    freshnessLabel: "Checked today",
    sector,
    workMode: "onsite",
    employmentType: "full_time",
    annualMinimumPay: 60_000,
    attributes: { workMode: null, degree: null, seniority: null },
    builderFit: null,
    skills: [],
  };
}

function employer(name: string, openings: PublicMapOpening[]): PublicMapItem {
  return {
    id: `organization:${name.toLowerCase()}`,
    kind: "job",
    layers: ["job"],
    title: name,
    organization: `${openings.length} open roles`,
    summary: "Current source-verified openings.",
    locationLabel: "Buffalo, NY",
    facts: ["Buffalo, NY"],
    sourceName: name,
    sourceUrl: null,
    detailPath: `/jobs/employer/${name.toLowerCase()}`,
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked today",
    geometry: null,
    openings,
  };
}

function event(id: string, title: string): PublicMapItem {
  return {
    id: `event:${id}`,
    kind: "event",
    title,
    organization: "Hosted by Makers Buffalo",
    summary: "Workshop. For beginners.",
    locationLabel: "Buffalo",
    facts: ["2026-10-04 12:00 PM", "Buffalo"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/event",
    detailPath: `/events/${id}`,
    image: null,
    markerImage: null,
    date: "2026-10-04",
    freshnessLabel: "Host-published event",
    geometry: null,
  };
}

const items: PublicMapItem[] = [
  employer("Roswell", [
    opening("nurse", "Registered nurse", "healthcare"),
    opening("pharmacist", "Clinical pharmacist", "healthcare"),
  ]),
  employer("Acme", [opening("dev", "Software developer", "technology")]),
  event("maker-night", "Beginner maker workshop"),
];

function saved(query: string, overrides: Partial<SavedSearch> = {}) {
  return {
    id: query.replaceAll(" ", "-"),
    query,
    intent: buildLocalSearchIntent(query),
    mode: "local",
    layers: ["job", "event"],
    createdAt: "2026-09-20T00:00:00.000Z",
    ...overrides,
  } satisfies SavedSearch;
}

function subscriber(
  searches: SavedSearch[],
  preferences: Partial<AlertPreferences> = {},
  savedEventIds: string[] = [],
): Subscriber {
  return {
    uid: "owner",
    preferences: {
      frequency: "daily",
      savedEventAlerts: false,
      checkedThrough: null,
      updatedAt: "2026-09-20T00:00:00.000Z",
      ...preferences,
    },
    searches,
    savedEventIds,
  };
}

describe("isDigestDue", () => {
  const search = saved("nurse jobs");

  it("never sends when off or when nothing is saved", () => {
    expect(
      isDigestDue(subscriber([search], { frequency: "off" }), LEDGER_AT),
    ).toBe(false);
    expect(isDigestDue(subscriber([]), LEDGER_AT)).toBe(false);
  });

  it("checks daily once per refresh and weekly after most of a week", () => {
    expect(isDigestDue(subscriber([search]), LEDGER_AT)).toBe(true);
    expect(
      isDigestDue(
        subscriber([search], { checkedThrough: LEDGER_AT }),
        LEDGER_AT,
      ),
    ).toBe(false);
    expect(
      isDigestDue(
        subscriber([search], {
          frequency: "weekly",
          checkedThrough: "2026-09-22T17:00:00.000Z",
        }),
        LEDGER_AT,
      ),
    ).toBe(false);
    expect(
      isDigestDue(
        subscriber([search], {
          frequency: "weekly",
          checkedThrough: "2026-09-18T17:00:00.000Z",
        }),
        LEDGER_AT,
      ),
    ).toBe(true);
  });
});

describe("searchSince", () => {
  it("counts from the latest of creation, last check, and the lookback floor", () => {
    const search = saved("nurse jobs", {
      createdAt: "2026-09-01T00:00:00.000Z",
    });
    expect(searchSince(search, null, LEDGER_AT)).toBe(
      "2026-09-11T17:00:00.000Z",
    );
    expect(searchSince(search, "2026-09-24T17:00:00.000Z", LEDGER_AT)).toBe(
      "2026-09-24T17:00:00.000Z",
    );
    expect(
      searchSince(
        saved("x", { createdAt: "2026-09-23T00:00:00.000Z" }),
        null,
        LEDGER_AT,
      ),
    ).toBe("2026-09-23T00:00:00.000Z");
    expect(DIGEST.maxLookbackDays).toBe(14);
  });
});

describe("newMapItems", () => {
  it("keeps only records the ledger first saw after the cutoff", () => {
    const now = new Date().toISOString();
    const projection = getBuffaloNowProjection(now.slice(0, 10), now);
    const [fresh, old] = projection.data.jobs;
    const upcoming = projection.data.events.find((item) => item.upcomingDate);
    expect(fresh && old && upcoming).toBeTruthy();
    const ledger: FirstSeenLedger = {
      updatedAt: LEDGER_AT,
      jobs: {
        [fresh!.id]: { firstSeenAt: LEDGER_AT, removedAt: null },
        [old!.id]: { firstSeenAt: "2026-09-01T00:00:00.000Z", removedAt: null },
      },
      events: {
        [upcoming!.id]: { firstSeenAt: LEDGER_AT, removedAt: null },
      },
    };
    const result = newMapItems(projection, ledger, "2026-09-20T00:00:00.000Z");
    const openings = result.flatMap((item) => item.openings ?? []);
    expect(openings.map((item) => item.id)).toEqual([fresh!.id]);
    expect(
      result.filter((item) => item.kind === "event").map((item) => item.id),
    ).toEqual([`event:${upcoming!.id}`]);
  });
});

describe("matchSavedSearch", () => {
  it("uses the typed filters alone without a judge", async () => {
    const digest = await matchSavedSearch(items, saved("nurse jobs"), null);
    expect(digest).toMatchObject({ judged: false, candidates: 1 });
    expect(digest.entries).toEqual([
      {
        kind: "job",
        title: "Registered nurse",
        organization: "Roswell",
        details: ["Buffalo, NY", "$60,000"],
        path: "/jobs/nurse",
        relevance: null,
      },
    ]);
  });

  it("sends only candidates Jev judges a fit, through search's own rerank", async () => {
    const run = fakeJevAnswers(() => ({ result_0: 2 }));
    const partial = await matchSavedSearch(
      items,
      saved("nurse jobs"),
      jevRelevanceJudge(run),
    );
    expect(partial).toMatchObject({ judged: true, entries: [] });

    const fits = fakeJevAnswers(() => ({ result_0: 4 }));
    const accepted = await matchSavedSearch(
      items,
      saved("nurse jobs"),
      jevRelevanceJudge(fits),
    );
    expect(accepted.entries).toHaveLength(1);
    expect(accepted.entries[0]?.relevance).toBe(1);
    expect(fits).toHaveBeenCalledOnce();
  });

  it("never emails a row the person marked not for me on Your week", async () => {
    const shown = await matchSavedSearch(items, saved("nurse jobs"), null);
    expect(shown.entries).toHaveLength(1);
    const hidden = await matchSavedSearch(
      items,
      saved("nurse jobs"),
      null,
      new Set(["organization:roswell\u001fnurse"]),
    );
    expect(hidden.entries).toEqual([]);
  });

  it("keeps precise matches when the judge fails", async () => {
    const digest = await matchSavedSearch(items, saved("nurse jobs"), () =>
      Promise.reject(new Error("timeout")),
    );
    expect(digest).toMatchObject({ judged: false });
    expect(digest.entries.map((entry) => entry.title)).toEqual([
      "Registered nurse",
    ]);
  });

  it("links events to their detail page with published facts", async () => {
    const digest = await matchSavedSearch(
      items,
      saved("maker workshop", { layers: ["event"] }),
      null,
    );
    expect(digest.entries).toEqual([
      expect.objectContaining({
        kind: "event",
        title: "Beginner maker workshop",
        details: ["2026-10-04 12:00 PM", "Buffalo"],
        path: "/events/maker-night",
      }),
    ]);
  });
});

describe("buildDigests", () => {
  const now = new Date().toISOString();
  const projection = getBuffaloNowProjection(now.slice(0, 10), now);
  const ledger: FirstSeenLedger = {
    updatedAt: LEDGER_AT,
    jobs: {},
    events: {},
    liveness: {},
  };
  const alert: SavedEventAlert = {
    kinds: ["cancelled"],
    savedItemId: "event:pitch-night",
    currentEventId: "pitch-night",
    name: "Pitch night",
    before: { dateOrCadence: "Oct 1", venue: "Hall", status: "upcoming" },
    after: { dateOrCadence: "Oct 1", venue: "Hall", status: "cancelled" },
    sourceUrl: "https://example.com/pitch",
  };

  it("sends saved-event alerts only to people who turned them on", async () => {
    const input = {
      projection,
      ledger,
      savedEventAlerts: [alert],
      judge: null,
      interpret: null,
    };
    const off = await buildDigests({
      ...input,
      subscribers: [
        subscriber([], { savedEventAlerts: false }, ["event:pitch-night"]),
      ],
    });
    expect(off.digests).toEqual([]);

    const on = await buildDigests({
      ...input,
      subscribers: [
        subscriber([], { savedEventAlerts: true }, ["event:pitch-night"]),
      ],
    });
    expect(on.digests).toEqual([
      {
        uid: "owner",
        searches: [],
        eventAlerts: [alert],
        interestMatches: [],
        interestMark: null,
        checkedThrough: null,
      },
    ]);
    expect(hasContent(on.digests[0]!)).toBe(true);
  });

  it("records the ledger time a due search was checked through, even when empty", async () => {
    const run = await buildDigests({
      subscribers: [subscriber([saved("nurse jobs")])],
      projection,
      ledger,
      savedEventAlerts: [],
      judge: null,
      interpret: null,
    });
    expect(run.digests[0]).toMatchObject({
      checkedThrough: LEDGER_AT,
      searches: [{ query: "nurse jobs", entries: [] }],
    });
    expect(hasContent(run.digests[0]!)).toBe(false);
  });

  it("lets Jev re-read a search the local parser interpreted", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions ? { sector_healthcare: 0.95 } : {},
    );
    const result = await buildDigests({
      subscribers: [subscriber([saved("nurse jobs")])],
      projection,
      ledger,
      savedEventAlerts: [],
      judge: null,
      interpret: jevReinterpreter(run),
    });
    expect(result.reinterpreted).toHaveLength(1);
    expect(result.reinterpreted[0]?.search).toMatchObject({ mode: "jev" });
    expect(result.reinterpreted[0]?.search.intent.sectors).toContain(
      "healthcare",
    );
  });
});
