import { describe, expect, it } from "vitest";

import {
  PUBLIC_JOBS_READ_AT,
  publicJobFixture,
  publicSnapshotFixture,
} from "../__fixtures__/publicJobs";
import { isEmployerOwnTier } from "../sourceTier";

import { employerPostedPayRange } from "@/jobs/trust";
import {
  composeOrganizationJobs,
  findClosedJob,
  jobsSnapshotFrom,
  type OrganizationJobParty,
  type OrganizationJobRecord,
  type OrganizationPostedJob,
} from "@/jobs/organizationRecord";
import {
  organizationNote,
  payLabel,
  payWithDate,
  postedByLine,
} from "@/jobs/organizationPresentation";
import {
  JOB_SEARCH_DEFAULT_LIMIT,
  searchJobs,
  type JobSearchQuery,
} from "@/search/jobs/jobSearchService";
import { postedJobKeyIn, postedJobPath } from "@/jobs/jobSlugs";
import { findKnownJob } from "@/jobs/publicIndex";
import { retiredJobDestination } from "@/jobs/retiredJobRedirects";
import { getPublicJobs, readPublicJobs } from "@/jobs/read";
import { jobSlug, publicLocationName } from "@/jobs/publicPresentation";
import { employerStatedPay } from "@/jobs/trust";
import {
  EMPTY_ORGANIZATION_RECORD_READ,
  type OrganizationRecordRead,
} from "@/organizationRecord/said";
import { NO_ROLE_ANSWER } from "@/organizationRecord/adjustmentContracts";
import { organizationIdentity } from "@/publicData/identity";

const NOW = PUBLIC_JOBS_READ_AT;
const READ_AT = PUBLIC_JOBS_READ_AT.toISOString();

const fixtureId = organizationIdentity("Fixture Employer").id;
const fixtureParty: OrganizationJobParty = {
  id: fixtureId,
  name: "Fixture Employer",
  identityIds: [fixtureId],
};
const otherParty: OrganizationJobParty = {
  id: "organization:other",
  name: "Other Employer",
  identityIds: [organizationIdentity("Other Employer").id],
};

function record(
  overrides: Partial<OrganizationJobRecord> = {},
): OrganizationJobRecord {
  return {
    readAt: READ_AT,
    organizations: [fixtureParty, otherParty],
    postings: [],
    adjustments: [],
    ...overrides,
  };
}

function posting(
  overrides: Partial<OrganizationPostedJob> = {},
): OrganizationPostedJob {
  return {
    organizationId: fixtureId,
    offeringId: "offering-1",
    title: "Welding Apprentice",
    description: "Learn to weld on the floor of our Buffalo plant.",
    url: "https://fixture.example/apply/welding",
    deadline: null,
    pay: null,
    location: null,
    publishedAt: "2026-10-20T15:00:00.000Z",
    updatedAt: "2026-10-20T15:00:00.000Z",
    ...overrides,
  };
}

function query(): JobSearchQuery {
  return {
    search: null,
    location: null,
    opportunityKind: null,
    sector: null,
    workMode: null,
    sourceTier: null,
    minPay: null,
    compensationPeriod: null,
    minAnnualPay: null,
    payDisclosed: false,
    noDegreeRequired: false,
    seniority: null,
    skill: null,
    occupation: null,
    techOnly: false,
    newSince: null,
    sort: "newest",
    cursor: null,
    limit: JOB_SEARCH_DEFAULT_LIMIT,
  };
}

const sourceJob = publicJobFixture();
const base = publicSnapshotFixture([sourceJob]);

/** `jobs` as Organizations say it: the one record both indexes are given. */
function organizationsSay(jobs: OrganizationJobRecord): OrganizationRecordRead {
  return {
    readAt: jobs.readAt,
    organizations: jobs.organizations,
    offerings: jobs.postings.map(({ offeringId, ...posting }) => ({
      ...posting,
      id: offeringId,
      kind: "job" as const,
      audience: "",
      applyEmail: posting.applyEmail ?? null,
      applyPhone: posting.applyPhone ?? null,
      startsAt: null,
      endsAt: null,
      venue: null,
      off: posting.off ?? null,
    })),
    adjustments: jobs.adjustments.map((adjustment) => ({
      ...NO_ROLE_ANSWER,
      ...adjustment,
      recordType: "jobs.opening" as const,
      updatedBy: "team:steward",
      revision: 1,
    })),
  };
}

