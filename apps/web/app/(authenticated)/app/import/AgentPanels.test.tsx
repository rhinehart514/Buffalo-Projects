import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AgentsSection, HandoffBox, type Request } from "./AgentPanels";

function recordingRequest(response: { setupPrompt: string }) {
  const calls: { path: string; init: RequestInit | undefined }[] = [];
  const request: Request = (path, init) => {
    calls.push({ path, init });
    // SAFETY: the component asks this route for exactly { setupPrompt }.
    return Promise.resolve(response as never);
  };
  return { request, calls };
}

describe("AgentsSection", () => {
  it("offers every personal agent and shows how to set one up after connecting", async () => {
    const { request, calls } = recordingRequest({
      setupPrompt:
        "GET https://bp.test/api/project-import/handoffs?status=queued",
    });
    render(<AgentsSection agents={[]} onChange={() => {}} request={request} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Connect an agent" }),
    );
    for (const name of [
      "Claude Code",
      "Claudia",
      "OpenClaw",
      "OpenBot",
      "Dots",
      "Claude Duet",
      "Another agent",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: "Claudia" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Connect Claudia" }),
    );
    expect(
      await screen.findByText(/handoffs\?status=queued/),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe("/api/project-import/personal-agents");
    expect(calls[0]?.init?.body).toBe(JSON.stringify({ agent: "claudia" }));
  });
});

describe("HandoffBox", () => {
  it("queues a fix, then tells you how your machine picks it up", () => {
    const { rerender } = render(
      <HandoffBox
        repo="me/app"
        kind="fix"
        handoffs={[]}
        agents={[]}
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Fix with your agent" }),
    ).toBeInTheDocument();
    rerender(
      <HandoffBox
        repo="me/app"
        kind="fix"
        handoffs={[
          {
            id: "h1",
            repo: "me/app",
            kind: "fix",
            title: "Fix app",
            brief: "# Fix app",
            status: "queued",
            createdAt: "",
          },
        ]}
        agents={[]}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText("Waiting for your agent")).toBeInTheDocument();
    expect(screen.getByText("npx buffalo-projects work")).toBeInTheDocument();
  });
});
