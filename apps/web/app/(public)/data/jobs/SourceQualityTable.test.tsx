import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SourceQualityTable } from "./SourceQualityTable";

import type { SourceScorecard } from "@/reports/sourceScorecard";

const SCORECARD: SourceScorecard = {
  snapshotGeneratedAt: "2026-10-26T11:00:00.000Z",
  definitions: {},
  corpus: {
    postings: 300,
    stated: { pay: 0.9, workMode: 0.48, employmentType: 0.87, postedDate: 1 },
    sources: 3,
    sourcesNotYetAudited: 1,
    postingsFromSourcesNotYetAudited: 0.2,
    latestAudit: { week: "2026-W43", checkedOn: "2026-10-23", errorRate: 0.25 },
    scorecard: "https://buffaloprojects.com/api/jobs/sources",
  },
  sources: [
    {
      sourceId: "big",
      organization: "Big Hospital",
      postings: 180,
      stated: { pay: 1, workMode: 0, employmentType: 1, postedDate: 1 },
      audit: {
        status: "audited",
        week: "2026-W43",
        checkedOn: "2026-10-23",
        sampled: 2,
        verified: 2,
        withError: 1,
        errorRate: 0.5,
      },
    },
    {
      sourceId: "new",
      organization: "New Grocer",
      postings: 60,
      stated: { pay: 0.98, workMode: 0, employmentType: 1, postedDate: 1 },
      audit: { status: "not-yet-audited" },
    },
    {
      sourceId: "base",
      organization: null,
      postings: 60,
      stated: { pay: 0.5, workMode: 1, employmentType: 0.5, postedDate: 1 },
      audit: {
        status: "sampled-totals-only",
        week: "2026-W42",
        checkedOn: "2026-10-16",
        sampled: 1,
      },
    },
  ],
};

describe("SourceQualityTable", () => {
  it("shows every source's shares and says plainly which are not yet audited", () => {
    render(<SourceQualityTable scorecard={SCORECARD} />);
    expect(
      screen.getByText(/1 of 3 sources, with 20% of postings/),
    ).toBeVisible();
    const table = screen.getByRole("table");
    const big = within(table).getByRole("row", { name: /Big Hospital/ });
    expect(within(big).getByText("2026-W43: 1 of 2 wrong")).toBeVisible();
    expect(
      within(table).getByRole("row", { name: /New Grocer/ }),
    ).toHaveTextContent("Not yet audited");
    expect(within(table).getByRole("row", { name: /^base/ })).toHaveTextContent(
      "sampled, no per-source result",
    );
    expect(
      within(table).getByRole("row", { name: /All sources/ }),
    ).toHaveTextContent("2026-W43: 25% with an error");
    expect(
      screen.getByRole("link", { name: "/api/jobs/sources" }),
    ).toHaveAttribute("href", "/api/jobs/sources");
  });
});
