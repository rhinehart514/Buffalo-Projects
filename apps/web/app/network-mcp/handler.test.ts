import { describe, expect, it, vi } from "vitest";
import {
  handleNetworkMcpRequest,
  unavailableMetadataResponse,
  type NetworkMcpRouteDependencies,
} from "./handler";

const resource = "https://buffaloprojects.com/network-mcp";
const metadata =
  "https://buffaloprojects.com/.well-known/oauth-protected-resource/network-mcp";

function request(method = "POST", token?: string): Request {
  const headers = new Headers({
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
  });
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return new Request(resource, {
    method,
    headers,
    body:
      method === "POST"
        ? JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: {
              protocolVersion: "2025-11-25",
              capabilities: {},
              clientInfo: { name: "route-test", version: "1.0.0" },
            },
          })
        : undefined,
  });
}

function dependencies(): NetworkMcpRouteDependencies {
  return { enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }) };
}
describe("/network-mcp closed boundary", () => {
  it.each(["GET", "POST", "DELETE"])("keeps %s unavailable", async (method) => {
    const response = await handleNetworkMcpRequest(
      request(method),
      dependencies(),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "oauth_unavailable",
      message:
        "The authenticated network MCP is not configured on this installation.",
    });
    expect(response.headers.get("www-authenticate")).toContain(metadata);
  });
  it("uses request identity for the pre-authentication quota", async () => {
    const deps = dependencies();
    const incoming = request();
    await handleNetworkMcpRequest(incoming, deps);
    expect(deps.enforceRateLimit).toHaveBeenCalledWith(incoming);
  });
  it("preserves preflight and unavailable metadata", async () => {
    expect(
      (await handleNetworkMcpRequest(request("OPTIONS"), dependencies()))
        .status,
    ).toBe(204);
    const response = unavailableMetadataResponse(request());
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.json()).toEqual({
      error: "oauth_unavailable",
      message:
        "OAuth protected-resource metadata is unavailable until an authorization server is configured.",
      resource,
    });
  });
});
