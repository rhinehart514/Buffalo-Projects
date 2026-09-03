import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import OrganizationsPage, { metadata } from "./page";

describe("OrganizationsPage", () => {
  it("routes source-backed Organizations to their public records", () => {
    render(<OrganizationsPage />);

    expect(
      screen.getByRole("heading", { name: "Who is shaping current work." }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /^ARCA/i })).toHaveAttribute(
      "href",
      "/organizations/arca",
    );
    expect(screen.getByText(/[0-9,]+ Organizations/)).toBeVisible();
  });

  it("publishes canonical metadata", () => {
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/organizations",
    });
  });
});
