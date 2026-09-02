import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Frame, Inset } from "./SystemComposition";

describe("system composition contracts", () => {
  it("keeps the readable inset semantic and polymorphic", () => {
    render(
      <Inset as="section" aria-label="Source-backed explanation">
        Evidence stays beside the claim.
      </Inset>,
    );

    const inset = screen.getByRole("region", {
      name: "Source-backed explanation",
    });
    expect(inset).toHaveAttribute("data-slot", "system-inset");
    expect(inset.tagName).toBe("SECTION");
  });

  it("exposes the frame as the primary composition region", () => {
    render(<Frame aria-label="Primary result">Result</Frame>);

    expect(
      screen.getByRole("region", { name: "Primary result" }),
    ).toHaveAttribute("data-slot", "system-frame");
  });
});
