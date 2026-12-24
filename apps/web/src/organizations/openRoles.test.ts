import { describe, expect, it } from "vitest";

import type { OrganizationJobReferenceV1 } from "@/organizationRecord/contracts";
import {
  organizationOpenRoles,
  unreadDays,
  type OpenRoleJob,
} from "./openRoles";
import {
  rolesSentence,
  undatedOpenRoles,
  type OpenRole,
  type OpenRolesRead,
} from "./openRolesRead";

import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import { organizationIdentity } from "@/publicData/identity";

const START = "2026-08-01T15:00:00.000Z";
const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Date(Date.parse(START) + offset * DAY_MS).toISOString();
const ACME = organizationIdentity("Acme Health").id;

function record(
  listedAt: string,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme Health",
    canonicalEmployer: "acme health",
    title: "Registered Nurse",
    regional: true,
    sector: "healthcare",
    workMode: "onsite",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    postedAt: null,
    intervals: [{ listedAt, removedAt: null }],
    ...overrides,
  };
}

function reference(
  recordId: string,
  title: string,
): OrganizationJobReferenceV1 {
  return {
    recordType: "jobs.opening",
    recordId,
    title,
    href: `/jobs/${recordId}`,
    locationLabel: "Buffalo, NY",
    sourceId: "acme",
    sourceUrl: null,
    observedAt: day(90),
  };
}

function posting(id: string, pay: string | null): OpenRoleJob {
  return {
    id,
    externalId: null,
    applicationUrl: null,
    url: null,
    compensation: pay
      ? {
          original: pay,
          currency: "USD",
          min: 30,
          max: 40,
          period: "hour",
          provenance: "source_field",
        }
      : null,
    facts: { pay: null },
    // SAFETY: only the fields the read uses are filled in.
  } as OpenRoleJob;
}

const everyDay = Array.from({ length: 91 }, (_, offset) => day(offset));
const history = (jobs: Record<string, JobHistoryRecord>): JobHistory => ({
  updatedAt: day(90),
  snapshots: everyDay,
  jobs: { "acme:onboarded": record(day(0), { title: "Welder" }), ...jobs },
});

const projection = (jobs: OrganizationJobReferenceV1[]) => ({
  organization: { id: ACME, slug: "acme-health", displayName: "Acme Health" },
  jobs,
});

