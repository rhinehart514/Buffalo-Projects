import { errorBody, privateJson, spaceRequestResponse } from "../../../_lib";

import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { decideSpaceUseRequest } from "@/spaces/capabilities";
import { decisionBodySchema } from "@/spaces/commands";
import { invalidateSpaceProjection } from "@/spaces/invalidation";
import { actorForSubject, authorizedSpace } from "@/spaces/management";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ spaceId: string; requestId: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const raw: unknown = await readJsonBody(request).catch(() => null);
  const parsed = decisionBodySchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid Space request decision" }, 400);
  }

  const { spaceId, requestId } = await params;
  const repository = createSpaceRepository();
  try {
    const managed = await authorizedSpace(
      spaceId,
      subject,
      "manage-requests",
      repository,
    );
    if (managed.record.revision !== parsed.data.expectedRevision) {
      return privateJson(
        { error: "Space changed; reload before deciding this request" },
        409,
      );
    }
    const decided = await decideSpaceUseRequest(
      managed.record.id,
      decodeURIComponent(requestId),
      parsed.data.status,
      {
        subjectId: subject.uid,
        grants: managed.grants,
        actor: actorForSubject(subject),
        expectedRequestUpdatedAt: parsed.data.expectedRequestUpdatedAt,
        response: parsed.data.response ?? null,
        conditions: parsed.data.conditions ?? null,
        now: new Date().toISOString(),
      },
      { repository },
    );
    invalidateSpaceProjection(managed.record);
    return privateJson({ request: spaceRequestResponse(decided) });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
