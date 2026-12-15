import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AddSteps } from "../AddSteps";

describe("AddSteps", () => {
  it("gives everyone the one address and has them sign in, since every call needs an account", () => {
    render(<AddSteps />);

    expect(screen.getByText("https://buffaloprojects.com/mcp")).toBeVisible();
    expect(
      screen.getByText(/^Choose sign in when ChatGPT asks/u),
    ).toBeVisible();
    expect(screen.queryByText(/authentication off/iu)).toBeNull();
    expect(screen.getByText(/your own projects/u)).toBeVisible();
  });
});
