import { errorBody, privateJson } from "../../_lib";

import { resolveEvidenceBackedSpacePlace } from "@/composition/publicSpaces";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { publishSpace } from "@/spaces/capabilities";
import { mutationCommandSchema } from "@/spaces/commands";
import { invalidateSpaceProjection } from "@/spaces/invalidation";
import { actorForSubject, authorizedSpace } from "@/spaces/management";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ spaceId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const raw: unknown = await readJsonBody(request).catch(() => null);
  const parsed = mutationCommandSchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid Space publish command" }, 400);
  }

  const { spaceId } = await params;
  const repository = createSpaceRepository();
  try {
    const managed = await authorizedSpace(
      spaceId,
      subject,
      "publish",
      repository,
    );
    const updated = await publishSpace(
      managed.record.id,
      {
        subjectId: subject.uid,
        grants: managed.grants,
        actor: actorForSubject(subject),
        expectedRevision: parsed.data.expectedRevision,
        reason: parsed.data.reason,
        ...(parsed.data.requestId ? { requestId: parsed.data.requestId } : {}),
      },
      {
        repository,
        placeExists:
          resolveEvidenceBackedSpacePlace(managed.record.placeId) !== null,
      },
    );
    invalidateSpaceProjection(updated);
    return privateJson({
      space: updated,
      revision: updated.revision,
      publicImpact: "published",
    });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
