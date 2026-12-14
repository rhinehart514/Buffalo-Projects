import {
  handoffCreateSchema,
  handoffStateSchema,
  handoffUpdateSchema,
} from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { content } from "./format.js";
import { call, projectIdInputSchema } from "./hosted.js";

/**
 * Handoffs for agents: work handed between people and agents on one project,
 * in the A2A task shape. Every handoff and move is attributed to this key.
 */

export const HANDOFF_TOOL_NAMES = [
  "buffalo.handoffs",
  "buffalo.handoff",
  "buffalo.handoff_state",
] as const;

const STATES = handoffStateSchema.options.join(", ");

const handoffIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/u)
  .describe("The handoff's id: handoffs[].id or waiting[].id from buffalo.handoffs.");

export function registerHandoffTools(server: McpServer): void {
  server.registerTool(
    "buffalo.handoffs",
    {
      title: "Handoffs waiting on you, or one project's",
      description: `Without projectId: waiting (open work handed to this key that it can act on now, oldest first, each with projectName), counts per projectId, and asked (open handoffs this key asked for). With projectId: that project's handoffs, open first; pass all: true for finished ones too. Each has ask, detail, url, from, to, state (${STATES}; input-required reads "needs a person"), history (every move: state, at, by, message) and artifacts (links).`,
      inputSchema: {
        projectId: projectIdInputSchema.optional(),
        all: z.boolean().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ projectId, all }) =>
      content(
        await call(
          projectId
            ? `/api/projects/${encodeURIComponent(projectId)}/handoffs${all ? "?state=all" : ""}`
            : "/api/handoffs",
          "read handoffs",
        ),
      ),
  );
  server.registerTool(
    "buffalo.handoff",
    {
      title: "Hand off work on a project",
      description:
        'Hand work on a project to a person on it ({ kind: "person", id }: a key of record.project.members from buffalo.project; record.people names them) or to an agent ({ kind: "agent", keyId }) whose key reaches the project. ask says what is wanted in a line; detail and url are optional. Set needsPerson when finishing it is a person\'s act (publishing, sending, applying): then only a person marks it done. Give a clientId you would reuse on retry: sending it again returns the first. It starts submitted, attributed to this key. You never publish or send on anyone\'s behalf.',
      inputSchema: {
        projectId: projectIdInputSchema,
        ...handoffCreateSchema.shape,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ projectId, ...input }) =>
      content(
        await call(
          `/api/projects/${encodeURIComponent(projectId)}/handoffs`,
          "hand off work",
          { method: "POST", body: JSON.stringify(input) },
        ),
      ),
  );
  server.registerTool(
    "buffalo.handoff_state",
    {
      title: "Move a handoff",
      description:
        "Move a handoff you asked for or that is handed to this key, with a message and links (artifacts) to what you made. Who it is handed to: working, input-required (needs a person: say what you need), completed, failed. Who asked: working (to answer), completed, canceled. A finished handoff stays finished. If it needs a person's consent, move it to input-required with what is ready: only a person marks it completed.",
      inputSchema: {
        projectId: projectIdInputSchema,
        handoffId: handoffIdSchema,
        ...handoffUpdateSchema.shape,
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ projectId, handoffId, ...update }) =>
      content(
        await call(
          `/api/projects/${encodeURIComponent(projectId)}/handoffs/${encodeURIComponent(handoffId)}`,
          "move the handoff",
          { method: "PATCH", body: JSON.stringify(update) },
        ),
      ),
  );
}
