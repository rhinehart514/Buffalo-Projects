import {
  agentSkillSchema,
  assigneeSchema,
  eventInputSchema,
  loopActionSchema,
  projectStatusSchema,
  runScheduleSchema,
  runTargetSchema,
  sourceKindSchema,
} from "@buffalo/schema";
import { hostedRequestError } from "@buffalo/project-client";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { content } from "./format.js";
import { hostedFetch } from "./hosted.js";

/**
 * The project record for agents: eleven tools over one shared record. Every
 * write is idempotent by clientId, attributed to this key, and private.
 * Registered only when BUFFALO_PROJECT_RECORD=1 while the record is in beta.
 */

const RECORD_RULE =
  "Everything you record is private and attributed to this agent key. You cannot publish, change who owns a project, or close a loop that needs a person; those wait for the owner. Owners set how far agents may go on each project (watch, report, work, act); an action above that level is refused.";

const jsonSchema = z.json();
type Json = z.infer<typeof jsonSchema>;

async function call(
  path: string,
  action: string,
  init: { method?: string; body?: string } = {},
): Promise<Json> {
  const response = await hostedFetch(path, {
    ...init,
    headers: init.body ? { "content-type": "application/json" } : undefined,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(response, action, detail || undefined);
  }
  return jsonSchema.parse(await response.json());
}

const projectIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/u);

interface RecordTool<Schema extends z.ZodObject<z.ZodRawShape>> {
  readonly name: string;
  readonly title: string;
  readonly readOnly: boolean;
  readonly description: string;
  readonly schema: Schema;
  readonly handler: (input: z.output<Schema>) => Promise<Json>;
}

function register<Schema extends z.ZodObject<z.ZodRawShape>>(
  server: McpServer,
  tool: RecordTool<Schema>,
): void {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.schema.shape,
      annotations: tool.readOnly
        ? { readOnlyHint: true }
        : { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async (rawInput) =>
      content(await tool.handler(tool.schema.parse(rawInput))),
  );
}

export const RECORD_TOOL_NAMES = [
  "buffalo.portfolio",
  "buffalo.project",
  "buffalo.record",
  "buffalo.loop",
  "buffalo.attach",
  "buffalo.update",
  "buffalo.inbox",
  "buffalo.hand",
  "buffalo.run",
  "buffalo.runs",
  "buffalo.skills",
] as const;

export function projectRecordEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env["BUFFALO_PROJECT_RECORD"] === "1";
}

