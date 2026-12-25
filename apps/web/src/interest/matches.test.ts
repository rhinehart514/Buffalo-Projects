import { describe, expect, it } from "vitest";

import type { Interest } from "./contracts";
import {
  matchInterests,
  type MatchableEvent,
  type MatchableJob,
} from "./matches";
import { interestRole, roleOfJob } from "./role";

import { jobSlug } from "@/jobs/publicPresentation";
import { jobsWith } from "@/test/publishedReads";

const now = new Date("2026-11-15T12:00:00.000Z");
const ASKED = "2026-11-01T12:00:00.000Z";
const AFTER = "2026-11-10T12:00:00.000Z";

function interest(
  over: Partial<Interest> & Pick<Interest, "target">,
): Interest {
  return {
    uid: "ana",
    level: "notify",
    shared: false,
    note: "",
    label: "",
    href: "/x",
    createdAt: ASKED,
    expiresAt: "2027-01-30T12:00:00.000Z",
    ...over,
  };
}

function event(id: string, over: Partial<MatchableEvent> = {}): MatchableEvent {
  return {
    id,
    seriesKey: "org-lego|lego club",
    name: "Lego Club",
    host: "Lego Library",
    organizationId: "org-lego",
    venue: "Central Library",
    placeId: null,
    upcomingDate: "2026-11-20",
    dateOrCadence: "Nov 20",
    detailPath: `/events/${id}`,
    ...over,
  };
}

function job(id: string, over: Partial<MatchableJob> = {}): MatchableJob {
  return {
    id: `greenhouse:${id}`,
    title: "Machinist",
    employer: "Moog",
    organizationId: "org-moog",
    location: "East Aurora, NY",
    pay: null,
    detailPath: `/jobs/${id}`,
    ...over,
  };
}

const ledgerOf = (ids: string[], at = AFTER) => ({
  jobs: Object.fromEntries(
    ids.map((id) => [`greenhouse:${id}`, { firstSeenAt: at, removedAt: null }]),
  ),
  events: Object.fromEntries(
    ids.map((id) => [id, { firstSeenAt: at, removedAt: null }]),
  ),
});

const eventInterest = interest({
  target: {
    kind: "event",
    id: "lego-club-2026-11-06",
    organizationId: "org-lego",
  },
  label: "Lego Club",
});
const jobInterest = interest({
  target: { kind: "job", id: "moog-1", organizationId: "org-moog" },
  label: "Machinist at Moog",
});

describe("event notify", () => {
  it("matches a newly listed event of the same series", () => {
    const [match] = matchInterests({
      interests: [eventInterest],
      jobs: [],
      events: [event("lego-club-2026-11-20")],
      ledger: ledgerOf(["lego-club-2026-11-20"]),
      now,
    });
    expect(match).toMatchObject({
      kind: "event",
      id: "lego-club-2026-11-20",
      because: "Same series as Lego Club",
    });
  });

  it("falls back to the same host at the same place when no series is shared", () => {
    const target = event("lego-club-2026-11-06", {
      seriesKey: "org-lego|lego club",
    });
    const other = event("robot-night-2026-11-21", {
      seriesKey: "org-lego|robot night",
      name: "Robot Night",
    });
    const [match] = matchInterests({
      interests: [eventInterest],
      jobs: [],
      events: [target, other],
      ledger: ledgerOf(["robot-night-2026-11-21"]),
      now,
    });
    expect(match?.because).toBe("Same host, same place as Lego Club");
  });

  it("ignores another host, an unknown venue, listings from before the ask and undated events", () => {
    const events = [
      event("x-2026-11-20", { organizationId: "other", seriesKey: "other|x" }),
      event("old-2026-11-20", {
        seriesKey: "org-lego|old",
        venue: "Elsewhere",
      }),
      event("nodate-2026-11-20", { upcomingDate: null }),
    ];
    expect(
      matchInterests({
        interests: [eventInterest],
        jobs: [],
        events: [event("lego-club-2026-11-06"), ...events],
        ledger: ledgerOf(events.map((e) => e.id)),
        now,
      }),
    ).toEqual([]);
    expect(
      matchInterests({
        interests: [eventInterest],
        jobs: [],
        events: [event("lego-club-2026-11-20")],
        ledger: ledgerOf(["lego-club-2026-11-20"], "2026-10-01T00:00:00.000Z"),
        now,
      }),
    ).toEqual([]);
  });
});

