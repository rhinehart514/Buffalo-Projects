import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";

import { Badge } from "./Badge";
import { Card } from "./Card";
import { Checkbox } from "./Checkbox";
import { Skeleton } from "./Skeleton";
import { StatusWord } from "./StatusWord";
import { Surface } from "./Surface";

describe("surface primitive contracts", () => {
  it("passes native refs and caller classes through distinct surface roots", () => {
    const card = createRef<HTMLDivElement>();
    const surface = createRef<HTMLElement>();
    const badge = createRef<HTMLSpanElement>();
    render(
      <>
        <Card ref={card} className="caller-card">
          Card
        </Card>
        <Surface as="section" ref={surface} className="caller-panel">
          Panel
        </Surface>
        <Badge ref={badge} className="caller-badge">
          Label
        </Badge>
      </>,
    );
    expect(card.current).toBe(screen.getByText("Card"));
    expect(surface.current).toBe(screen.getByText("Panel"));
    expect(badge.current).toBe(screen.getByText("Label"));
    expect(card.current).toHaveClass("caller-card");
    expect(surface.current).toHaveClass("caller-panel");
    expect(badge.current).toHaveClass("caller-badge");
  });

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
        <StatusWord status="building" />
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
    expect(screen.getByText("Building")).toHaveAttribute(
      "data-status",
      "building",
    );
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
