import { describe, expect, it } from "vitest";

import { mcpJsonRpcError } from "../mcp";

describe("MCP JSON-RPC errors", () => {
  it("returns JSON RPC errors with CORS and an explicit status", async () => {
    const response = mcpJsonRpcError(null, -32600, "Invalid Request", 400);
    expect(response.status).toBe(400);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request" },
    });
  });
});
