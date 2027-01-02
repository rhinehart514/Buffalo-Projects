import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AccuracySection } from "./AccuracySection";

import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import type { JobsAccuracyHistory } from "@/reports/jobsAccuracy";

describe("AccuracySection", () => {
  it("shows the latest published check, its errors, and every past week", () => {
    // A new week is published by the refresh, so pin the two this one reads.
    const weeks = JOBS_ACCURACY_HISTORY.weeks.filter(
      ({ week }) => week <= "2026-W44",
    );
    render(<AccuracySection history={{ schemaVersion: 1, weeks }} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Accuracy" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Last check October 26, 2026: 47 of 49 jobs exactly right.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText("Employer states pay; we showed none"),
    ).toBeVisible();
    // Error types with no errors are not listed.
    expect(screen.queryByText("Different title")).not.toBeInTheDocument();
    expect(screen.queryByText("Wrong posted date")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "How the check works" }),
    ).toHaveAttribute("href", "#accuracy-method");
    const table = screen.getByRole("table", { name: "Past checks" });
    expect(
      within(table).getByRole("row", {
        name: /October 16, 2026 29 of 45 exactly right By hand \(baseline\)/,
      }),
    ).toBeVisible();
  });

  it("keeps the last published rate when the newest week was unverifiable", () => {
    const baseline = JOBS_ACCURACY_HISTORY.weeks.find(
      (week) => week.week === "2026-W42",
    );
    if (!baseline) {
      throw new Error("the committed history has no weeks");
    }
    const history: JobsAccuracyHistory = {
      schemaVersion: 1,
      weeks: [
        {
          ...baseline,
          week: "2026-W43",
          checkedOn: "2026-10-19",
          method: "automated",
          status: "unverifiable",
          counts: {
            sampled: 45,
            verified: 30,
            unverifiable: 15,
            exact: 25,
            withError: 5,
          },
          errorRate: null,
          errorTypes: baseline.errorTypes.map((total) => ({
            ...total,
            rate: null,
          })),
        },
        baseline,
      ],
    };
    render(<AccuracySection history={history} />);
    expect(
      screen.getByText(
        "Last check October 16, 2026: 29 of 45 jobs exactly right.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText("No rate: 15 of 45 sources unreadable"),
    ).toBeVisible();
  });

  it("says so before any check is published", () => {
    render(<AccuracySection history={{ schemaVersion: 1, weeks: [] }} />);
    expect(
      screen.getByText("No accuracy check has been published yet."),
    ).toBeVisible();
  });
});
