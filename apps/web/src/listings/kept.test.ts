// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { jobSpans } from "./jobStanding";
import { type KeptListing, readKept } from "./kept";
import { fundingItem, resolveListing } from "./resolve";

import type { JobHistory } from "@/jobs/history/jobHistory";
import * as ledger from "@/jobs/history/jobHistoryLedger";
import { jobKey } from "@/publicData/jobIds";
import { listOpenFunding } from "@/funding/catalog";
import { jobSlug } from "@/jobs/publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type JobSourceRun,
  type PublishedJob,
} from "@/jobs/publishedSnapshot";
import type { JobsSnapshot } from "@/jobs/organizationRecord";
import * as loader from "@/jobs/jobsSnapshot";
import { jobSourcePolicy } from "@/jobs/sourceRegistry";
import { aheadDay } from "./item";
import {
  BUNDLED_JOBS,
  bundledEventContext,
  jobsWith,
} from "@/test/publishedReads";

const DAY = 86_400_000;
const NOW = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const ago = (days: number) =>
  new Date(NOW.getTime() - days * DAY).toISOString();

/** A posting read from an employer's own full list, and one a board republishes. */
const postingWhere = (authoritative: boolean) =>
  PUBLISHED_JOBS_SNAPSHOT.jobs.find(
    (job) =>
      job.id &&
      job.employer &&
      job.title &&
      jobSourcePolicy(job.sourceId)?.authoritative === authoritative,
  )!;
const posting = postingWhere(true);
const republished = postingWhere(false);
const kept: KeptListing = {
  path: `/jobs/${jobSlug(posting)}`,
  title: posting.title!,
  organization: posting.employer!,
  keptAt: ago(10),
};

let jobsNow: JobsSnapshot = BUNDLED_JOBS;

/** The jobs record as one refresh left it. */
function record({
  jobs = [],
  run,
  spans,
  others = [],
  job = posting,
}: {
  jobs?: PublishedJob[];
  run: Partial<JobSourceRun> | null;
  spans: Array<{ listedAt: string; removedAt: string | null }>;
  /** Spans of another posting at the same source. */
  others?: Array<{ listedAt: string; removedAt: string | null }>;
  job?: PublishedJob;
}) {
  const base = PUBLISHED_JOBS_SNAPSHOT.sourceRuns.find(
    (each) => each.sourceId === job.sourceId,
  )!;
  jobsNow = jobsWith({
    jobs,
    // Everything the source listed is here unless a test says otherwise.
    sourceRuns: run ? [{ ...base, observed: 9, published: 9, ...run }] : [],
  });
  const row = {
    sourceId: job.sourceId,
    employer: job.employer,
    canonicalEmployer: job.canonicalEmployer,
    title: job.title,
    regional: true,
    sector: job.sector,
    workMode: job.workMode,
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
  };
  const recorded: JobHistory["jobs"] = {
    [jobKey(job)]: { ...row, intervals: spans },
  };
  if (others.length) {
    recorded["other"] = { ...row, title: "Another role", intervals: others };
  }
  vi.spyOn(ledger, "jobHistory").mockReturnValue({
    updatedAt: NOW.toISOString(),
    snapshots: [],
    jobs: recorded,
  });
}

const missingOf = (row: KeptListing) =>
  readKept(
    [row],
    (each) => each,
    () => null,
    NOW,
    { jobs: jobsNow, events: bundledEventContext() },
  )[0]?.missing;

afterEach(() => {
  jobsNow = BUNDLED_JOBS;
  vi.restoreAllMocks();
});

