import { describe, expect, it, vi } from "vitest";

import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { PublicNetworkMcpReader } from "@/networkMcp";

import {
  handleNetworkMcpRequest,
  networkMcpMetadataResponse,
  type NetworkMcpRouteDependencies,
} from "./handler";

const resource = "https://buffaloprojects.com/network-mcp";
const metadata =
  "https://buffaloprojects.com/.well-known/oauth-protected-resource/network-mcp";

const publicReader = {} as PublicNetworkMcpReader;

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

function authInfo(overrides: Partial<AuthInfo> = {}): AuthInfo {
  return {
    token: "provider-token",
    clientId: "client-1",
    scopes: ["organizations:read"],
    resource: new URL(resource),
    expiresAt: Math.floor(Date.now() / 1_000) + 300,
    extra: { subject: "person-1" },
    ...overrides,
  };
}

function dependencies(
  adapter: NetworkMcpRouteDependencies["oauthAdapter"],
  createServer: NetworkMcpRouteDependencies["createServer"] = () =>
    new McpServer({ name: "test-network", version: "0.1.0" }),
): NetworkMcpRouteDependencies {
  return {
    enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
    oauthAdapter: adapter,
    createServer,
    createPublicReader: () => publicReader,
  };
}

describe("/network-mcp auth boundary", () => {
  it("fails closed when no OAuth provider is configured", async () => {
    const response = await handleNetworkMcpRequest(
      request(),
      dependencies(null),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error).toBe("oauth_unavailable");
    expect(response.headers.get("www-authenticate")).toContain(metadata);
  });

  it("uses the request identity for the pre-authentication quota", async () => {
    const deps = dependencies(null);
    const incoming = request();
    await handleNetworkMcpRequest(incoming, deps);
    expect(deps.enforceRateLimit).toHaveBeenCalledWith(incoming);
  });

  it("creates a fresh public reader for each authenticated request", async () => {
    const deps = dependencies({
      authorizationServer: "https://issuer.example",
      verifyAccessToken: vi.fn().mockResolvedValue(authInfo()),
    });
    const createPublicReader = vi.fn(() => publicReader);
    await handleNetworkMcpRequest(request("POST", "token"), {
      ...deps,
      createPublicReader,
    });
    await handleNetworkMcpRequest(request("POST", "token"), {
      ...deps,
      createPublicReader,
    });
    expect(createPublicReader).toHaveBeenCalledTimes(2);
  });

  it("requires a Bearer token when an OAuth provider is configured", async () => {
    const response = await handleNetworkMcpRequest(
      request(),
      dependencies({
        authorizationServer: "https://issuer.example",
        verifyAccessToken: vi.fn(),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe("invalid_token");
  });

  it("rejects a verified token issued for another exact resource", async () => {
    const verifyAccessToken = vi.fn().mockResolvedValue(
      authInfo({
        resource: new URL("https://buffaloprojects.com/other-mcp"),
      }),
    );
    const response = await handleNetworkMcpRequest(
      request("POST", "raw-provider-token"),
      dependencies({
        authorizationServer: "https://issuer.example",
        verifyAccessToken,
      }),
    );

    expect(response.status).toBe(401);
    expect(verifyAccessToken).toHaveBeenCalledWith("raw-provider-token");
  });

  it("passes only a sanitized principal into the MCP server", async () => {
    let factoryInput:
      | Parameters<NetworkMcpRouteDependencies["createServer"]>[0]
      | null = null;
    const verifyAccessToken = vi.fn().mockResolvedValue(authInfo());
    const response = await handleNetworkMcpRequest(
      request("POST", "raw-provider-token"),
      dependencies(
        {
          authorizationServer: "https://issuer.example",
          verifyAccessToken,
        },
        (input) => {
          factoryInput = input;
          return new McpServer({ name: "test-network", version: "0.1.0" });
        },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.serverInfo.name).toBe("test-network");
    expect(factoryInput).not.toBeNull();
    const principal = factoryInput!.resolvePrincipal({
      ...authInfo(),
      token: "should-not-be-used",
    });
    expect(principal).toEqual({
      subject: "person-1",
      clientId: "client-1",
      scopes: ["organizations:read"],
      resource,
      expiresAt: expect.any(Number),
    });
    expect(JSON.stringify(principal)).not.toContain("should-not-be-used");
  });

  it("publishes metadata only when the adapter has a real issuer", async () => {
    const unavailable = networkMcpMetadataResponse(request(), null);
    expect(unavailable.status).toBe(503);

    const available = networkMcpMetadataResponse(request(), {
      authorizationServer: "https://issuer.example",
      verifyAccessToken: vi.fn(),
    });
    expect(available.status).toBe(200);
    expect(available.headers.get("cache-control")).toBe("public, max-age=300");
    await expect(available.json()).resolves.toMatchObject({
      resource,
      authorization_servers: ["https://issuer.example"],
      bearer_methods_supported: ["header"],
    });
  });
});