describe("organizationOpenRoles", () => {
  const jobs = [
    reference("acme:new", "Registered Nurse"),
    reference("acme:old", "Cook"),
    reference("acme:unseen", "Driver"),
  ];
  const read = organizationOpenRoles(projection(jobs), {
    history: history({
      "acme:new": record(day(88)),
      "acme:old": record(day(20), { title: "Cook" }),
      "other:1": record(day(10), {
        sourceId: "other",
        employer: "Other Co",
        title: "Cook",
      }),
    }),
    changes: null,
    jobs: [posting("acme:new", "$30-$40 per hour"), posting("acme:old", null)],
    answers: new Map([
      ["acme:old", { answer: "filled" as const, at: day(89) }],
    ]),
  });
  const byId = Object.fromEntries(read.roles.map((role) => [role.id, role]));

  it("gives each role its age, and no age when the history does not hold it", () => {
    expect(byId["acme:new"]).toMatchObject({
      days: 2,
      floor: false,
      returns: 0,
    });
    expect(byId["acme:old"]).toMatchObject({ days: 70, floor: false });
    expect(byId["acme:unseen"]?.days).toBeNull();
    expect(read.asOf).toBe(day(90));
    expect(read.historyStart).toBe(day(0));
  });

  it("marks a role up since the first read of its source as a floor", () => {
    const welder = organizationOpenRoles(
      projection([reference("acme:onboarded", "Welder")]),
      { history: history({}), changes: null, jobs: [], answers: new Map() },
    );
    expect(welder.roles[0]).toMatchObject({ days: 90, floor: true });
  });

  it("counts how many times a title came back", () => {
    const back = organizationOpenRoles(
      projection([reference("acme:again", "Cook")]),
      {
        history: history({
          "acme:closed": record(day(10), {
            title: "Cook",
            intervals: [{ listedAt: day(10), removedAt: day(30) }],
          }),
          "acme:again": record(day(40), { title: "Cook" }),
        }),
        changes: null,
        jobs: [],
        answers: new Map(),
      },
    );
    expect(back.roles[0]).toMatchObject({ days: 50, returns: 1 });
  });

  it("shows pay only when the employer posted it", () => {
    expect(byId["acme:new"]?.pay).toBe("$30–$40 an hour");
    expect(byId["acme:old"]?.pay).toBeNull();
    expect(byId["acme:unseen"]?.pay).toBeNull();
  });

  it("attaches the employer's fresh answer to every opening with that title", () => {
    expect(byId["acme:old"]?.said).toBe("Acme Health said Oct 29: filled.");
    expect(byId["acme:new"]?.said).toBeNull();
  });

  it("carries what a person needs to ask or apply", () => {
    expect(byId["acme:new"]).toMatchObject({
      key: "registered nurse",
      jobId: "acme:new",
      applyHref: "/go/job/acme%3Anew",
    });
    expect(read.organizationSlug).toBe("acme-health");
  });

  it("lists every role, without ages, when there is no history", () => {
    const bare = organizationOpenRoles(projection(jobs), {
      history: null,
      changes: null,
      jobs: [],
      answers: new Map(),
    });
    expect(bare.asOf).toBeNull();
    expect(bare.unreadDays).toEqual([]);
    expect(bare.roles).toHaveLength(3);
    expect(bare.roles.every((role) => role.days === null)).toBe(true);
    expect(undatedOpenRoles(projection(jobs)).roles).toHaveLength(3);
  });

  it("takes the employer's median days up from the changes, when they hold one", () => {
    const withMedian = organizationOpenRoles(projection(jobs), {
      history: history({}),
      changes: {
        asOf: day(90),
        week: null,
        month: null,
        activeDays: [],
        daysListed: { days: 16, postings: 184, since: "2026-08-01" },
      },
      jobs: [],
      answers: new Map(),
    });
    expect(withMedian.closedMedian).toEqual({ days: 16, postings: 184 });
    expect(read.closedMedian).toBeNull();
  });
});

describe("unreadDays", () => {
  it("lists the days up on which no read ran, so a gap is never read as the employer's", () => {
    const snapshots = [0, 1, 2, 5, 6].map(day);
    // Newest read is day 6; reads fall 0, 1, 4, 5 and 6 days back.
    expect(unreadDays(snapshots, day(6))).toEqual([2, 3]);
    expect(unreadDays(everyDay, day(90))).toEqual([]);
    expect(unreadDays([], day(6))).toEqual([]);
  });
});

describe("rolesSentence", () => {
  const role = (over: Partial<OpenRole>): OpenRole => ({
    id: "a",
    key: "a",
    title: "A",
    href: "/jobs/a",
    jobId: "a",
    place: "Buffalo, NY",
    days: 30,
    floor: false,
    returns: 0,
    pay: "$30",
    postedAt: null,
    applyHref: null,
    said: null,
    ...over,
  });
  const read = (roles: OpenRole[]): OpenRolesRead => ({
    organizationName: "Acme",
    organizationSlug: "acme",
    asOf: day(90),
    historyStart: day(0),
    closedMedian: null,
    unreadDays: [],
    roles,
  });

  it("leads with the numbers it can support, and leaves this week to the figure beside the name", () => {
    expect(
      rolesSentence(
        read([
          role({ days: 2 }),
          role({ id: "b", floor: true, days: 90 }),
          role({ id: "c" }),
        ]),
      ),
    ).toBe("3 open roles: 1 up since before Aug 1.");
  });

  it("leaves pay to the page's first lines, so it is said once", () => {
    expect(rolesSentence(read([role({ pay: null, days: null })]))).toBe(
      "1 open role.",
    );
    expect(rolesSentence(read([role({}), role({ id: "b", pay: null })]))).toBe(
      "2 open roles.",
    );
  });
});
