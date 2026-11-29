import { recordIdSchema } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";
import {
  listPublicBuilderCredits,
  listPublicProjectCredits,
} from "@/projectEngagements/service";

export interface PublicBuildReader {
  readonly listAsks: typeof listPublicAsks;
  readonly getAsk: typeof getPublicAsk;
  readonly listProjectCredits: typeof listPublicProjectCredits;
  readonly listBuilderCredits: typeof listPublicBuilderCredits;
}

const defaultReader: PublicBuildReader = {
  listAsks: listPublicAsks,
  getAsk: getPublicAsk,
  listProjectCredits: listPublicProjectCredits,
  listBuilderCredits: listPublicBuilderCredits,
};
const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;
const identifier = z.object({ id: recordIdSchema }).strict();
const cursor = recordIdSchema.optional();

/** Only approved public projections are composed here; never owner records or responses. */
export function registerPublicBuildTools(
  server: McpServer,
  reader: PublicBuildReader = defaultReader,
): void {
  server.registerTool(
    "list_project_asks",
    {
      title: "Find public project asks and offers",
      description:
        "Find owner-approved requests and offers, each with its status: open, expired or resolved (with the owner's resolution). By default only open ones; pass status all to see how earlier ones ended. Withdrawn asks and asks on Projects no longer public are never returned. Non-identifying criteria only. Follow nextCursor even when a filtered page is empty. This does not contact anyone.",
      inputSchema: z
        .object({
          query: z.string().trim().max(120).default(""),
          status: z.enum(["open", "all"]).default("open"),
          cursor,
        })
        .strict(),
      annotations: readOnly,
    },
    async (input) => {
      const result = await reader.listAsks(
        input.cursor ?? null,
        input.query,
        input.status,
      );
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "get_project_ask",
    {
      title: "Inspect a public project ask",
      description:
        "Recheck a canonical ask before responding or redistributing it. It carries its status (open, expired or resolved) and the owner's resolution. A null result means it is unavailable, not permission to reconstruct withdrawn content. responseUrl is null once the ask is no longer open; this tool sends no response.",
      inputSchema: identifier,
      annotations: readOnly,
    },
    async ({ id }) => {
      const result = { ask: await reader.getAsk(id) };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "list_project_credits",
    {
      title: "Who took part in a public project",
      description:
        "The credits both sides kept on one public Project: who it was built for, supported by, used by, confirmed by or made with, each a person or an Organization. A credit appears only while the Project's builder and the other side both show it, and is rechecked on every read. Takes the builder's handle and the project's address segment from its page (/b/{handle}/{project}). An empty list means nothing is shown, not that nobody took part. This does not contact anyone.",
      inputSchema: z
        .object({
          handle: z.string().trim().min(1).max(100),
          project: z.string().trim().min(1).max(200),
        })
        .strict(),
      annotations: readOnly,
    },
    async ({ handle, project }) => {
      const result = {
        credits: await reader.listProjectCredits(handle, project),
      };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "list_builder_credits",
    {
      title: "Credits on a public builder's page",
      description:
        "What a public builder's page says about taking part: credits on their own projects (onProjects), and what they are credited for on other builders' projects (asParty). Each is signed by both sides and rechecked on every read. Takes the handle from /b/{handle}. Private or link-only profiles return empty lists.",
      inputSchema: z
        .object({ handle: z.string().trim().min(1).max(100) })
        .strict(),
      annotations: readOnly,
    },
    async ({ handle }) => {
      const result = await reader.listBuilderCredits(handle);
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
}
