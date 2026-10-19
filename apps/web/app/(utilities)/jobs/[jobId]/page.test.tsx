import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import JobDetailPage, { generateMetadata, generateStaticParams } from "./page";

import { MAX_JOB_EVIDENCE_AGE_MS } from "@/jobs/activeEvidence";
import { findKnownJob, getKnownJobSlugs, jobSlug } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const SNAPSHOT_AT = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const EXPIRED_AT = new Date(
  SNAPSHOT_AT.getTime() + MAX_JOB_EVIDENCE_AGE_MS + 60 * 60 * 1_000,
);

/** A known opening without a deadline stays routable after its evidence ages. */
function knownOpeningSlug(): string {
  const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
    (candidate) =>
      !candidate.deadline && findKnownJob(jobSlug(candidate), EXPIRED_AT),
  );
  if (!job) {
    throw new Error("Expected a published opening without a deadline");
  }
  return jobSlug(job);
}

afterEach(() => vi.useRealTimers());

describe("Job detail evidence", () => {
  it("prebuilds every safely admitted slug, including aged listings", () => {
    const slug = knownOpeningSlug();
    vi.useFakeTimers();
    vi.setSystemTime(EXPIRED_AT);

    expect(generateStaticParams()).toEqual(
      getKnownJobSlugs(EXPIRED_AT).map((jobId) => ({ jobId })),
    );
    expect(generateStaticParams()).toContainEqual({ jobId: slug });
  });

  it("keeps an aged known route explanatory without an apply action", async () => {
    const slug = knownOpeningSlug();
    const job = findKnownJob(slug, EXPIRED_AT);
    vi.useFakeTimers();
    vi.setSystemTime(EXPIRED_AT);

    render(await JobDetailPage({ params: Promise.resolve({ jobId: slug }) }));

    expect(
      screen.getByRole("heading", { name: job?.title ?? "Job listing" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/cannot currently confirm that this opening/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This listing needs a new source check\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/apply at source/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View current jobs" }),
    ).toHaveAttribute("href", "/jobs");

    await expect(
      generateMetadata({ params: Promise.resolve({ jobId: slug }) }),
    ).resolves.toMatchObject({
      title: `${job?.title ?? "Job listing"} — source check pending`,
      robots: { index: false, follow: true },
    });
  });

  it("renders the full opening while its evidence is current", async () => {
    const slug = knownOpeningSlug();
    const job = findKnownJob(slug, SNAPSHOT_AT);
    vi.useFakeTimers();
    vi.setSystemTime(SNAPSHOT_AT);

    await expect(
      generateMetadata({ params: Promise.resolve({ jobId: slug }) }),
    ).resolves.toMatchObject({
      title: { absolute: expect.stringContaining(job?.title ?? "") },
      description: expect.stringMatching(/ is hiring: /),
    });
  });

  it("shows source proof, pay status, first-seen date and a report option", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        candidate.sourceTier === "canonical-employer" &&
        !candidate.compensation &&
        !candidate.facts.pay &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT),
    );
    if (!job) {
      throw new Error("Expected an employer-sourced opening without pay");
    }
    const slug = jobSlug(job);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    const { container } = render(
      await JobDetailPage({ params: Promise.resolve({ jobId: slug }) }),
    );

    const run = PUBLISHED_JOBS_SNAPSHOT.sourceRuns.find(
      (entry) => entry.sourceId === job.sourceId,
    );
    const summary = container.querySelector("header p:last-of-type");
    if (run?.status === "healthy") {
      expect(summary).toHaveTextContent(/^Still on .+ site as of .+\.$/);
    } else {
      expect(summary).toHaveTextContent(/^Last confirmed /);
    }
    const sourceLink = summary?.querySelector("a");
    expect(sourceLink?.getAttribute("href")).toBe(`/go/job/${slug}?to=source`);
    expect(sourceLink).toHaveAttribute(
      "data-outbound-url",
      job.source.sourceUrl,
    );

    expect(screen.getByText("Pay not posted by employer")).toBeInTheDocument();
    expect(screen.getByText("On Buffalo Projects since")).toBeInTheDocument();
    expect(screen.getByText("Posted by employer")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Something wrong?" }),
    ).toBeInTheDocument();

    const apply = screen.getByRole("link", { name: /Apply at source/ });
    expect(apply).toHaveAttribute("href", `/go/job/${slug}`);
    expect(apply).toHaveAttribute(
      "data-outbound-url",
      job.applicationUrl ?? job.url,
    );

    // JobPosting keeps pointing at this page, never at the counted redirect.
    for (const script of container.querySelectorAll(
      'script[type="application/ld+json"]',
    )) {
      expect(script.textContent).not.toContain("/go/");
    }
  });

  it("reports quoted description pay instead of claiming none", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        !candidate.compensation &&
        candidate.facts.pay &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT),
    );
    if (!job) {
      throw new Error(
        "Expected an opening with pay quoted from its description",
      );
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    expect(
      screen.queryByText("Pay not posted by employer"),
    ).not.toBeInTheDocument();
  });
});
