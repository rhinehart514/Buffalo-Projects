import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OrganizationIndex } from "./OrganizationIndex";
import { metadata } from "./page";

describe("OrganizationsPage", () => {
  it("routes published Organizations without inventing observation dates", () => {
    render(
      <OrganizationIndex
        organizations={[
          {
            identityState: "reviewed",
            name: "ARCA",
            slug: "arca",
            jobCount: 0,
            eventCount: 0,
            location: null,
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /^ARCA/i })).toHaveAttribute(
      "href",
      "/organizations/arca",
    );
    expect(screen.getByText("1 Organization")).toBeVisible();
    expect(screen.queryByText(/Observed/)).not.toBeInTheDocument();
  });

  it("publishes canonical metadata", () => {
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/organizations",
    });
  });
});
