import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  BuffaloApplyInstall,
  CLAUDE_INSTALL_COMMAND,
  CODEX_INSTALL_COMMAND,
  STARTER_PROMPT,
} from "./BuffaloApplyInstall";

describe("BuffaloApplyInstall", () => {
  it("offers a real Claude Desktop download and honest host guidance", () => {
    render(<BuffaloApplyInstall />);

    expect(
      screen.getByRole("link", { name: /Download Buffalo Apply/i }),
    ).toHaveAttribute(
      "href",
      "https://github.com/rhinehart514/buffalo-projects-tools/releases/latest/download/buffalo-apply.mcpb",
    );
    expect(screen.getByText(CODEX_INSTALL_COMMAND)).toBeVisible();
    expect(screen.getByText(CLAUDE_INSTALL_COMMAND)).toBeVisible();
    expect(screen.getByText(STARTER_PROMPT)).toBeVisible();
    expect(
      screen.getByText(/ChatGPT web does not load local MCP/i),
    ).toBeVisible();
  });

  it("copies install commands and the starter prompt", async () => {
    const user = userEvent.setup();
    render(<BuffaloApplyInstall />);

    const copyButtons = screen.getAllByRole("button", {
      name: "Copy command",
    });

    await user.click(copyButtons[0]!);
    expect(await navigator.clipboard.readText()).toBe(CODEX_INSTALL_COMMAND);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Codex install copied.",
    );

    await user.click(copyButtons[2]!);
    expect(await navigator.clipboard.readText()).toBe(STARTER_PROMPT);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Starter prompt copied.",
    );
  });
});
