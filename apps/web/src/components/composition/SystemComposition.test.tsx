import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Frame } from "./SystemComposition";

describe("system composition contracts", () => {
  it("exposes the frame as the primary composition region", () => {
    render(<Frame aria-label="Primary result">Result</Frame>);

    expect(
      screen.getByRole("region", { name: "Primary result" }),
    ).toHaveAttribute("data-slot", "system-frame");
  });
});
