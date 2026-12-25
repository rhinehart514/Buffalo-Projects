import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MapSearchResults } from "./MapSearchResults";
import type {
  OrganizationResult,
  PublicSearchResponse,
} from "@/search/searchContract";

import { NextRouterFrame } from "@/test/NextRouterFrame";

function posting(id: string, title: string, pay: string | null) {
  return {
    id,
    title,
    detailPath: `/jobs/${id}`,
    sourceUrl: "https://example.com/job",
    location: "Buffalo, NY, US",
    pay,
    score: 80,
    relevance: null,
    checks: [],
  };
}

function employer(
  id: string,
  title: string,
  postings: OrganizationResult["postings"],
  matchingOpenings = postings.length,
): OrganizationResult {
  return {
    kind: "organization",
    id,
    title,
    path: `/organizations/${id}`,
    location: "Buffalo, NY, US",
    logo: null,
    score: 80,
    relevance: null,
    totalOpenings: matchingOpenings,
    matchingOpenings,
    postings,
  };
}

const response: PublicSearchResponse = {
  query: "software developer",
  goal: "find",
  layers: ["job"],
  mode: "jev",
  interpretation: "Searching software developer",
  criteria: [],
  filters: {
    goal: "find",
    resultTypes: [],
    words: ["software", "developer"],
    locations: [],
    sectors: [],
    workModes: [],
    employmentTypes: [],
    minimumAnnualPay: null,
    noDegree: false,
    entryLevel: false,
    beginnerFriendly: false,
    excluded: [],
  },
  clarification: null,
  results: [
    employer("job:a", "Lakeside Health", [
      posting("a1", "Software Engineer I", "$70,000–$125,000 a year"),
      posting("a2", "QA Engineer", null),
    ]),
    employer(
      "job:b",
      "Harbor Labs",
      [posting("b1", "Software Developer III", null)],
      4,
    ),
  ],
  relaxations: [],
};

describe("MapSearchResults jobs", () => {
  it("lists one row per role, says pay only where it was posted, and filters to posted pay", async () => {
    const user = userEvent.setup();
    render(
      <NextRouterFrame pathname="/jobs">
        <MapSearchResults
          state={{ status: "ready", query: response.query, response }}
          layers={["job"]}
          selectedId={null}
          onSelect={vi.fn()}
          onClarify={vi.fn()}
          onRemove={vi.fn()}
          onRetry={vi.fn()}
        />
      </NextRouterFrame>,
    );
    const jobs = screen.getByRole("region", { name: "Jobs" });
    expect(within(jobs).getAllByRole("listitem")).toHaveLength(3);
    expect(jobs).not.toHaveTextContent("No pay in this listing");
    expect(jobs).not.toHaveTextContent("Buffalo, NY");
    expect(within(jobs).getByText("$70–125K/yr")).toBeVisible();
    // Matching openings the list leaves out are counted on the employer.
    expect(
      within(jobs).getByRole("button", { name: "Harbor Labs · 3 more" }),
    ).toBeVisible();

    await user.click(within(jobs).getByRole("button", { name: /Posts pay/u }));
    expect(within(jobs).getAllByRole("listitem")).toHaveLength(1);
    expect(
      within(jobs).getByRole("link", { name: "Software Engineer I" }),
    ).toHaveAttribute("href", "/jobs/a1");
  });
});
