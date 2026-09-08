import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SpaceDirectory } from "./SpaceDirectory";

import { compileSpaceManagementPreview } from "@/spaces/projections";
import { spaceRecordFixture } from "@/spaces/testFixtures";

const space = compileSpaceManagementPreview(
  spaceRecordFixture({
    lifecycle: "active",
    cohortRequests: "closed",
    publicCapabilities: [
      { id: "printing", name: "Printing", description: "Make a prototype" },
    ],
  }),
  {
    place: { id: "place:one", label: "Allentown" },
    resolveOrganization: (id) => ({ id, name: "Operator" }),
  },
);

describe("Space directory", () => {
  it("searches published capabilities and respects request status", () => {
    if (!space) {
      throw new Error("Fixture should produce a projection");
    }
    render(<SpaceDirectory spaces={[space]} />);
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "prototype" },
    });
    expect(
      screen.getByRole("heading", { name: space.displayName }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Accepting group requests" }),
    );
    expect(
      screen.getByRole("heading", { name: "No Spaces match these filters." }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(
      screen.getByRole("heading", { name: space.displayName }),
    ).toBeVisible();
  });
});