describe("with nothing from Organizations", () => {
  it("reads exactly the source snapshot", () => {
    const snapshot = jobsSnapshotFrom(base, EMPTY_ORGANIZATION_RECORD_READ);
    expect(snapshot).toEqual({ ...base, closed: new Map() });
    expect(snapshot.jobs).toBe(base.jobs);
    expect(findClosedJob("anything", snapshot)).toBeNull();
  });
});

describe("a job Offering posted by an Organization", () => {
  it("applied to by email opens its own page, which outlives the email", () => {
    const [byEmail, byPhone] = [
      { applyEmail: "jobs@fixture.example" },
      { applyPhone: "(716) 555-0142" },
    ].map(
      (contact) =>
        composeOrganizationJobs(
          publicSnapshotFixture([]),
          record({ postings: [posting({ url: null, ...contact })] }),
        ).snapshot.jobs[0]!,
    );
    const path = postedJobPath(
      { id: fixtureId, displayName: fixtureParty.name },
      { id: "offering-1", title: "Welding Apprentice" },
    );
    expect(byEmail?.applicationUrl).toBe(`https://buffaloprojects.com${path}`);
    expect(byEmail?.organizationRecord?.applyEmail).toBe(
      "jobs@fixture.example",
    );
    expect(`/jobs/${jobSlug(byEmail!)}`).toBe(path);
    expect(`/jobs/${jobSlug(byPhone!)}`).toBe(path);
  });

  it("keeps its page: the closed-job redirect passes it, a new title finds it", () => {
    const { snapshot } = composeOrganizationJobs(
      publicSnapshotFixture([]),
      record({ postings: [posting()] }),
    );
    const slug = jobSlug(snapshot.jobs[0]!);
    const employer = "fixture-employer";
    const closedJobs = {
      snapshotGeneratedAt: base.generatedAt,
      live: [],
      retired: {},
      targets: [],
      employers: [employer],
    };
    // A job read from a source, gone from the snapshot, goes to its employer.
    expect(retiredJobDestination(`${employer}-welder-abc12`, closedJobs)).toBe(
      `/jobs/employer/${employer}`,
    );
    expect(retiredJobDestination(slug, closedJobs)).toBeNull();

    const said = jobsSnapshotFrom(
      base,
      organizationsSay(record({ postings: [posting()] })),
    );
    const reworded = `${employer}-welder-${postedJobKeyIn(slug)!}`;
    expect(findKnownJob(reworded, NOW, said)?.title).toBe("Welding Apprentice");
    expect(findKnownJob(`${employer}-welder-p0000000`, NOW, said)).toBeNull();
  });

  it("becomes an opening attributed to it, applied for at its own link", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting()] }),
    );
    const opening = readPublicJobs(NOW, snapshot).jobs.find(
      (job) => job.title === "Welding Apprentice",
    );
    expect(opening).toMatchObject({
      employer: "Fixture Employer",
      sourceTier: "organization-posted",
      sourceId: `organization:${fixtureId}`,
      applicationUrl: "https://fixture.example/apply/welding",
      description: "Learn to weld on the floor of our Buffalo plant.",
      organizationRecord: {
        organizationId: fixtureId,
        organizationName: "Fixture Employer",
        posted: true,
        payStated: false,
      },
    });
    expect(postedByLine(opening!)).toBe("Posted by Fixture Employer");
    expect(isEmployerOwnTier(opening!.sourceTier)).toBe(true);
    expect(isEmployerOwnTier("secondary")).toBe(false);
  });

  it("counts its source and keeps the source jobs it does not replace", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting()] }),
    );
    expect(snapshot.jobs).toHaveLength(2);
    expect(snapshot.sourceRuns.at(-1)).toMatchObject({
      sourceId: `organization:${fixtureId}`,
      status: "healthy",
      published: 1,
    });
    expect(snapshot.coverage.activePostingCount).toBe(
      base.coverage.activePostingCount + 1,
    );
  });

  it("leaves out an opening whose deadline has passed", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting({ deadline: "2026-10-01T00:00:00.000Z" })] }),
    );
    expect(readPublicJobs(NOW, snapshot).jobs.map((job) => job.title)).toEqual([
      sourceJob.title,
    ]);
  });

  it("shows no pay when the Organization stated none", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting()] }),
    );
    const opening = snapshot.jobs.find(
      (job) => job.organizationRecord?.posted,
    )!;
    expect(employerStatedPay(opening)).toBeNull();
    expect(payLabel(opening)).toBe("Pay");
  });

  it("shows the pay it typed, as its own statement and a rate others can compare", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting({ pay: "$24 - $28 per hour" })] }),
    );
    const opening = snapshot.jobs.find(
      (job) => job.organizationRecord?.posted,
    )!;
    expect(employerStatedPay(opening)).toBe("$24–$28 an hour");
    expect(payLabel(opening)).toBe("Pay, as Fixture Employer states it");
    expect(
      payWithDate(opening, "$24 - $28 per hour", (value) => value.slice(0, 10)),
    ).toBe("$24 - $28 per hour (stated 2026-10-20)");
    expect(employerPostedPayRange(opening)).toMatchObject({
      min: 24,
      max: 28,
    });
  });

  it("keeps wording such as 'anticipated' as the employer's own pay, as typed", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ postings: [posting({ pay: "Anticipated $60,000 a year" })] }),
    );
    const opening = snapshot.jobs.find(
      (job) => job.organizationRecord?.posted,
    )!;
    expect(employerStatedPay(opening)).toContain("Anticipated");
    expect(opening.compensation?.provenance).toBe("disclosed");
  });

  it("is a list entry without a pin when it names no place, and pins when a known place names it", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({
        postings: [
          posting(),
          posting({
            offeringId: "offering-2",
            title: "Line Cook",
            location: "Buffalo, NY",
          }),
        ],
      }),
    );
    const bare = snapshot.jobs.find(
      (job) => job.title === "Welding Apprentice",
    )!;
    const placed = snapshot.jobs.find((job) => job.title === "Line Cook")!;
    expect(bare.location.city).toBeNull();
    expect(readPublicJobs(NOW, snapshot).jobs).toContain(bare);
    expect(placed.location.city).toBe("Buffalo");
    expect(publicLocationName(placed)).toBe("Buffalo, NY");
  });

  it("ignores a posting for an Organization it was not read for", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({
        postings: [posting({ organizationId: "organization:nobody" })],
      }),
    );
    expect(snapshot.jobs).toEqual(base.jobs);
  });
});

