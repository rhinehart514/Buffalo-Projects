import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./Badge";
import { Card } from "./Card";
import { Checkbox } from "./Checkbox";
import { Skeleton } from "./Skeleton";
import { StatusGlyph } from "./StatusBadge";
import { Surface } from "./Surface";

describe("surface primitive contracts", () => {
  it("exposes stable slots and variant state for styling", () => {
    render(
      <>
        <Card variant="proof" padding="sm" radius="md">
          Evidence
        </Card>
        <Surface variant="raised" padding="md" radius="lg">
          Inspector
        </Surface>
        <Skeleton variant="row" />
        <StatusGlyph status="building" size="sm" />
      </>,
    );

    expect(screen.getByText("Evidence")).toHaveAttribute(
      "data-variant",
      "proof",
    );
    expect(screen.getByText("Inspector")).toHaveAttribute(
      "data-slot",
      "surface",
    );
    expect(document.querySelector('[data-slot="skeleton"]')).toHaveAttribute(
      "data-variant",
      "row",
    );
    expect(
      document.querySelector('[data-slot="status-glyph"]'),
    ).toHaveAttribute("data-status", "building");
  });

  it("keeps source identity outside the badge artwork contract", () => {
    render(<Badge logo="github">GitHub</Badge>);

    const badge = screen.getByText("GitHub");
    expect(badge).toHaveAttribute("data-slot", "badge");
    expect(badge.querySelector('[data-slot="source-mark"]')).toHaveAttribute(
      "data-source",
      "github",
    );
  });

  it("connects checkbox copy through named component slots", () => {
    render(
      <Checkbox label="Keep this result" description="Saved on this device." />,
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "Keep this result",
    });
    expect(checkbox).toHaveAccessibleDescription("Saved on this device.");
    expect(
      checkbox.closest('[data-slot="checkbox-field"]'),
    ).toBeInTheDocument();
  });
});
