import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";

import { Checkbox } from "./Checkbox";
import { Plate, plateClassName } from "./Plate";
import { Skeleton } from "./Skeleton";
import { StatusWord } from "./StatusWord";
import { Tag, tagVariants } from "./Tag";

describe("surface primitive contracts", () => {
  it("keeps a removable tag's remove control tag-sized", () => {
    render(<Tag onRemove={() => {}}>Rust</Tag>);
    const remove = screen.getByRole("button", { name: "Remove" });
    expect(remove).toHaveClass("p-0.5");
    expect(remove).not.toHaveClass("p-6");
  });

  it("passes native refs and caller classes through plate and tag roots", () => {
    const plate = createRef<HTMLDivElement>();
    const section = createRef<HTMLElement>();
    const tag = createRef<HTMLSpanElement>();
    render(
      <>
        <Plate ref={plate} className="caller-plate">
          Plate
        </Plate>
        <Plate as="section" ref={section} className="caller-panel">
          Panel
        </Plate>
        <Tag ref={tag} className="caller-tag">
          Label
        </Tag>
      </>,
    );
    expect(plate.current).toBe(screen.getByText("Plate"));
    expect(section.current).toBe(screen.getByText("Panel"));
    expect(section.current?.tagName).toBe("SECTION");
    expect(tag.current).toBe(screen.getByText("Label"));
    expect(plate.current).toHaveClass("caller-plate");
    expect(section.current).toHaveClass("caller-panel");
    expect(tag.current).toHaveClass("caller-tag");
  });

  it("maps each plate elevation role to its material", () => {
    render(
      <>
        <Plate>Plane</Plate>
        <Plate variant="raised">Raised</Plate>
        <Plate variant="selected">Chosen</Plate>
        <Plate variant="floating">Sheet</Plate>
      </>,
    );
    expect(screen.getByText("Plane")).toHaveClass("ui-surface");
    expect(screen.getByText("Raised")).toHaveClass(
      "ui-surface",
      "ui-surface-raised",
    );
    expect(screen.getByText("Chosen")).toHaveClass("ui-surface-selected");
    const sheet = screen.getByText("Sheet");
    expect(sheet).toHaveClass("ui-plate-floating");
    expect(sheet).not.toHaveClass("ui-surface");
    // Its geometry is fixed, so it carries no padding or radius state.
    expect(sheet).not.toHaveAttribute("data-padding");
    expect(plateClassName({ variant: "raised" })).toBe(
      "ui-surface ui-surface-raised",
    );
  });

  it("gives every tag tone the one tag recipe", () => {
    render(
      <>
        <Tag>Shown</Tag>
        <Tag tone="muted">Quiet</Tag>
        <Tag tone="danger">Suspended</Tag>
        <Tag tone="muted" fill="bare">
          Bare
        </Tag>
      </>,
    );
    expect(screen.getByText("Shown")).toHaveAttribute("data-slot", "tag");
    expect(screen.getByText("Quiet")).toHaveClass("ui-tag", "ui-tag-muted");
    expect(screen.getByText("Suspended")).toHaveClass(
      "ui-tag",
      "ui-tone-danger",
    );
    expect(screen.getByText("Bare")).toHaveClass("ui-tag-bare");
    expect(tagVariants({ tone: "muted", size: "md" })).toBe(
      "ui-tag ui-tag-muted ui-size-sm",
    );
  });

  it("exposes stable slots and variant state for styling", () => {
    render(
      <>
        <Plate variant="success" padding="sm" radius="md">
          Evidence
        </Plate>
        <Plate variant="raised" padding="md" radius="lg">
          Inspector
        </Plate>
        <Skeleton variant="row" />
        <StatusWord status="building" />
      </>,
    );

    expect(screen.getByText("Evidence")).toHaveAttribute(
      "data-variant",
      "success",
    );
    expect(screen.getByText("Evidence")).toHaveAttribute("data-padding", "sm");
    expect(screen.getByText("Inspector")).toHaveAttribute("data-slot", "plate");
    expect(document.querySelector('[data-slot="skeleton"]')).toHaveAttribute(
      "data-variant",
      "row",
    );
    expect(screen.getByText("Building")).toHaveAttribute(
      "data-status",
      "building",
    );
  });

  it("keeps source identity outside the tag artwork contract", () => {
    render(<Tag logo="github">GitHub</Tag>);

    const badge = screen.getByText("GitHub");
    expect(badge).toHaveAttribute("data-slot", "tag");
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
