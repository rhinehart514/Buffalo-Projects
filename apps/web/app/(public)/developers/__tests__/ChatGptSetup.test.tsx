import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChatGptSetup } from "../ChatGptSetup";

describe("ChatGptSetup", () => {
  it("gives everyone the one address and has them sign in, since every call needs an account", () => {
    render(<ChatGptSetup />);

    expect(screen.getByText("https://buffaloprojects.com/mcp")).toBeVisible();
    expect(
      screen.getByText(/^Choose sign in when ChatGPT asks/u),
    ).toBeVisible();
    expect(screen.queryByText(/authentication off/iu)).toBeNull();
    expect(screen.getByText(/your own projects/u)).toBeVisible();
  });
});
