import { recordIdSchema } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getPublicExhibit, listPublicExhibits } from "@/exhibits/service";
import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";
import {
  listPublicBuilderCredits,
  listPublicProjectCredits,
} from "@/projectEngagements/service";
import { getPublicOutput, listPublicOutputs } from "@/weeklyProduction/service";

export interface PublicBuildReader {
  readonly listAsks: typeof listPublicAsks;
  readonly getAsk: typeof getPublicAsk;
  readonly listOutputs: typeof listPublicOutputs;
  readonly getOutput: typeof getPublicOutput;
  readonly listExhibits: typeof listPublicExhibits;
  readonly getExhibit: typeof getPublicExhibit;
  readonly listProjectCredits: typeof listPublicProjectCredits;
  readonly listBuilderCredits: typeof listPublicBuilderCredits;
}

const defaultReader: PublicBuildReader = {
  listAsks: listPublicAsks,
  getAsk: getPublicAsk,
  listOutputs: listPublicOutputs,
  getOutput: getPublicOutput,
  listExhibits: listPublicExhibits,
  getExhibit: getPublicExhibit,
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
  server.registerTool(
    "list_weekly_outputs",
    {
      title: "Inspect shipped and opened outputs",
      description:
        "List approved BP and 469 weekly production records. These are publisher-attested results with evidence, not independent audits or verified adoption. Follow the returned continuation.",
      inputSchema: z.object({ cursor }).strict(),
      annotations: readOnly,
    },
    async (input) => {
      const result = await reader.listOutputs(input.cursor ?? null);
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "get_weekly_output",
    {
      title: "Inspect one shipped or opened output",
      description:
        "Read the current approved public output and artifact links. Source withdrawal may make the record unavailable. Does not publish code, change a repository's visibility or claim a new shipment.",
      inputSchema: identifier,
      annotations: readOnly,
    },
    async ({ id }) => {
      const result = { output: await reader.getOutput(id) };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "list_project_exhibits",
    {
      title: "Discover approved project exhibits",
      description:
        "Find software, hardware, research or service exhibits built from approved project evidence. scienceFairOnly filters deliberate display consent, not confirmed attendance or venue booking.",
      inputSchema: z
        .object({ cursor, scienceFairOnly: z.boolean().default(false) })
        .strict(),
      annotations: readOnly,
    },
    async (input) => {
      const result = await reader.listExhibits(
        input.cursor ?? null,
        input.scienceFairOnly,
      );
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
  server.registerTool(
    "get_project_exhibit",
    {
      title: "Inspect a project exhibit",
      description:
        "Read an owner-approved exhibit, public evidence and canonical follow-up ask. Private WorkEntries and participant identities are never returned. Source withdrawal or changed evidence can make the exhibit unavailable.",
      inputSchema: identifier,
      annotations: readOnly,
    },
    async ({ id }) => {
      const result = { exhibit: await reader.getExhibit(id) };
      return {
        structuredContent: result,
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );
}
