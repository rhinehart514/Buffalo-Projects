import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createBuffaloHttpRequestListener } from "./http";

const servers: Server[] = [];

async function listen(server: Server): Promise<string> {
  servers.push(server);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Test server did not bind.");
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map(
        (server) =>
          new Promise<void>((resolve) => server.close(() => resolve())),
      ),
  );
});

describe("standalone MCP HTTP boundary", () => {
  it("logs an internal failure without exposing its message to the client", async () => {
    const internalFailure = new Error(
      "private upstream response, collection name, and bearer detail",
    );
    const logError = vi.fn();
    const server = createServer(
      createBuffaloHttpRequestListener({
        handleMcp: async () => {
          throw internalFailure;
        },
        logError,
      }),
    );
    const origin = await listen(server);

    const response = await fetch(`${origin}/mcp`, {
      method: "POST",
      headers: { authorization: "Bearer bp_test" },
      body: JSON.stringify({ jsonrpc: "2.0", method: "initialize", id: 1 }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      jsonrpc: "2.0",
      error: { code: -32603, message: "MCP request failed." },
      id: null,
    });
    expect(JSON.stringify(body)).not.toContain("private upstream");
    expect(logError).toHaveBeenCalledWith(
      "Standalone MCP request failed:",
      internalFailure,
    );
  });
});
