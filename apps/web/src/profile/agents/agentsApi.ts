import type { AgentHelp } from "@/projectRecord/agentHelp";
import {
  agentCallsViewSchema,
  agentsViewSchema,
  type AgentCallsView,
  type AgentsView,
} from "@/projectRecord/agentsContract";
import { mintedKeySchema } from "@/projectRecord/contracts";
import type { ProjectReadings } from "@/projectRecord/readings";
import { clientRequest } from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { peekOwnerRead, sourceOf } from "@/stores/ownerReads";

/** What the Agents page asks of the server. Tests hand it a fake. */
export interface AgentsApi {
  read(): Promise<AgentsView>;
  mint(input: {
    label: string;
    scopes: readonly string[];
    projectIds: readonly string[] | null;
  }): Promise<string>;
  change(
    id: string,
    patch: { name?: string; projectIds?: readonly string[] | null },
  ): Promise<void>;
  revoke(id: string): Promise<void>;
  /** The calls agents made since `since` (an ISO time), or the whole log with its strip. */
  readCalls(since: string | null): Promise<AgentCallsView>;
  /**
   * How much of each project's saved work an agent co-wrote, read from the
   * Co-Authored-By lines its repository's commits carry; null when it failed.
   */
  help(
    projectIds: readonly string[],
  ): Promise<Readonly<Record<string, AgentHelp>> | null>;
}

/** Where the Agents page's reads are held in the shared signed-in cache. */
export function agentsViewKey(api: AgentsApi): string {
  return `agents:${sourceOf(api)}`;
}

export function agentHelpKey(
  api: AgentsApi,
  projectIds: readonly string[],
): string {
  return `agentHelp:${sourceOf(api)}:${projectIds.join(",")}`;
}

/** Agent help for these projects, or a throw so the cache keeps the last. */
export async function readAgentHelp(
  api: AgentsApi,
  projectIds: readonly string[],
): Promise<Readonly<Record<string, AgentHelp>>> {
  if (!projectIds.length) {
    return {};
  }
  const read = await api.help(projectIds).catch(() => null);
  if (!read) {
    throw new Error("Agent help didn’t load.");
  }
  return read;
}

/** Agent help as the shared readings held now carry it; null until all are. */
export function heldAgentHelp(
  uid: string | null,
  projectIds: readonly string[],
  readingsKey: (projectId: string) => string,
): Readonly<Record<string, AgentHelp>> | null {
  const held = projectIds.slice(0, 200).map((id) => ({
    id,
    read: peekOwnerRead<Pick<ProjectReadings, "agentHelp"> | null>(
      uid,
      readingsKey(id),
    ),
  }));
  return held.every(({ read }) => read.at)
    ? Object.fromEntries(
        held.flatMap(({ id, read }) =>
          read.value ? [[id, read.value.agentHelp]] : [],
        ),
      )
    : null;
}

/** Agent help from these projects' shared readings, read now; null when that failed. */
export async function helpFromReadings(
  uid: string,
  projectIds: readonly string[],
  readReadings: (uid: string, projectIds: readonly string[]) => Promise<void>,
  readingsKey: (projectId: string) => string,
): Promise<Readonly<Record<string, AgentHelp>> | null> {
  const ids = projectIds.slice(0, 200);
  await readReadings(uid, ids);
  const failed = ids.some(
    (id) => peekOwnerRead(uid, readingsKey(id)).error !== null,
  );
  return failed ? null : heldAgentHelp(uid, ids, readingsKey);
}

const keyPath = (id: string) => `/api/agent-keys?id=${encodeURIComponent(id)}`;

export const agentsApi: AgentsApi = {
  async read() {
    return agentsViewSchema.parse(
      await clientRequest<unknown>(
        "/api/agents",
        { cache: "no-store" },
        "Your agents didn’t load.",
      ),
    );
  },
  async mint(input) {
    const body = mintedKeySchema.parse(
      await clientRequest<unknown>("/api/agent-keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      }),
    );
    return body.token;
  },
  async change(id, patch) {
    await clientRequest(keyPath(id), {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
  },
  async revoke(id) {
    await clientRequest(keyPath(id), { method: "DELETE" });
  },
  async readCalls(since) {
    return agentCallsViewSchema.parse(
      await clientRequest<unknown>(
        `/api/agents/calls${since ? `?since=${encodeURIComponent(since)}` : ""}`,
        { cache: "no-store" },
        "The log didn’t load.",
      ),
    );
  },
  async help(projectIds) {
    const uid = useAuthStore.getState().user?.uid;
    if (!uid) {
      return null;
    }
    // From the readings every signed-in page shares, never a read of its own.
    // Loaded on use: they are only reached from a signed-in page.
    const { readingsKey, readReadings } = await import("@/profile/ownerData");
    return helpFromReadings(uid, projectIds, readReadings, readingsKey);
  },
};
