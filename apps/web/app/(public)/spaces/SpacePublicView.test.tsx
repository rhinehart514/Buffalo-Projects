import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SpacePublicView } from "./SpacePublicView";

import { compileSpaceManagementPreview } from "@/spaces/projections";
import { spaceRecordFixture } from "@/spaces/testFixtures";

function preview(lifecycle: "draft" | "active") {
  const value = compileSpaceManagementPreview(
    spaceRecordFixture({
      lifecycle,
      canonicalWebsite: null,
      publicCapabilities: [],
      cohortRequests: "closed",
    }),
    {
      place: { id: "place:one", label: "One place" },
      resolveOrganization: (id) => ({ id, name: "Operator" }),
      links: { request: null },
    },
  );
  if (!value) {
    throw new Error("Fixture must produce an operator preview");
  }
  return value;
}

describe("Space decision composition", () => {
  it("keeps a sparse draft honest without inventing a participation action", () => {
    render(
      <SpacePublicView
        space={preview("draft")}
        connections={{ events: [], operators: [] }}
      />,
    );
    expect(screen.getByText("draft Space")).toBeVisible();
    expect(screen.queryByText("Active Space")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Plan your visit" }),
    ).toBeVisible();
    expect(screen.getByText("Requests closed")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Ask to use this Space" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("No capabilities are published for this Space yet."),
    ).toBeVisible();
    expect(
      screen.getByText("About this Space record").closest("details"),
    ).not.toHaveAttribute("open");
  });
  it("links nowhere into a retired workspace when group requests are open", () => {
    const space = { ...preview("active"), cohortRequests: "open" as const };
    render(
      <SpacePublicView
        space={space}
        connections={{ events: [], operators: [] }}
      />,
    );
    expect(
      screen.queryByRole("link", { name: "Choose your Cohort →" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Operator management →" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Ask to use this Space" }),
    ).not.toBeInTheDocument();
  });
});
