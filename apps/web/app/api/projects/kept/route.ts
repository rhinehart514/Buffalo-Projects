import type { AccountKept } from "@buffalo/schema";

import { accountDeletionPreview } from "@/account/deletionPreview";
import { personReadRefusal } from "@/account/personRead";
import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/kept: everything kept about the signed-in person,
 * counted, for them or their agent. Counts only, by the rules deletion goes
 * by; a key limited to some projects is refused, as at /api/agents/person.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const refusal = personReadRefusal(grant);
    if (refusal) {
      return buildJson({ error: refusal }, 403);
    }
    const uid = grant.principalId;
    const { email } = await adminAuth.getUser(uid);
    return buildJson(
      (await accountDeletionPreview(
        adminDb,
        uid,
        email ?? null,
      )) satisfies AccountKept,
    );
  });
}
