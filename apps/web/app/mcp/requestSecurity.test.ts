// @vitest-environment node

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  assertPublicMcpOrigin,
  publicMcpOrigins,
  boundedPublicMcpRequest,
  PUBLIC_MCP_BODY_LIMIT,
} from "@/lib/http/mcpRequest";
import {
  deletePublicMcpResponse,
  getPublicMcpResponse,
  optionsPublicMcpResponse,
} from "./handler";
import { PRODUCTION_SITE_ORIGINS } from "@/lib/siteOrigin";

function request(body = "{}", headers: HeadersInit = {}) {
  return new Request("https://buffaloprojects.com/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

describe("public MCP request boundaries", () => {
  it("admits the same production origins the Storage bucket CORS lists", () => {
    // SAFETY: cors.json is the checked-in gsutil CORS array; toEqual checks its shape.
    const cors = JSON.parse(
      readFileSync(new URL("../../../../cors.json", import.meta.url), "utf8"),
    ) as { origin: string[] }[];
    expect(cors.map((rule) => rule.origin)).toEqual([
      [...PRODUCTION_SITE_ORIGINS],
    ]);
    expect(publicMcpOrigins()).toEqual(
      expect.arrayContaining([...PRODUCTION_SITE_ORIGINS]),
    );
  });
  it("admits server clients without Origin and the exact public site origin", () => {
    expect(() => assertPublicMcpOrigin(request())).not.toThrow();
    expect(() =>
      assertPublicMcpOrigin(
        request("{}", { Origin: "https://buffaloprojects.com" }),
      ),
    ).not.toThrow();
  });
  it.each([
    "null",
    "https://buffaloprojects.com.evil.invalid",
    "https://evil.invalid",
    "https://buffaloprojects.com/path",
    "https://user:pass@buffaloprojects.com",
  ])("rejects an unapproved Origin: %s", (origin) => {
    expect(() =>
      assertPublicMcpOrigin(request("{}", { Origin: origin })),
    ).toThrow("origin");
    expect(getPublicMcpResponse(request("{}", { Origin: origin })).status).toBe(
      403,
    );
    expect(
      deletePublicMcpResponse(request("{}", { Origin: origin })).status,
    ).toBe(403);
    expect(
      optionsPublicMcpResponse(request("{}", { Origin: origin })).status,
    ).toBe(403);
  });
  it("keeps the existing stateless method contract", () => {
    expect(getPublicMcpResponse().status).toBe(405);
    expect(deletePublicMcpResponse().status).toBe(405);
    expect(optionsPublicMcpResponse().status).toBe(204);
  });
  it("preserves a valid bounded JSON body", async () => {
    const admitted = await boundedPublicMcpRequest(
      request('{"jsonrpc":"2.0","id":1,"method":"tools/list"}'),
    );
    expect(await admitted.json()).toEqual({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    });
  });
  it("bounds streamed bytes as well as declared content length", async () => {
    await expect(
      boundedPublicMcpRequest(request("x".repeat(PUBLIC_MCP_BODY_LIMIT + 1))),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      boundedPublicMcpRequest(
        request("{}", { "Content-Length": String(PUBLIC_MCP_BODY_LIMIT + 1) }),
      ),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      boundedPublicMcpRequest(request("{}", { "Content-Type": "text/plain" })),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      boundedPublicMcpRequest(
        request("{}", { "Content-Type": "application/json-other" }),
      ),
    ).rejects.toMatchObject({ status: 415 });
  });
  it("rejects invalid UTF-8 rather than silently replacing characters", async () => {
    const invalid = new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: new Uint8Array([0xc3, 0x28]),
    });
    await expect(boundedPublicMcpRequest(invalid)).rejects.toMatchObject({
      status: 400,
    });
  });
});
