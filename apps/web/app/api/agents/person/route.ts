import type { Answer, personAnswerSchema } from "@buffalo/schema";

import { personRead, personReadRefusal } from "@/account/personRead";
import { getBuilder } from "@/builders/service";
import { listInterests } from "@/interest/store";
import { buildJson } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { past, upcoming } from "@/presence/model";
import { marksFor } from "@/presence/store";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";
import { savedThings } from "@/whole/saved";

export const dynamic = "force-dynamic";

/**
 * GET /api/agents/person: who the signed-in person is here, the nights they
 * said they're going to, what they asked to be told about and what they said
 * they're making or looking for, for them or their agent. A key needs the read scope and all of their projects: one
 * limited to some projects reads those projects and nothing else of theirs.
 * Private to that person; nothing here writes.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const refusal = personReadRefusal(grant);
    if (refusal) {
      return buildJson({ error: refusal }, 403);
    }
    const uid = grant.principalId;
    const [builder, marks, interests, making] = await Promise.all([
      getBuilder(uid),
      marksFor(uid),
      listInterests(uid),
      savedThings(adminDb, uid),
    ]);
    const today = todayIso();
    return buildJson(
      personRead({
        site: getSiteUrl(),
        builder,
        upcoming: upcoming(marks, today),
        past: past(marks, today),
        interests,
        making,
      }) satisfies Answer<typeof personAnswerSchema>,
    );
  });
}
