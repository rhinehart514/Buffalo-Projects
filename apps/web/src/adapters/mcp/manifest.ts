import { createHash } from "node:crypto";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

/**
 * The one public tool that isn't a read: it files a note for maintainers and
 * changes no listing or record (folded in from the Jobs endpoint, 12/10).
 */
const MAINTAINER_NOTE_TOOLS = new Set(["report_job_issue"]);

/** Reflect the actual registered public server, without invoking any tool or reading owner data. */
export async function describePublicMcp(createServer: () => McpServer) {
  const server = createServer();
  const client = new Client({
    name: "buffalo-public-manifest",
    version: "1.0.0",
  });
  const [serverTransport, clientTransport] =
    InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    const [toolPage, resourcePage, templatePage] = await Promise.all([
      client.listTools(),
      client.listResources(),
      client.listResourceTemplates(),
    ]);
    if (
      toolPage.nextCursor ||
      resourcePage.nextCursor ||
      templatePage.nextCursor
    ) {
      throw new Error(
        "Manifest reflection requires complete registration pages",
      );
    }
    if (
      !toolPage.tools.every(
        (tool) =>
          (tool.annotations?.readOnlyHint === true ||
            MAINTAINER_NOTE_TOOLS.has(tool.name)) &&
          tool.annotations?.destructiveHint === false,
      )
    ) {
      throw new Error(
        "A non-read capability must not enter the public manifest",
      );
    }
    const tools = [...toolPage.tools].sort((left, right) =>
      left.name.localeCompare(right.name),
    );
    const resources = [...resourcePage.resources].sort((left, right) =>
      left.uri.localeCompare(right.uri),
    );
    const resourceTemplates = [...templatePage.resourceTemplates].sort(
      (left, right) => left.uriTemplate.localeCompare(right.uriTemplate),
    );
    const contract = { tools, resources, resourceTemplates };
    const revision = createHash("sha256")
      .update(JSON.stringify(contract))
      .digest("hex");
    return {
      schemaVersion: "1.0.0",
      name: "Buffalo Projects public capabilities",
      endpoint: `${PUBLIC_SITE_URL}/mcp`,
      transport: "streamable-http",
      authenticationRequired: false,
      canonicalWrites: false,
      revision,
      ...contract,
      boundaries: {
        registration:
          "This manifest describes reachable public tool registrations, not successful source collection, adoption, or deployment health.",
        publicData:
          "Jobs and Events remain source-owned. Builder pages show only public projects and the lines their owners chose to show. Outputs and exhibits require current owner approval. Source and review timestamps are not replaced by query time.",
        privacy:
          "No participant roster, private Project, private WorkEntry, reply, grant or contact identity is exposed. Protected mutations are served separately and are not advertised here.",
        cost: "Buffalo public reads require no payment or account. Fair-use limits apply. Third-party client subscriptions and compute are separate.",
      },
    };
  } finally {
    await client.close();
    await server.close();
  }
}
