import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { JobsEditionReport } from "./JobsEditionReport";

import {
  AUGUST_2026_JOBS_EDITION,
  SEPTEMBER_2026_JOBS_EDITION,
} from "@/reports/editions";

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
      screen.getByRole("link", { name: /Download all 1004 rows/u }),
    ).toHaveAttribute("href", "/reports/buffalo-jobs-september-2026.csv");
  });

  it("adds no scope note to the August edition", () => {
    render(<JobsEditionReport edition={AUGUST_2026_JOBS_EDITION} />);
    expect(
      screen.queryByRole("region", { name: "Scope of this edition" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Corrections")).toBeInTheDocument();
  });
});
