import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { JobsEditionReport } from "./JobsEditionReport";

import {
  findJobsEdition,
  incomparablePreviousEdition,
} from "@/reports/editions";

const AUGUST_2026_JOBS_EDITION = findJobsEdition("2026-08")!;
const SEPTEMBER_2026_JOBS_EDITION = findJobsEdition("2026-09")!;

describe("JobsEditionReport", () => {
  it("states the September edition's exclusions and that it is not a trend", () => {
    render(
      <JobsEditionReport
        edition={SEPTEMBER_2026_JOBS_EDITION}
        notComparableWith={AUGUST_2026_JOBS_EDITION}
      />,
    );
    const scope = screen.getByRole("region", {
      name: "Scope of this edition",
    });
    expect(scope).toHaveTextContent(
      "Not comparable with the August 2026 edition.",
    );
    expect(scope).toHaveTextContent("286 from University at Buffalo");
    expect(scope).toHaveTextContent("63 from SUNY Buffalo State University");
    expect(scope).toHaveTextContent("robots.txt");
    expect(
      screen.getByText(/postings from the other sources were collected/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Download all 1,004 rows/u }),
    ).toHaveAttribute("href", "/reports/buffalo-jobs-september-2026.csv");
  });

  it("warns against a trend whenever the earlier edition read other sources", () => {
    expect(incomparablePreviousEdition(SEPTEMBER_2026_JOBS_EDITION)).toBe(
      AUGUST_2026_JOBS_EDITION,
    );
    expect(incomparablePreviousEdition(AUGUST_2026_JOBS_EDITION)).toBeNull();
  });

  it("drops the pay trend against editions that counted pay another way", () => {
    const november = findJobsEdition("2026-11")!;
    const { container } = render(
      <JobsEditionReport
        edition={{
          ...november,
          edition: "2026-12",
          monthLabel: "December 2026",
          payBasis: "employer-stated",
        }}
      />,
    );
    expect(container).toHaveTextContent(
      "its share does not compare with November 2026",
    );
    expect(container).not.toHaveTextContent(/from 41\.4%/u);
    const chart = screen.getByRole("table", {
      name: "Listings with published pay by edition",
    });
    expect(within(chart).getAllByRole("row")).toHaveLength(1);
    expect(
      screen.getByText(/counted only pay from the hiring system/u),
    ).toBeInTheDocument();
  });

  it("points the newest edition's address at itself", () => {
    const { container } = render(
      <JobsEditionReport edition={SEPTEMBER_2026_JOBS_EDITION} latest />,
    );
    const schema = container.querySelector(
      'script[type="application/ld+json"]',
    )?.textContent;
    expect(schema).toContain(
      'https://buffaloprojects.com/reports/buffalo-jobs"',
    );
    expect(schema).not.toContain("/reports/buffalo-jobs/2026-09");
  });

  it("adds no scope note to the August edition", () => {
    render(<JobsEditionReport edition={AUGUST_2026_JOBS_EDITION} />);
    expect(
      screen.queryByRole("region", { name: "Scope of this edition" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Corrections")).toBeInTheDocument();
  });
});