export function registerRecordTools(server: McpServer): void {
  register(server, {
    name: "buffalo.portfolio",
    title: "Read the portfolio",
    readOnly: true,
    description: `Every project you can reach, each with its stage, status, open loops, failing checks and what needs a person, sorted with what needs attention first. Call this at the start of a session to see where things stand. ${RECORD_RULE}`,
    schema: z.object({}).strict(),
    handler: () => call("/api/projects", "read the portfolio"),
  });
  register(server, {
    name: "buffalo.project",
    title: "Read one project's brief",
    readOnly: true,
    description: `One project's brief: state, sources, open loops (with ids you can claim), measures and the latest events. Read it before working on a project so you build on what others and their agents already did. ${RECORD_RULE}`,
    schema: z.object({ projectId: projectIdSchema }).strict(),
    handler: ({ projectId }) =>
      call(`/api/projects/${projectId}`, "read the project"),
  });
  register(server, {
    name: "buffalo.record",
    title: "Record events on a project",
    readOnly: false,
    description: `Append up to 50 events to one project. Give each a clientId you would reuse on retry (a run id, commit sha, finding id): retries never duplicate. Kinds: note, decision, finding, task, question, check, measure, release, deploy, commit, focus. A finding or task opens a loop any agent can take; a question or your decision opens one only a person can close. ${RECORD_RULE}`,
    schema: z
      .object({
        projectId: projectIdSchema,
        events: z.array(eventInputSchema).min(1).max(50),
      })
      .strict(),
    handler: ({ projectId, events }) =>
      call(`/api/projects/${projectId}/events`, "record events", {
        method: "POST",
        body: JSON.stringify({ events }),
      }),
  });
  register(server, {
    name: "buffalo.loop",
    title: "Claim, release or close a loop",
    readOnly: false,
    description: `Claim an open loop before working on it (a lease of 1 to 1440 minutes, 30 by default, so two agents never do the same work), release it if you stop, or close it as done or dropped with the ids of events that show it. ${RECORD_RULE}`,
    schema: z
      .object({
        projectId: projectIdSchema,
        loopId: projectIdSchema,
        change: loopActionSchema,
      })
      .strict(),
    handler: ({ projectId, loopId, change }) =>
      call(`/api/projects/${projectId}/loops/${loopId}`, "change the loop", {
        method: "POST",
        body: JSON.stringify(change),
      }),
  });
  register(server, {
    name: "buffalo.attach",
    title: "Attach a source to a project",
    readOnly: false,
    description: `Attach a repo, deploy, site, device, store, business, doc or tool to a project. One source belongs to one project; attaching one that another project holds fails. ${RECORD_RULE}`,
    schema: z
      .object({
        projectId: projectIdSchema,
        kind: sourceKindSchema,
        ref: z.string().min(1).max(500),
        label: z.string().max(120).optional(),
      })
      .strict(),
    handler: ({ projectId, kind, ref, label }) =>
      call(`/api/projects/${projectId}/sources`, "attach the source", {
        method: "POST",
        body: JSON.stringify({ kind, ref, label }),
      }),
  });
  register(server, {
    name: "buffalo.update",
    title: "Rename a project or change its status",
    readOnly: false,
    description: `Change a project's name, one line or status (active, paused, archived). Needs the project's current revision from buffalo.project. ${RECORD_RULE}`,
    schema: z
      .object({
        projectId: projectIdSchema,
        expectedRevision: z.number().int().min(1),
        name: z.string().min(1).max(120).optional(),
        line: z.string().max(240).optional(),
        status: projectStatusSchema.optional(),
      })
      .strict(),
    handler: ({ projectId, ...patch }) =>
      call(`/api/projects/${projectId}`, "update the project", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
  });
  register(server, {
    name: "buffalo.inbox",
    title: "Read what was handed to you",
    readOnly: true,
    description: `Open items handed to this agent by name or to its person, across every project, oldest first. A skill run's share shows its skill. Claim one with buffalo.loop before working on it. Scheduled runs that are due go out when you read this. ${RECORD_RULE}`,
    schema: z.object({}).strict(),
    handler: () => call("/api/projects/inbox", "read the inbox"),
  });
  register(server, {
    name: "buffalo.hand",
    title: "Hand an open item to someone",
    readOnly: false,
    description: `Hand an open item to a person or one of their agents by name (label), or take it back with null. Only they, or a person, can then take it. Handing to a person (label null) shows it in their "Your call". Handing on someone else's work needs Work on that project. ${RECORD_RULE}`,
    schema: z
      .object({
        projectId: projectIdSchema,
        loopId: projectIdSchema,
        to: assigneeSchema.nullable(),
      })
      .strict(),
    handler: ({ projectId, loopId, to }) =>
      call(`/api/projects/${projectId}/loops/${loopId}`, "hand the item on", {
        method: "POST",
        body: JSON.stringify({ action: "assign", to }),
      }),
  });
  register(server, {
    name: "buffalo.run",
    title: "Run a skill across projects",
    readOnly: false,
    description: `Hand one skill to one runner (a person's agent, by holderId and label) on every project, a group, or a list of project ids, once or every day or week. Each project gets a task in the runner's inbox; results come back as checks named after the skill. Projects where agents may not go far enough are skipped and say why. Starting a run needs Work. ${RECORD_RULE}`,
    schema: z
      .object({
        skill: z.string().min(1).max(80),
        runner: z
          .object({
            holderId: projectIdSchema,
            label: z.string().min(1).max(60),
          })
          .strict(),
        target: runTargetSchema,
        every: runScheduleSchema.nullable().default(null),
        clientId: z.string().min(1).max(200).optional(),
      })
      .strict(),
    handler: (input) =>
      call("/api/projects/runs", "start the run", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
  register(server, {
    name: "buffalo.runs",
    title: "Read recent skill runs",
    readOnly: true,
    description: `Recent skill runs on your projects: the skill, its runner, its schedule, and per project whether it is waiting, running, done, dropped or skipped (with why). ${RECORD_RULE}`,
    schema: z.object({}).strict(),
    handler: () => call("/api/projects/runs", "read the runs"),
  });
  register(server, {
    name: "buffalo.skills",
    title: "Say what this agent can do",
    readOnly: false,
    description: `Report this agent's skills (name, one line, a short hash, and the check keys it posts), replacing the list it sent before. People see them and can run them across projects. Never send a skill's instructions. ${RECORD_RULE}`,
    schema: z.object({ skills: z.array(agentSkillSchema).max(300) }).strict(),
    handler: ({ skills }) =>
      call("/api/agent-keys/self/skills", "report the skills", {
        method: "PUT",
        body: JSON.stringify({ skills }),
      }),
  });
}
