import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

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

describe("JobsScreen", () => {
  it("makes the matching count primary and updates it with search", async () => {
    const user = userEvent.setup();
    render(<JobsScreen jobs={jobs} coverage={coverage} />);

    expect(screen.getByLabelText("3 openings available")).toBeInTheDocument();
    expect(screen.getByLabelText("Showing 3 of 3 openings")).toBeVisible();

    await user.type(
      screen.getByRole("searchbox", { name: "Search openings" }),
      "nurse",
    );

    expect(screen.getByLabelText("1 opening match")).toBeInTheDocument();
    expect(screen.getByText("Registered Nurse")).toBeVisible();
    expect(screen.queryByText("Software Engineer")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByLabelText("3 openings available")).toBeInTheDocument();
  });

  it("uses owned dropdowns with useful option counts", async () => {
    const user = userEvent.setup();
    render(<JobsScreen jobs={jobs} coverage={coverage} />);

    const sector = screen.getByRole("combobox", { name: "Sector" });
    expect(sector).toHaveTextContent("All sectors · 3");

    await user.click(sector);
    await user.click(
      await screen.findByRole("option", { name: "Healthcare · 1" }),
    );

    expect(screen.getByLabelText("1 opening match")).toBeInTheDocument();
    expect(screen.getByText("Registered Nurse")).toBeVisible();
    expect(
      screen.queryByText("Technical Support Specialist"),
    ).not.toBeInTheDocument();
  });
});
