import type { RunnerCredential, RunnerKind } from "@buffalo/schema";
import { z } from "zod";

export interface RunnerStart {
  readonly externalId: string;
  readonly url: string | null;
}

export interface RunnerPoll {
  readonly state: "running" | "returned" | "failed" | "unknown";
  readonly artifactUrl: string | null;
  readonly summary: string | null;
}

export interface TaskSpec {
  readonly repo: string;
  readonly title: string;
  readonly prompt: string;
}

/** The seam between agent delegation and the agent platforms people already pay for. */
export interface AgentRunner {
  readonly kind: RunnerKind;
  start(credential: RunnerCredential, spec: TaskSpec): Promise<RunnerStart>;
  poll(credential: RunnerCredential, externalId: string): Promise<RunnerPoll>;
}

export class RunnerFailed extends Error {}

type Fetch = typeof fetch;

const TIMEOUT_MS = 20_000;

function withTimeout(init: RequestInit): RequestInit {
  return { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) };
}

async function readJson<T>(
  response: Response,
  schema: z.ZodType<T>,
  what: string,
): Promise<T> {
  if (!response.ok) {
    throw new RunnerFailed(`${what} failed with HTTP ${response.status}`);
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    throw new RunnerFailed(`${what} returned an unexpected response`);
  }
  return parsed.data;
}

const routineFireResponseSchema = z.object({
  claude_code_session_id: z.string().min(1),
  claude_code_session_url: z.string().url().optional(),
});

/**
 * Claude Code routine API trigger (research preview). The routine runs on the
 * owner's Claude plan. There is no documented status endpoint, so the owner
 * records the returned pull request.
 */
export function claudeRoutineRunner(fetchImpl: Fetch = fetch): AgentRunner {
  return {
    kind: "claude-routine",
    async start(credential, spec) {
      if (credential.runner !== "claude-routine") {
        throw new RunnerFailed("Wrong credential for a Claude routine");
      }
      const response = await fetchImpl(
        `https://api.anthropic.com/v1/claude_code/routines/${encodeURIComponent(credential.routineId)}/fire`,
        withTimeout({
          method: "POST",
          headers: {
            Authorization: `Bearer ${credential.token}`,
            "anthropic-beta": "experimental-cc-routine-2026-04-01",
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: spec.prompt }),
        }),
      );
      const body = await readJson(
        response,
        routineFireResponseSchema,
        "Claude routine fire",
      );
      return {
        externalId: body.claude_code_session_id,
        url: body.claude_code_session_url ?? null,
      };
    },
    poll() {
      return Promise.resolve({
        state: "unknown",
        artifactUrl: null,
        summary: null,
      });
    },
  };
}

const cursorAgentSchema = z.object({
  agent: z.object({
    id: z.string().min(1),
    status: z.string(),
    url: z.string().url().optional(),
    target: z.object({ prUrl: z.string().url().optional() }).optional(),
    prUrl: z.string().url().optional(),
    summary: z.string().optional(),
  }),
});

/** Cursor cloud agents API (public beta). Runs on the owner's Cursor account. */
export function cursorCloudRunner(fetchImpl: Fetch = fetch): AgentRunner {
  const auth = (apiKey: string) =>
    `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`;
  return {
    kind: "cursor-cloud",
    async start(credential, spec) {
      if (credential.runner !== "cursor-cloud") {
        throw new RunnerFailed("Wrong credential for Cursor");
      }
      const response = await fetchImpl(
        "https://api.cursor.com/v1/agents",
        withTimeout({
          method: "POST",
          headers: {
            Authorization: auth(credential.apiKey),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: { text: spec.prompt },
            repos: [{ url: `https://github.com/${spec.repo}` }],
            autoCreatePR: true,
          }),
        }),
      );
      const body = await readJson(
        response,
        cursorAgentSchema,
        "Cursor agent start",
      );
      return { externalId: body.agent.id, url: body.agent.url ?? null };
    },
    async poll(credential, externalId) {
      if (credential.runner !== "cursor-cloud") {
        throw new RunnerFailed("Wrong credential for Cursor");
      }
      const response = await fetchImpl(
        `https://api.cursor.com/v1/agents/${encodeURIComponent(externalId)}`,
        withTimeout({ headers: { Authorization: auth(credential.apiKey) } }),
      );
      const { agent } = await readJson(
        response,
        cursorAgentSchema,
        "Cursor agent status",
      );
      const artifactUrl = agent.target?.prUrl ?? agent.prUrl ?? null;
      if (agent.status === "ARCHIVED" && !artifactUrl) {
        return {
          state: "failed",
          artifactUrl: null,
          summary: agent.summary ?? null,
        };
      }
      if (agent.status === "IDLE" && artifactUrl) {
        return {
          state: "returned",
          artifactUrl,
          summary: agent.summary ?? null,
        };
      }
      return { state: "running", artifactUrl, summary: agent.summary ?? null };
    },
  };
}

/** In-memory runner for tests and local trials. */
export function fakeRunner(
  outcome: RunnerPoll = {
    state: "returned",
    artifactUrl: "https://github.com/example/repo/pull/1",
    summary: "Fake run",
  },
): AgentRunner & { readonly started: TaskSpec[] } {
  const started: TaskSpec[] = [];
  return {
    kind: "fake",
    started,
    start(_credential, spec) {
      started.push(spec);
      return Promise.resolve({
        externalId: `fake-${started.length}`,
        url: null,
      });
    },
    poll() {
      return Promise.resolve(outcome);
    },
  };
}

export function defaultRunners(): ReadonlyMap<RunnerKind, AgentRunner> {
  return new Map<RunnerKind, AgentRunner>([
    ["claude-routine", claudeRoutineRunner()],
    ["cursor-cloud", cursorCloudRunner()],
    ["fake", fakeRunner()],
  ]);
}
