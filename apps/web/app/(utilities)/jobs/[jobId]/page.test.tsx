import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { mockFindComposedJob, mockFindKnownJob, mockGetKnownJobSlugs } =
  vi.hoisted(() => ({
    mockFindComposedJob: vi.fn(),
    mockFindKnownJob: vi.fn(),
    mockGetKnownJobSlugs: vi.fn(),
  }));

vi.mock("@/composition/runtime", () => ({
  findComposedJob: mockFindComposedJob,
}));

vi.mock("@/jobs/publicIndex", () => ({
  employerName: (job: { employer?: string | null }) =>
    job.employer ?? "Official source",
  findKnownJob: mockFindKnownJob,
  getKnownJobSlugs: mockGetKnownJobSlugs,
}));

vi.mock("@/jobs/activeEvidence", () => ({
  isJobEvidenceCurrent: () => false,
}));

import JobDetailPage, { generateMetadata, generateStaticParams } from "./page";

describe("expired Job detail evidence", () => {
  it("prebuilds safely admitted slugs even when their evidence is stale", () => {
    mockGetKnownJobSlugs.mockReturnValue([
      "stale-known-opening",
      "current-known-opening",
    ]);

    expect(generateStaticParams()).toEqual([
      { jobId: "stale-known-opening" },
      { jobId: "current-known-opening" },
    ]);
  });

  it("keeps a safe known route explanatory without an apply action", async () => {
    mockFindComposedJob.mockReturnValue(null);
    mockFindKnownJob.mockReturnValue({
      checkedAt: "2026-08-10T12:00:00.000Z",
      title: "Software Engineer",
      employer: "Moog",
    });

    render(
      await JobDetailPage({
        params: Promise.resolve({ jobId: "known-opening" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "Software Engineer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Moog")).toBeInTheDocument();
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
      generateMetadata({
        params: Promise.resolve({ jobId: "known-opening" }),
      }),
    ).resolves.toMatchObject({
      title: "Software Engineer — source check pending",
      robots: { index: false, follow: true },
    });
  });
});