describe("the same role from a source and from the Organization", () => {
  it("shows the Organization's version and keeps the source's link as a fallback", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({
        postings: [
          posting({
            title: "  production technician! ",
            url: "https://fixture.example/apply/production",
          }),
        ],
      }),
    );
    expect(snapshot.jobs).toHaveLength(1);
    expect(snapshot.jobs[0]).toMatchObject({
      sourceTier: "organization-posted",
      applicationUrl: "https://fixture.example/apply/production",
      organizationRecord: {
        posted: true,
        alsoListedAt: "https://employer.example/jobs/opening-1",
      },
    });
  });

  it("keeps every source row when several share the title, since it cannot say which is the same", () => {
    const second = publicJobFixture({
      id: "fixture-employer:second",
      externalId: "opening-2",
    });
    const { snapshot } = composeOrganizationJobs(
      publicSnapshotFixture([sourceJob, second]),
      record({ postings: [posting({ title: sourceJob.title ?? "" })] }),
    );
    expect(snapshot.jobs).toHaveLength(3);
    expect(
      snapshot.jobs.filter((job) => job.organizationRecord?.posted)[0]
        ?.organizationRecord?.alsoListedAt,
    ).toBeNull();
  });

  it("does not match a role of a different employer", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({
        postings: [
          posting({
            organizationId: otherParty.id,
            title: sourceJob.title ?? "",
          }),
        ],
      }),
    );
    expect(snapshot.jobs).toHaveLength(2);
  });
});

