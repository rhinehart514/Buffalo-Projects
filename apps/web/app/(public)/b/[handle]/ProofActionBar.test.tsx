import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProofActionBar } from "./ProofActionBar";

describe("ProofActionBar", () => {
  it("renders the public share actions inside the hero material layer", () => {
    const { container } = render(
      <ProofActionBar
        name="Jordan"
        profileUrl="https://buffaloprojects.com/b/jordan"
        contactLink={null}
        handle="jordan"
        density="hero"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Copy profile link" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show QR code" }),
    ).toBeInTheDocument();
    expect(container.querySelector(".sticky.bottom-4")).toBeInTheDocument();
  }, 30_000);
});
