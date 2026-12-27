import PUBLIC_TOOLS from "./publicTools.json";

import { openKernel } from "@/capabilities/all";
import type { Capability } from "@/kernel/contract";
import { publicPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { FILINGS_TOOL, namedPublicRecordsOpen } from "@/publicRecords/filings";

/**
 * The one name and version for `/mcp`: initialize serverInfo, the server card
 * at /.well-known/mcp.json and server.json (the MCP Registry entry) all read
 * or are checked against this. The registry name is GitHub-namespaced and
 * can't move without a new listing, so every surface uses it.
 */
export const PUBLIC_MCP_IDENTITY = {
  name: "io.github.rhinehart514/buffalo-projects",
  title: "Buffalo Projects",
  version: "2.1.0",
} as const;

/**
 * The mark a chat app draws beside the connector and each of its calls.
 * PNG, because every client that draws icons must take it.
 */
export const PUBLIC_MCP_ICONS = [
  {
    src: publicPageUrl("/icons/icon-192.png"),
    mimeType: "image/png",
    sizes: ["192x192"],
  },
  {
    src: publicPageUrl("/icons/icon-512.png"),
    mimeType: "image/png",
    sizes: ["512x512"],
  },
];

export const PUBLIC_MCP_DESCRIPTION =
  "Buffalo and WNY jobs, events and funding with no account. Sign in only for your own projects.";

/**
 * The tools `/mcp` registers, for the card, llms.txt and the agent pages.
 * publicServer.test.ts fails when this and tools/list disagree. JSON, so the
 * plugin packager reads the same list without running TypeScript.
 */
export const PUBLIC_MCP_TOOLS: readonly string[] = PUBLIC_TOOLS;

/** Open capabilities that no hand-kept list names: they describe themselves. */
export function addedCapabilities(): readonly Capability[] {
  return openKernel()
    .list()
    .filter(
      ({ name, effect }) =>
        effect === "reads" && !PUBLIC_MCP_TOOLS.includes(name),
    );
}

/** PUBLIC_MCP_TOOLS and any tool whose gate is open, as tools/list has them. */
export function publicMcpTools(): readonly string[] {
  return [
    ...PUBLIC_MCP_TOOLS,
    ...(namedPublicRecordsOpen() ? [FILINGS_TOOL] : []),
    ...addedCapabilities().map(({ name }) => name),
  ];
}

/**
 * MCP server card for `/.well-known/mcp/server-card.json` and
 * `/.well-known/mcp.json`. Name, version and description are the ones
 * initialize returns and server.json lists; the tools are publicMcpTools().
 */
export function publicMcpServerCard() {
  return {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: PUBLIC_MCP_IDENTITY.name,
    title: PUBLIC_MCP_IDENTITY.title,
    version: PUBLIC_MCP_IDENTITY.version,
    description: PUBLIC_MCP_DESCRIPTION,
    websiteUrl: PUBLIC_SITE_URL,
    icons: PUBLIC_MCP_ICONS,
    documentationUrl: publicPageUrl("/developers"),
    privacyPolicyUrl: publicPageUrl("/legal/privacy"),
    termsOfServiceUrl: publicPageUrl("/legal/terms"),
    capabilitiesUrl: publicPageUrl("/.well-known/buffalo-capabilities.json"),
    remotes: [{ type: "streamable-http", url: publicPageUrl("/mcp") }],
    // Public tools need none; a call to a person's own tool asks for sign-in.
    authentication: { required: false },
    tools: [...publicMcpTools()],
  };
}

export function serverCardResponse(): Response {
  return Response.json(publicMcpServerCard(), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
