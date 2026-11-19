import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import BuilderNotFound from "../not-found";

afterEach(() => {
  // The suite's setup opens public profiles; put that back.
  process.env["PUBLIC_PROFILES_OPEN"] = "true";
});

describe("builder page while public profiles are closed", () => {
  it("says profiles are being rebuilt instead of a bare 404", () => {
    process.env["PUBLIC_PROFILES_OPEN"] = "false";
    render(<BuilderNotFound />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Builder profiles are being rebuilt.",
      }),
    ).toBeVisible();
  });
});
