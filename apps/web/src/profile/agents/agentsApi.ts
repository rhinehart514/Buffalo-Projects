import { clientRequest } from "@/lib/http/clientRequest";
import {
  agentsViewSchema,
  type AgentsView,
} from "@/projectRecord/agentsContract";
import { mintedKeySchema } from "@/projectRecord/contracts";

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
};
