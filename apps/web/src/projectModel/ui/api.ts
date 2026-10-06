import { z } from "zod";

import {
  agentTaskSchema,
  runnerKindSchema,
  type AgentTask,
  type DecideAgentTask,
} from "@/agentDelegation/contracts";
import type { ProjectReference } from "@/building/contracts";
import { getIdToken } from "@/lib/getIdToken";
import {
  presenceSessionSchema,
  projectModelSchema,
  type ModelChangeInput,
  type ProjectModel,
} from "@/projectModel/contracts";

// The browser reads the same brief an agent reads at session start, so the
// owner and their agents look at one Project model, one ranked order.

const briefSchema = z.object({
  text: z.string(),
  context: z.object({
    reference: z.object({ ownerId: z.string(), projectId: z.string() }),
    title: z.string(),
    access: z.enum(["edit", "read"]),
    ownerIds: z.array(z.string()),
  }),
  model: projectModelSchema,
  presence: z.object({
    sessions: z.array(presenceSessionSchema),
    overlaps: z.array(
      z.object({
        sessionIds: z.tuple([z.string(), z.string()]),
        path: z.string(),
      }),
    ),
  }),
  tasks: z.array(agentTaskSchema),
  names: z.record(z.string(), z.string()),
});
export type ProjectBriefView = z.infer<typeof briefSchema>;

const connectionSchema = z.object({
  id: z.string(),
  builderId: z.string(),
  runner: runnerKindSchema,
  label: z.string(),
  repos: z.array(z.string()),
});
export type ProjectAgentConnection = z.infer<typeof connectionSchema>;

const errorBodySchema = z.object({ error: z.string() });
const modelReadSchema = z.object({ model: projectModelSchema });
const connectionsSchema = z.object({ connections: z.array(connectionSchema) });
const taskBodySchema = z.object({ task: agentTaskSchema });

export type BriefRead =
  | { readonly kind: "ready"; readonly brief: ProjectBriefView }
  | { readonly kind: "disabled" }
  | { readonly kind: "error"; readonly message: string };

export type WriteResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly status: number; readonly message: string };

const NETWORK_FAILURE = "Could not reach Buffalo Projects. Try again.";

async function authorizedFetch(
  path: string,
  init?: RequestInit,
): Promise<Response | null> {
  const token = await getIdToken();
  if (!token) {
    return null;
  }
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  if (init?.body) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(path, { ...init, headers });
}

async function errorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  const body = errorBodySchema.safeParse(
    await response.json().catch(() => null),
  );
  return body.success ? body.data.error : fallback;
}

function projectQuery(reference: {
  ownerId?: string;
  projectId: string;
}): string {
  const params = new URLSearchParams({ projectId: reference.projectId });
  if (reference.ownerId) {
    params.set("ownerId", reference.ownerId);
  }
  return params.toString();
}

/** A 403 that names the allowlist means this viewer has no Goals view at all. */
export async function readProjectBrief(projectId: string): Promise<BriefRead> {
  try {
    const response = await authorizedFetch(
      `/api/project-model/brief?${projectQuery({ projectId })}`,
    );
    if (!response) {
      return { kind: "disabled" };
    }
    if (!response.ok) {
      const message = await errorMessage(response, "Could not load goals.");
      if (response.status === 401 || response.status === 404) {
        return { kind: "disabled" };
      }
      if (response.status === 403) {
        return message.includes("Project model is not enabled")
          ? { kind: "disabled" }
          : { kind: "error", message };
      }
      return { kind: "error", message };
    }
    const parsed = briefSchema.safeParse(await response.json());
    return parsed.success
      ? { kind: "ready", brief: parsed.data }
      : {
          kind: "error",
          message: "Goals came back in a form this page cannot read.",
        };
  } catch {
    return { kind: "error", message: NETWORK_FAILURE };
  }
}

async function postJson<T>(
  path: string,
  body: string,
  read: z.ZodType<T>,
): Promise<WriteResult<T>> {
  try {
    const response = await authorizedFetch(path, { method: "POST", body });
    if (!response) {
      return { ok: false, status: 401, message: "Sign in required" };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await errorMessage(response, "That change did not save."),
      };
    }
    const parsed = read.safeParse(await response.json());
    return parsed.success
      ? { ok: true, value: parsed.data }
      : {
          ok: false,
          status: 500,
          message: "The saved result could not be read.",
        };
  } catch {
    return { ok: false, status: 0, message: NETWORK_FAILURE };
  }
}

export async function changeProjectModel(
  project: ProjectReference,
  expectedRevision: number,
  changes: readonly ModelChangeInput[],
): Promise<WriteResult<ProjectModel>> {
  const result = await postJson(
    "/api/project-model",
    JSON.stringify({ project, expectedRevision, changes }),
    modelReadSchema,
  );
  return result.ok ? { ok: true, value: result.value.model } : result;
}

export async function readProjectConnections(
  project: ProjectReference,
): Promise<WriteResult<ProjectAgentConnection[]>> {
  try {
    const response = await authorizedFetch(
      `/api/agent-connections/project?${projectQuery(project)}`,
    );
    if (!response) {
      return { ok: false, status: 401, message: "Sign in required" };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await errorMessage(
          response,
          "Could not load agent connections.",
        ),
      };
    }
    const parsed = connectionsSchema.safeParse(await response.json());
    return parsed.success
      ? { ok: true, value: parsed.data.connections }
      : {
          ok: false,
          status: 500,
          message: "Agent connections could not be read.",
        };
  } catch {
    return { ok: false, status: 0, message: NETWORK_FAILURE };
  }
}

export interface HandOffRequest {
  readonly project: ProjectReference;
  readonly moveId: string;
  readonly connectionOwnerId: string;
  readonly connectionId: string;
  readonly repo: string;
  readonly note: string | null;
}

export async function requestAgentTask(
  request: HandOffRequest,
): Promise<WriteResult<AgentTask>> {
  const { note, ...rest } = request;
  const body = note ? { ...rest, note } : rest;
  const result = await postJson(
    "/api/agent-tasks",
    JSON.stringify(body),
    taskBodySchema,
  );
  return result.ok ? { ok: true, value: result.value.task } : result;
}

export type TaskDecision = Extract<
  DecideAgentTask["decision"],
  "start" | "cancel" | "accept" | "reject"
>;

export async function decideAgentTask(
  project: ProjectReference,
  task: AgentTask,
  decision: TaskDecision,
): Promise<WriteResult<AgentTask>> {
  const result = await postJson(
    "/api/agent-tasks/decide",
    JSON.stringify({
      project,
      taskId: task.id,
      expectedRevision: task.revision,
      decision,
    }),
    taskBodySchema,
  );
  return result.ok ? { ok: true, value: result.value.task } : result;
}

/** Ids follow the shared record-id rule: letters, digits, `_` and `-`. */
export function newRecordId(prefix: string): string {
  return `${prefix}_${globalThis.crypto.randomUUID().replaceAll("-", "")}`;
}
