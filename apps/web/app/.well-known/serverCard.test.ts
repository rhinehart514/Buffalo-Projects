// @vitest-environment node

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { GET as getWellKnownMcp } from "./mcp.json/route";
import { GET as getServerCard } from "./mcp/server-card.json/route";
import { PUBLIC_MCP_TOOLS as PACKAGED_TOOLS } from "../mcp/serverCard";
import {
  PUBLIC_MCP_TOOLS,
  publicMcpServerCard,
} from "@/adapters/mcp/serverCard";

describe("MCP server card", () => {
  it("serves identical JSON with open CORS at both well-known paths", async () => {
    const [a, b] = [getServerCard(), getWellKnownMcp()];
    expect(a.status).toBe(200);
    expect(a.headers.get("access-control-allow-origin")).toBe("*");
    expect(b.headers.get("access-control-allow-origin")).toBe("*");
    expect(a.headers.get("content-type")).toContain("application/json");
    expect(await a.json()).toEqual(await b.json());
  });

  it("points at the real endpoints and tools, says sign-in is optional, and makes no adoption claims", () => {
    const card = publicMcpServerCard();
    expect(card.remotes[0]?.url).toBe("https://buffaloprojects.com/mcp");
    expect(card.authentication.required).toBe(false);
    expect(card.remotes).toHaveLength(1);
    expect(card.tools).toEqual([...PUBLIC_MCP_TOOLS]);
    expect(JSON.stringify(card)).not.toMatch(/\/api\/(?:jobs|events)\/mcp/u);
    expect(card.privacyPolicyUrl).toBe(
      "https://buffaloprojects.com/legal/privacy",
    );
    expect(JSON.stringify(card)).not.toMatch(/nonprofit|formerly|adopt/iu);
  });

  it("gives the plugin packager the same tools", () => {
    expect([...PACKAGED_TOOLS]).toEqual([...PUBLIC_MCP_TOOLS]);
  });

  it("has the name, version, description and mark server.json gives the MCP Registry", () => {
    const registry = z
      .object({
        name: z.string(),
        version: z.string(),
        description: z.string(),
        icons: z.array(z.json()),
      })
      .parse(
        JSON.parse(
          readFileSync(
            fileURLToPath(new URL("../../../../server.json", import.meta.url)),
            "utf8",
          ),
        ),
      );
    expect(
      registry.description.length,
      "The MCP Registry refuses a description over 100 characters (422, 2026-12-15): shorten PUBLIC_MCP_DESCRIPTION and server.json together.",
    ).toBeLessThanOrEqual(100);
    const card = publicMcpServerCard();
    expect({
      name: card.name,
      version: card.version,
      description: card.description,
      icons: card.icons,
    }).toEqual({
      name: registry.name,
      version: registry.version,
      description: registry.description,
      icons: registry.icons,
    });
  });
});
