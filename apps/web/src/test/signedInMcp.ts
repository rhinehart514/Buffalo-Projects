import type { AgentMcpDependencies } from "../../app/api/agent/mcp/handler";
import { handlePublicMcpRequest } from "../../app/mcp/handler";

import type { ActorGrant } from "@/projectRecord/core";

/** A key for tests of /mcp as a signed-in agent. Public tools answer without one. */
export const TEST_AGENT_KEY = "bpk_test.secretsecretsecretsecret";

const TEST_GRANT: ActorGrant = {
  actor: { kind: "agent", keyId: "test", holderId: "uid-test", label: "Test" },
  principalId: "uid-test",
  scopes: ["read", "record"],
  projectIds: null,
};

/** POST /mcp as a signed-in agent, with no rate limits and no call log or search count. */
export function signedInMcp(
  request: Request,
  overrides: Partial<AgentMcpDependencies> = {},
): Promise<Response> {
  const headers = new Headers(request.headers);
  if (!headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${TEST_AGENT_KEY}`);
  }
  const keyed = new Request(request, { headers });
  return handlePublicMcpRequest(keyed, {
    limitIp: async () => ({ allowed: true }),
    limit: async () => ({ allowed: true }),
    authenticate: async () => TEST_GRANT,
    recordCalls: async () => undefined,
    countSearches: async () => undefined,
    baseUrl: () => "https://buffaloprojects.com",
    ...overrides,
  });
}
