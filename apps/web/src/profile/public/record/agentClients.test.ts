import { describe, expect, it } from "vitest";

import {
  agentClients,
  cursorInstallLink,
  vscodeInstallLink,
} from "./agentClients";

const url = "https://buffaloprojects.com/api/agent/mcp";

describe("agent install links", () => {
  it("gives Cursor its mcp.json entry, base64, under the name buffalo", () => {
    const link = new URL(cursorInstallLink(url));
    expect(link.protocol).toBe("cursor:");
    expect(link.searchParams.get("name")).toBe("buffalo");
    const config = JSON.parse(atob(link.searchParams.get("config") ?? ""));
    expect(config).toEqual({ url });
  });

  it("gives VS Code an http server to review before it is added", () => {
    const link = vscodeInstallLink(url);
    expect(link.startsWith("vscode:mcp/install?")).toBe(true);
    const config = JSON.parse(
      decodeURIComponent(link.slice("vscode:mcp/install?".length)),
    );
    expect(config).toEqual({ name: "buffalo", type: "http", url });
  });

  it("keeps a line to paste beside every one-click link", () => {
    for (const client of agentClients(url)) {
      if (client.install) {
        expect(client.code).toBeTruthy();
      }
    }
  });
});