describe("an Adjustment to a role a source listed", () => {
  const recordId = sourceJob.id ?? "";
  const adjustment = {
    organizationId: fixtureId,
    recordId,
    closed: false,
    pay: null,
    location: null,
    note: null,
    updatedAt: "2026-11-01T14:00:00.000Z",
  };

  it("closes the role: it leaves current listings, search and the API set, and its page can say so", () => {
    const composed = composeOrganizationJobs(
      base,
      record({ adjustments: [{ ...adjustment, closed: true }] }),
    );
    expect(composed.snapshot.jobs).toHaveLength(0);
    expect(readPublicJobs(NOW, composed.snapshot).jobs).toHaveLength(0);
    expect(
      searchJobs(query(), { snapshot: composed.snapshot, now: NOW }).jobs,
    ).toHaveLength(0);
    // Found at the address it always had.
    const closed = composed.closed.get(jobSlug(sourceJob));
    expect(closed).toMatchObject({
      closedAt: "2026-11-01T14:00:00.000Z",
      organizationName: "Fixture Employer",
    });
    expect(closed?.job.organizationRecord?.closedAt).toBe(
      "2026-11-01T14:00:00.000Z",
    );
  });

  it("serves the closed role while the record says so, and nothing once it is gone", () => {
    const said = organizationsSay(
      record({ adjustments: [{ ...adjustment, closed: true }] }),
    );
    const closed = jobsSnapshotFrom(base, said);
    expect(closed.jobs).toHaveLength(0);
    expect(findClosedJob(jobSlug(sourceJob), closed)?.organizationName).toBe(
      "Fixture Employer",
    );
    expect(getPublicJobs(NOW, closed)).not.toContain(sourceJob);
    const open = jobsSnapshotFrom(base, EMPTY_ORGANIZATION_RECORD_READ);
    expect(open.jobs).toBe(base.jobs);
    expect(findClosedJob(jobSlug(sourceJob), open)).toBeNull();
  });

  it("applies only to roles of the Organization that made it", () => {
    const { snapshot, closed } = composeOrganizationJobs(
      base,
      record({
        adjustments: [
          { ...adjustment, organizationId: otherParty.id, closed: true },
        ],
      }),
    );
    expect(snapshot.jobs).toEqual(base.jobs);
    expect(closed.size).toBe(0);
  });

  it("replaces the pay with what the Organization states, dated", () => {
    const stated = publicJobFixture({
      compensation: {
        original: "$15 per hour",
        currency: "USD",
        min: 15,
        max: 15,
        period: "hour",
        provenance: "disclosed",
        annualMin: 31_200,
        annualMax: 31_200,
        annualization: "estimated",
      },
    });
    const { snapshot } = composeOrganizationJobs(
      publicSnapshotFixture([stated]),
      record({
        adjustments: [
          { ...adjustment, recordId: stated.id ?? "", pay: "$19 per hour" },
        ],
      }),
    );
    const job = snapshot.jobs[0]!;
    expect(employerStatedPay(job)).toBe("$19 an hour");
    expect(job.facts.pay).toBeNull();
    expect(payLabel(job)).toBe("Pay, as Fixture Employer states it");
    expect(job.organizationRecord).toMatchObject({
      payStated: true,
      statedAt: "2026-11-01T14:00:00.000Z",
      posted: false,
    });
  });

  it("leaves a source's own pay alone when the Organization states none", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({ adjustments: [{ ...adjustment, note: "Hiring two" }] }),
    );
    expect(snapshot.jobs[0]?.compensation).toEqual(sourceJob.compensation);
    expect(payLabel(snapshot.jobs[0]!)).toBe("Pay");
  });

  it("replaces the location label, and re-pins only where a known place resolves", () => {
    const placed = composeOrganizationJobs(
      base,
      record({ adjustments: [{ ...adjustment, location: "Lackawanna, NY" }] }),
    ).snapshot.jobs[0]!;
    expect(publicLocationName(placed)).toBe("Lackawanna, NY");
    expect(placed.location.city).toBe("Lackawanna");

    const unplaced = composeOrganizationJobs(
      base,
      record({
        adjustments: [{ ...adjustment, location: "Floor 3, Annex B" }],
      }),
    ).snapshot.jobs[0]!;
    expect(publicLocationName(unplaced)).toBe("Floor 3, Annex B");
    // Nothing is guessed: the source's place stays where it was.
    expect(unplaced.location.city).toBe(sourceJob.location.city);
    expect(unplaced.location.latitude).toBeNull();
  });

  it("carries a note beside the role, credited to the Organization", () => {
    const job = composeOrganizationJobs(
      base,
      record({
        adjustments: [{ ...adjustment, note: "Hiring two for spring" }],
      }),
    ).snapshot.jobs[0]!;
    expect(organizationNote(job)).toBe(
      "Fixture Employer: Hiring two for spring",
    );
  });

  it("reaches search and the agent record", () => {
    const { snapshot } = composeOrganizationJobs(
      base,
      record({
        postings: [posting({ pay: "$24 an hour" })],
        adjustments: [{ ...adjustment, note: "Hiring two" }],
      }),
    );
    const result = searchJobs(query(), { snapshot, now: NOW });
    const posted = result.jobs.find(
      (job) => job.title === "Welding Apprentice",
    );
    expect(posted).toMatchObject({
      sourceTier: "organization-posted",
      organizationRecord: { posted: true, payStated: true },
    });
    expect(
      result.jobs.find((job) => job.title === sourceJob.title)
        ?.organizationRecord,
    ).toMatchObject({ posted: false, note: "Hiring two" });
  });
});

