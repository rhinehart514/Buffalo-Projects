import { describe, expect, it } from "vitest";

import { GET } from "./agent-card.json/route";

import { AGENT_CARD_PATH, publicAgentCard } from "@/adapters/mcp/agentCard";
import {
  PUBLIC_MCP_IDENTITY,
  PUBLIC_MCP_TOOLS,
} from "@/adapters/mcp/serverCard";

describe("A2A agent card", () => {
  it("serves the card's required fields at the well-known path", async () => {
    expect(AGENT_CARD_PATH).toBe("/.well-known/agent-card.json");
    const response = GET();
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    const card = await response.json();
    for (const field of [
      "name",
      "description",
      "supportedInterfaces",
      "version",
      "capabilities",
      "defaultInputModes",
      "defaultOutputModes",
      "skills",
    ]) {
      expect(card, field).toHaveProperty(field);
    }
    expect(card.version).toBe(PUBLIC_MCP_IDENTITY.version);
    for (const skill of card.skills) {
      expect(skill.id).toMatch(/^[a-z-]+$/u);
      expect(skill.tags.length).toBeGreaterThan(0);
    }
  });

  it("declares only the MCP endpoint we run, and says it is not A2A", () => {
    const card = publicAgentCard();
    expect(card.supportedInterfaces).toEqual([
      {
        url: "https://buffaloprojects.com/mcp?via=agent-card",
        protocolBinding: "MCP",
        protocolVersion: "1.0",
      },
    ]);
    expect(card.description).toMatch(/not an A2A JSON-RPC endpoint/u);
  });

  it("names only tools the public MCP has", () => {
    const named = publicAgentCard().skills.flatMap((skill) =>
      [...skill.description.matchAll(/\b([a-z]+(?:_[a-z]+)+)\b/gu)].map(
        ([, tool]) => tool,
      ),
    );
    expect(named.length).toBeGreaterThan(10);
    const tools = new Set<string>(PUBLIC_MCP_TOOLS);
    for (const tool of named) {
      expect(tools.has(tool), tool).toBe(true);
    }
  });
});
