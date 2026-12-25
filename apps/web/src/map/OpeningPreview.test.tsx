import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OpeningPreview } from "./OpeningPreview";
import type { PublicMapOpening } from "@/search/types";

function opening(overrides: Partial<PublicMapOpening>): PublicMapOpening {
  return {
    id: "id",
    title: "Manufacturing Team Member II",
    description: null,
    detailPath: "/jobs/id",
    sourceUrl: null,
    locationLabel: "Alden, NY",
    compensation: null,
    deadline: null,
    freshnessLabel: "Checked today",
    sector: "manufacturing",
    workMode: "onsite",
    employmentType: "full_time",
    annualMinimumPay: null,
    attributes: { workMode: null, degree: null, seniority: null },
    builderFit: null,
    skills: [],
    alwaysHiring: false,
    ...overrides,
  };
}

describe("OpeningPreview", () => {
  it("groups identical requisitions and keeps each detail page a real link", () => {
    render(
      <OpeningPreview
        employer="Integer Holdings"
        openings={[
          opening({ id: "a", detailPath: "/jobs/a", postedAt: "2026-10-01" }),
          opening({
            id: "b",
            detailPath: "/jobs/b",
            postedAt: "2026-10-03",
            compensation: "$19 an hour",
          }),
          opening({
            id: "c",
            detailPath: "/jobs/c",
            title: "Quality Inspector",
          }),
          opening({
            id: "d",
            detailPath: "/jobs/d",
            title: "Machinist",
            alwaysHiring: true,
          }),
        ]}
      />,
    );

    expect(
      screen.getByText("Manufacturing Team Member II, 2 openings"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Opening posted October 1/ }),
    ).toHaveAttribute("href", "/jobs/a");
    expect(
      screen.getByRole("link", { name: /Opening posted October 3/ }),
    ).toHaveTextContent("$19 an hour");
    expect(
      screen.getByRole("link", { name: /Opening posted October 1/ }),
    ).toHaveTextContent("No pay in this listing");
    expect(
      screen.getByRole("link", { name: /Quality Inspector/ }),
    ).toHaveAttribute("href", "/jobs/c");

    const current = screen.getByRole("list", { name: "Current openings" });
    const always = screen.getByRole("list", { name: "Always hiring" });
    expect(screen.getByText("Current openings").nextSibling).toHaveTextContent(
      "3",
    );
    expect(
      within(always).getByRole("link", { name: /Machinist/ }),
    ).toHaveAttribute("href", "/jobs/d");
    expect(current).not.toHaveTextContent("Machinist");
  });

  it("omits the always-hiring group when every posting is fresh", () => {
    render(<OpeningPreview employer="Moog" openings={[opening({})]} />);
    expect(screen.queryByText("Always hiring")).not.toBeInTheDocument();
  });
});
