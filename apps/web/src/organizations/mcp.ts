import {
  ResourceTemplate,
  type McpServer,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  publicOrganizationSchema,
  type PublicOrganization,
  type PublicOrganizationReader,
} from "./publicAnswer";

function organizationResourceContents(uri: URL, value: PublicOrganization) {
  const parsed = publicOrganizationSchema.parse(value);
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(parsed),
      },
    ],
  };
}

function publicResourceId(
  variables: Record<string, string | string[]>,
): string {
  const value = z.string().min(1).safeParse(variables["id"]);
  if (!value.success) {
    throw new Error("Resource identifier is required");
  }
  try {
    return decodeURIComponent(value.data);
  } catch {
    throw new Error("Invalid resource identifier");
  }
}

const COMPLETION_LIMIT = 10;

/**
 * Completion values for a `{id}` template variable: slugs of published
 * records whose name matches what the agent has typed so far. Agents then
 * read a real record instead of guessing an identifier.
 */
function completePublished(
  search: (query: string) => Promise<readonly { slug: string }[]>,
) {
  return async (value: string): Promise<string[]> => {
    const query = value.trim().slice(0, 240);
    if (query.length === 0) {
      return [];
    }
    try {
      const results = await search(query);
      return [...new Set(results.map((result) => result.slug))].slice(
        0,
        COMPLETION_LIMIT,
      );
    } catch {
      return [];
    }
  };
}

/**
 * The buffalo://organizations/{id} resource template: one Organization by
 * address, from the same reader as get_organization.
 */
export function registerOrganizationResource(
  server: McpServer,
  publicReader: PublicOrganizationReader,
): void {
  server.registerResource(
    "organization",
    new ResourceTemplate("buffalo://organizations/{id}", {
      list: undefined,
      complete: {
        id: completePublished((query) =>
          publicReader.findOrganizations({ query, limit: COMPLETION_LIMIT }),
        ),
      },
    }),
    {
      title: "Public Organization",
      description: "A source-attributed public Organization projection.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await publicReader.getOrganization(
        publicResourceId(variables),
      );
      if (!value) {
        throw new Error("Published Organization resource not found");
      }
      return organizationResourceContents(uri, value);
    },
  );
}
