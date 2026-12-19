import { agentKeyInputSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { logAccountStep } from "@/ops/mcpUsage";
import { changeAgentKey } from "@/projectRecord/agents";
import { agentKeyPatchSchema } from "@/projectRecord/agentsContract";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import {
  listAgentKeys,
  mintAgentKey,
  revokeAgentKey,
} from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/agent-keys: the signed-in person's keys, labels and last use. */
export function GET(request: Request) {
  return recordRoute(
    request,
    async (grant) =>
      buildJson({ keys: await listAgentKeys(adminDb, grant.principalId) }),
    { personOnly: true },
  );
}

/** POST /api/agent-keys { label, scopes?, projectIds? }: the token is shown once. */
export function POST(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const input = await readRecordBody(request, agentKeyInputSchema);
      const minted = await mintAgentKey(
        adminDb,
        grant.principalId,
        input,
        new Date(),
      );
      logAccountStep("keyCreated", grant.principalId, "page");
      return buildJson(minted, 201);
    },
    { personOnly: true },
  );
}

/** DELETE /api/agent-keys?id=: revokes one key; every other key keeps working. */
export function DELETE(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const keyId = recordIdSchema.parse(
        new URL(request.url).searchParams.get("id"),
      );
      await revokeAgentKey(adminDb, grant.principalId, keyId, new Date());
      return buildJson({ ok: true });
    },
    { personOnly: true },
  );
}

/**
 * PATCH /api/agent-keys?id= { name?, projectIds? }: rename an agent or change
 * which projects it reaches. Person only, so no key can widen itself.
 */
export function PATCH(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const keyId = recordIdSchema.parse(
        new URL(request.url).searchParams.get("id"),
      );
      const patch = await readRecordBody(request, agentKeyPatchSchema);
      await changeAgentKey(adminDb, grant.principalId, keyId, patch);
      return buildJson({ ok: true });
    },
    { personOnly: true },
  );
}