describe("job notify", () => {
  it("matches a new role from the same employer with the same title", () => {
    const [match] = matchInterests({
      interests: [jobInterest],
      jobs: [
        job("moog-2", { title: "Machinist " }),
        job("moog-3", { title: "Welder" }),
      ],
      events: [],
      ledger: ledgerOf(["moog-2", "moog-3"]),
      now,
    });
    expect(match).toMatchObject({ kind: "job", id: "greenhouse:moog-2" });
  });

  it("does not match another employer, the same job, or a person's own label without a title", () => {
    expect(
      matchInterests({
        interests: [jobInterest],
        jobs: [job("x-1", { organizationId: "other" }), job("moog-1")],
        events: [],
        ledger: ledgerOf(["x-1", "moog-1"]),
        now,
      }),
    ).toEqual([]);
    expect(
      matchInterests({
        interests: [interest({ ...jobInterest, label: "Machinist" })],
        jobs: [job("moog-2")],
        events: [],
        ledger: ledgerOf(["moog-2"]),
        now,
      }),
    ).toEqual([]);
  });
});

describe("expiry, dedupe, level", () => {
  const args = {
    jobs: [job("moog-2")],
    events: [],
    ledger: ledgerOf(["moog-2"]),
    now,
  };

  it("sends nothing for an expired interest", () => {
    expect(
      matchInterests({
        ...args,
        interests: [
          interest({ ...jobInterest, expiresAt: "2026-11-14T00:00:00.000Z" }),
        ],
      }),
    ).toEqual([]);
  });

  it("skips what the person was already told", () => {
    expect(
      matchInterests({
        ...args,
        interests: [jobInterest],
        told: { "job:moog-1": ["greenhouse:moog-2"] },
      }),
    ).toEqual([]);
  });

  it("only answers notify, not interested", () => {
    expect(
      matchInterests({
        ...args,
        interests: [interest({ ...jobInterest, level: "interested" })],
      }),
    ).toEqual([]);
  });
});

describe("the role an interest is about", () => {
  it("is the one its posting said, whatever the label reads as", () => {
    const [match] = matchInterests({
      interests: [
        interest({
          target: { kind: "job", id: "wbc-1", organizationId: "org-wbc" },
          label: "Program Lead at Women's Business Center at Canisius",
          role: {
            title: "Program Lead",
            employer: "Women's Business Center at Canisius",
          },
        }),
      ],
      jobs: [
        job("wbc-2", {
          title: "Program Lead",
          employer: "Women's Business Center at Canisius",
          organizationId: "org-wbc",
        }),
      ],
      events: [],
      ledger: ledgerOf(["wbc-2"]),
      now,
    });
    expect(match).toMatchObject({
      id: "greenhouse:wbc-2",
      because: "Women's Business Center at Canisius posted Program Lead again",
    });
  });

  it("is read from the label on interests kept before roles were stored", () => {
    expect(interestRole({ label: "Head of Sales at Foo at Bar" })).toEqual({
      title: "Head of Sales at Foo",
      employer: "Bar",
    });
    expect(interestRole({ label: "Machinist" })).toBeNull();
  });

  it("comes from the posting its id names", () => {
    const jobs = jobsWith({});
    const posting = jobs.jobs.find((each) => each.title && each.employer)!;
    const at = new Date(posting.checkedAt);
    expect(roleOfJob(jobSlug(posting), jobs, at)).toEqual({
      title: posting.title,
      employer: posting.employer,
    });
    expect(roleOfJob("nothing-here", jobs, at)).toBeNull();
  });
});
