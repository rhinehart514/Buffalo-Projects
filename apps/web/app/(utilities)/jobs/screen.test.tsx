import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { JobsScreen } from "./screen";
import type { JobsCoverage, JobsLedgerItem } from "./types";

const coverage: JobsCoverage = {
  activePostingCount: 3,
  seedPostingCount: 3,
  sourceReportedPostingCount: 2,
  cachedPostingCount: 0,
  healthySourceCount: 3,
  staleSourceCount: 0,
  quarantinedSourceCount: 0,
  failedSourceCount: 0,
  cacheReadStatus: "healthy",
  readAt: "2026-08-10T12:00:00.000Z",
};

function job(
  id: string,
  title: string,
  sector: string,
  opportunityKind: string,
): JobsLedgerItem {
  return {
    id,
    detailPath: `/jobs/${id}`,
    sourceId: `source-${id}`,
    title,
    employer: `${title} Employer`,
    location: "Buffalo, NY",
    pay: null,
    deadline: null,
    applicationUrl: `https://example.com/jobs/${id}`,
    sourceUrl: "https://example.com/careers",
    sourceName: "Example Employer",
    sourceTier: "canonical-employer",
    sector,
    opportunityKind,
    checkedAt: coverage.readAt,
    image: null,
  };
}

const jobs = [
  job("engineer", "Software Engineer", "technology", "job"),
  job("support", "Technical Support Specialist", "technology", "job"),
  job("nurse", "Registered Nurse", "healthcare", "apprenticeship"),
];

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/jobs",
  useSearchParams: () => new URLSearchParams(),
}));

const filters = { query: "", sector: "all", kind: "all", limit: 24 };
const sectorFacets = [
  { value: "healthcare", count: 1 },
  { value: "technology", count: 2 },
];
const kindFacets = [
  { value: "apprenticeship", count: 1 },
  { value: "job", count: 2 },
];

describe("JobsScreen", () => {
  beforeEach(() => replace.mockClear());

  it("makes the matching count primary and routes search through the server", async () => {
    const user = userEvent.setup();
    render(
      <JobsScreen
        jobs={jobs}
        coverage={coverage}
        filters={filters}
        matchingCount={3}
        totalCount={3}
        sectorFacets={sectorFacets}
        kindFacets={kindFacets}
      />,
    );

    expect(screen.getByLabelText("3 openings available")).toBeInTheDocument();
    expect(screen.getByLabelText("Showing 3 of 3 openings")).toBeVisible();

    await user.type(
      screen.getByRole("searchbox", { name: "Search openings" }),
      "nurse",
    );

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/jobs?q=nurse", { scroll: false }),
    );
  });

  it("uses owned dropdowns with useful option counts", async () => {
    const user = userEvent.setup();
    render(
      <JobsScreen
        jobs={jobs}
        coverage={coverage}
        filters={filters}
        matchingCount={3}
        totalCount={3}
        sectorFacets={sectorFacets}
        kindFacets={kindFacets}
      />,
    );

    const sector = screen.getByRole("combobox", { name: "Sector" });
    expect(sector).toHaveTextContent("All sectors · 3");

    await user.click(sector);
    await user.click(
      await screen.findByRole("option", { name: "Healthcare · 1" }),
    );

    expect(replace).toHaveBeenCalledWith("/jobs?sector=healthcare", {
      scroll: false,
    });
  });
});
