import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OwnerStudy } from "./OwnerStudy";

import type { PublicMapItem } from "@/map/types";

const organization: PublicMapItem = {
  id: "organization:test",
  kind: "job",
  title: "Test organization",
  organization: "Test organization",
  summary: "Original source summary",
  locationLabel: "Buffalo",
  facts: [],
  sourceName: "Test publisher",
  sourceUrl: null,
  detailPath: null,
  image: null,
  markerImage: null,
  date: null,
  freshnessLabel: "Test snapshot",
  geometry: null,
  openings: [],
};

describe("Organization owner layout study", () => {
  it("retains the draft across denied access and failed publication, then permits review and retry", () => {
    render(
      <OwnerStudy
        organization={organization}
        direction="map"
        onBack={() => {
          /* No navigation in this state test. */
        }}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Our revised introduction" },
    });
    fireEvent.click(screen.getByText("Test access and recovery"));
    fireEvent.click(
      screen.getByRole("button", { name: "Show access pending" }),
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Access needs approval")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Restore editing access" }),
    );
    expect(screen.getByRole("textbox")).toHaveValue("Our revised introduction");
    fireEvent.click(
      screen.getByRole("button", { name: "Make next publish fail" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Preview changes/ }));
    fireEvent.click(screen.getByRole("button", { name: "Publish in preview" }));
    expect(screen.getByRole("textbox")).toHaveValue("Our revised introduction");
    expect(screen.getByRole("status")).toHaveTextContent("Could not publish");
    expect(screen.getByRole("status")).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: /Review and retry/ }));
    fireEvent.click(screen.getByRole("button", { name: "Publish in preview" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Published in this preview only",
    );
    expect(organization.summary).toBe("Original source summary");
  });

  it("requires text before preview and uses a separate preview step in the directory direction", () => {
    render(
      <OwnerStudy
        organization={organization}
        direction="directory"
        onBack={() => {
          /* No navigation in this state test. */
        }}
      />,
    );
    expect(screen.queryByText("Public preview")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " " } });
    expect(
      screen.getByRole("button", { name: /Preview changes/ }),
    ).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "A useful introduction" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Preview changes/ }));
    expect(screen.getByText("A useful introduction")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