describe("a kept job that left the site", () => {
  const left = [{ listedAt: ago(30), removedAt: ago(2) }];
  const byId = { ...kept, jobIds: [jobKey(posting)] };

  it.each([
    ["by its address", kept],
    ["by its id", byId],
  ])("isn't closed when its source stopped answering, %s", (_, row) => {
    record({
      run: { status: "failed", lastSuccessfulAt: ago(8) },
      spans: left,
      others: left,
    });
    expect(missingOf(row)).toEqual({ state: "unchecked", seenAt: ago(8) });
  });

  it.each([
    ["by its address", kept],
    ["by its id", byId],
  ])(
    "is closed, and when, once its source was read without it, %s",
    (_, row) => {
      record({
        run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
        spans: left,
        others: [{ listedAt: ago(30), removedAt: null }],
      });
      expect(missingOf(row)).toEqual({ state: "closed", at: ago(2) });
    },
  );

  it("gives no closing day when it left during an outage and the source came back without it", () => {
    record({
      run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
      spans: left,
      others: [
        { listedAt: ago(30), removedAt: ago(2) },
        { listedAt: ago(1), removedAt: null },
      ],
    });
    expect(missingOf(kept)).toEqual({ state: "closed", at: null });
  });

  it("isn't closed by a partial read, or by a source we stopped reading", () => {
    record({
      run: { status: "partial", lastSuccessfulAt: NOW.toISOString() },
      spans: left,
    });
    expect(missingOf(kept)).toEqual({ state: "unchecked", seenAt: null });
    record({ run: null, spans: left });
    expect(missingOf(kept)).toEqual({ state: "unchecked", seenAt: null });
  });

  it("isn't closed because a board that republishes it dropped it", () => {
    record({
      job: republished,
      run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
      spans: left,
      others: [{ listedAt: ago(30), removedAt: null }],
    });
    expect(
      missingOf({
        ...kept,
        path: `/jobs/${jobSlug(republished)}`,
        title: republished.title!,
        organization: republished.employer!,
      }),
    ).toEqual({ state: "unchecked", seenAt: null });
  });

  it("isn't closed while its source lists jobs we leave out, such as one moved out of town", () => {
    record({
      run: {
        status: "healthy",
        lastSuccessfulAt: NOW.toISOString(),
        observed: 10,
        published: 9,
      },
      spans: left,
      others: [{ listedAt: ago(30), removedAt: null }],
    });
    expect(missingOf(kept)).toEqual({ state: "unchecked", seenAt: null });
  });

  it("isn't closed when the whole record is too old to show it", () => {
    record({
      jobs: [{ ...posting, checkedAt: ago(20) }],
      run: { status: "healthy", lastSuccessfulAt: ago(20) },
      spans: [{ listedAt: ago(30), removedAt: null }],
    });
    expect(missingOf(kept)).toEqual({ state: "unchecked", seenAt: ago(20) });
  });

  it("isn't closed because we couldn't read the deadline its employer wrote", () => {
    record({
      jobs: [{ ...posting, deadline: "when the role is filled, or later" }],
      run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
      spans: [{ listedAt: ago(30), removedAt: null }],
    });
    expect(missingOf(kept)).toMatchObject({ state: "unchecked" });
  });

  it("isn't closed because an older posting of the same name was", () => {
    record({
      run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
      spans: [{ listedAt: ago(90), removedAt: ago(60) }],
    });
    expect(missingOf(kept)).toMatchObject({ state: "unchecked" });
  });

  it("a hiring employer is closed only when every role it had is", () => {
    const org = { ...kept, path: null };
    record({
      run: { status: "healthy", lastSuccessfulAt: NOW.toISOString() },
      spans: left,
    });
    expect(missingOf({ ...org, jobIds: [jobKey(posting)] })).toMatchObject({
      state: "closed",
    });
    expect(
      missingOf({ ...org, jobIds: [jobKey(posting), "never-recorded"] }),
    ).toMatchObject({ state: "unchecked" });
  });
});

it("a source coming back after an outage is no repost; coming back after a real closing is", () => {
  const spans = [
    { listedAt: ago(30), removedAt: ago(8) },
    { listedAt: ago(3), removedAt: null },
  ];
  record({ run: { status: "healthy" }, spans, others: spans });
  expect(jobSpans(jobKey(posting))).toEqual([
    { listedAt: ago(30), removedAt: null },
  ]);
  record({
    run: { status: "healthy" },
    spans,
    others: [{ listedAt: ago(30), removedAt: null }],
  });
  expect(jobSpans(jobKey(posting))).toEqual(spans);
});

it("a board listing a posting again after dropping it is no repost", () => {
  record({
    job: republished,
    run: { status: "healthy" },
    spans: [
      { listedAt: ago(30), removedAt: ago(8) },
      { listedAt: ago(3), removedAt: null },
    ],
    others: [{ listedAt: ago(30), removedAt: null }],
  });
  expect(jobSpans(jobKey(republished))).toEqual([
    { listedAt: ago(30), removedAt: null },
  ]);
});

it("leaves out whoever asked to be, before reading anything else of them", () => {
  const row = (title: string, organization: string): KeptListing => ({
    path: "/events/night",
    title,
    organization,
    keptAt: ago(1),
  });
  const read = readKept(
    [
      row("Night", "Floe"),
      row("Night", "Hosted by Floe"),
      row("Floe", "3 open roles"),
      row("Night", "Hosted by Northland"),
    ],
    (each) => each,
    (each) => each,
    NOW,
    { jobs: jobsNow, events: bundledEventContext() },
  );
  expect(read.map(({ row: { organization } }) => organization)).toEqual([
    "Hosted by Northland",
  ]);
});

it("a program is closed once the deadline its page states has passed", () => {
  const program = listOpenFunding("2026-12-01").find(
    ({ status }) => status === "deadline",
  )!;
  const { path, title, organization } = fundingItem(program);
  const row = { path, title, organization, keptAt: "2026-12-01T12:00:00Z" };
  const after = new Date(Date.parse(`${program.deadline}T12:00:00Z`) + 3 * DAY);
  const [read] = readKept(
    [row, { ...row, path: "/funding/never-listed" }],
    (each) => each,
    () => null,
    after,
    { jobs: jobsNow, events: bundledEventContext() },
  );
  expect(read?.missing).toEqual({ state: "closed", at: null });
  expect(missingOf({ ...row, path: "/funding/never-listed" })).toEqual({
    state: "unchecked",
    seenAt: null,
  });
});

it("carries the day a program opens", () => {
  const upcoming = listOpenFunding("2026-12-24").find(
    ({ status, opensAt }) => status === "upcoming" && opensAt,
  );
  expect(upcoming).toBeDefined();
  expect(fundingItem(upcoming!)).toMatchObject({
    date: upcoming!.deadline,
    opensAt: upcoming!.opensAt,
  });
  expect(aheadDay(fundingItem(upcoming!))).toBe(upcoming!.opensAt);
});

it("finds a job at the address it had before its employer reworded the title", async () => {
  const renamed = { ...posting, title: "A reworded title" };
  record({ jobs: [renamed], run: { status: "healthy" }, spans: [] });
  vi.spyOn(loader, "readJobsSnapshot").mockResolvedValue(jobsNow);
  const found = await resolveListing([kept.path!], NOW);
  expect(found.get(kept.path!)).toMatchObject({ title: "A reworded title" });
});
