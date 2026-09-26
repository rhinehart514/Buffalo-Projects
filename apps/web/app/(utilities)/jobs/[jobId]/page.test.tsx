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
    });
  });
});