describe("a posted opening that is no longer open", () => {
  const same = (why: "filled" | "unanswered", at = READ_AT) =>
    record({
      postings: [posting({ title: sourceJob.title, off: { at, why } })],
    });

  it("leaves with the copy it replaced once it is filled", () => {
    const { snapshot, closed } = composeOrganizationJobs(base, same("filled"));
    expect(snapshot.jobs).toEqual([]);
    expect(closed.get(jobSlug(sourceJob))).toMatchObject({
      closedAt: READ_AT,
      unanswered: false,
    });
    expect(closed.size).toBe(2);
  });

  it("leaves alone when nobody answered: the employer's own listing stands", () => {
    const { snapshot, closed } = composeOrganizationJobs(
      base,
      same("unanswered"),
    );
    expect(snapshot.jobs.map((job) => job.id)).toEqual([sourceJob.id]);
    expect([...closed.values()]).toMatchObject([{ unanswered: true }]);
    expect(snapshot.sourceRuns).toHaveLength(base.sourceRuns.length);
  });

  it("keeps a listing the source posted after it was filled", () => {
    const ids = (postedAt: string | null, filledAt: string) =>
      composeOrganizationJobs(
        publicSnapshotFixture([{ ...sourceJob, postedAt }]),
        same("filled", filledAt),
      ).snapshot.jobs.map((job) => job.id);
    const daysAgo = (days: number) =>
      new Date(NOW.getTime() - days * 86_400_000).toISOString();
    expect(ids(daysAgo(5), daysAgo(10))).toEqual([sourceJob.id]);
    expect(ids(daysAgo(10), daysAgo(5))).toEqual([]);
    // With no date from the source, the answer counts for as long as it is fresh.
    expect(ids(null, daysAgo(5))).toEqual([]);
    expect(ids(null, daysAgo(40))).toEqual([sourceJob.id]);
  });
});
