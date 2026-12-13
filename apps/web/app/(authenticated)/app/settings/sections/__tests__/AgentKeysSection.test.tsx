import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AgentKeysSection, type AgentKeysApi } from "../AgentKeysSection";

function fakeApi(
  keys: { id: string; label: string; lastUsedAt: string | null }[],
): AgentKeysApi & { minted: string[][] } {
  const minted: string[][] = [];
  return {
    minted,
    list: vi.fn(async () => keys),
    mint: vi.fn(async (label: string, scopes: readonly string[]) => {
      minted.push([label, ...scopes]);
      keys.push({ id: `k${keys.length}`, label, lastUsedAt: null });
      return "bpk_secret_once";
    }),
    revoke: vi.fn(async (id: string) => {
      keys.splice(
        keys.findIndex((key) => key.id === id),
        1,
      );
    }),
  };
}

describe("AgentKeysSection", () => {
  it("leads with the one address an agent signs in with, copyable, and a line per client", async () => {
    render(<AgentKeysSection api={fakeApi([])} />);
    expect(
      await screen.findByLabelText("Your agent’s address"),
    ).toHaveTextContent("https://buffaloprojects.com/api/agent/mcp");
    expect(screen.getByRole("button", { name: "Copy address" })).toBeVisible();
    for (const client of [
      "Claude",
      "ChatGPT",
      "Claude Code",
      "Cursor",
      "VS Code",
    ]) {
      expect(screen.getByText(client, { selector: "dt" })).toBeVisible();
    }
    expect(
      screen.getByText(/^claude mcp add --transport http buffalo /u),
    ).toBeVisible();
  });

  it("lists each agent's key and when it was last used", async () => {
    render(
      <AgentKeysSection
        api={fakeApi([
          { id: "k1", label: "Claude on my laptop", lastUsedAt: null },
        ])}
      />,
    );
    expect(await screen.findByText("Claude on my laptop")).toBeVisible();
    expect(screen.getByText("Not used yet")).toBeVisible();
  });

  it("adds an agent in place and shows its key once", async () => {
    const user = userEvent.setup();
    const api = fakeApi([]);
    render(<AgentKeysSection api={api} />);
    await user.click(await screen.findByRole("button", { name: "Make a key" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "koda");
    // Work is no longer taken or closed through Buffalo: no such scope to grant.
    expect(screen.queryByRole("checkbox", { name: /close work/u })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add agent" }));
    expect(await screen.findByText("bpk_secret_once")).toBeVisible();
    expect(api.minted).toEqual([["koda", "read", "record"]]);
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() =>
      expect(screen.queryByText("bpk_secret_once")).toBeNull(),
    );
    expect(await screen.findByText("koda")).toBeVisible();
  });
});
