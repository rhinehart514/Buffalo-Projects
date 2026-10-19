import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import MethodologyPage from "./page";

import { COVERAGE_LOG } from "@/jobs/coverageLog";
import { REMOTE_US_LABEL } from "@/jobs/publicIndex";

describe("jobs methodology coverage", () => {
  it("states the coverage universe, the remote label, and every logged change", () => {
    render(<MethodologyPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Which jobs we cover" }),
    ).toBeVisible();
    expect(
      screen.getByText(/coverage universe is our employer source list/u),
    ).toBeVisible();
    expect(screen.getByText(REMOTE_US_LABEL)).toBeVisible();
    for (const entry of COVERAGE_LOG) {
      expect(screen.getByText(entry.change, { exact: false })).toBeVisible();
    }
  });
});
