import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChatGptSetup } from "../ChatGptSetup";

describe("ChatGptSetup", () => {
  it("gives everyone the one address, and says sign-in is for their own projects", () => {
    render(<ChatGptSetup />);

    expect(screen.getByText("https://buffaloprojects.com/mcp")).toBeVisible();
    expect(
      screen.getByText(
        /^If ChatGPT offers sign in, choose it to reach your own projects/u,
      ),
    ).toBeVisible();
    expect(screen.queryByText(/authentication off/iu)).toBeNull();
    expect(
      screen.getByText(/your own projects once you sign in/u),
    ).toBeVisible();
  });
});
