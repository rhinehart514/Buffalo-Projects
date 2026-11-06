import { errorBody, privateJson } from "../_lib";

import { resolveEvidenceBackedSpacePlace } from "@/composition/publicSpaces";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { spaceUpdateCommandSchema } from "@/spaces/commands";
import { invalidateSpaceProjection } from "@/spaces/invalidation";
import { readManagedSpace, updateManagedSpace } from "@/spaces/management";
import { assessSpacePublication } from "@/spaces/policy";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ spaceId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { spaceId } = await params;
  const repository = createSpaceRepository();
  try {
    const managed = await readManagedSpace(spaceId, subject, repository);
    return privateJson({
      space: managed.record,
      role: managed.role,
      publication: assessSpacePublication(managed.record, {
        placeExists:
          resolveEvidenceBackedSpacePlace(managed.record.placeId) !== null,
        grants: managed.grants,
      }),
    });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const raw: unknown = await readJsonBody(request).catch(() => null);
  const parsed = spaceUpdateCommandSchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid Space update" }, 400);
  }

  const { spaceId } = await params;
  const repository = createSpaceRepository();
  try {
    const updated = await updateManagedSpace(
      spaceId,
      subject,
      parsed.data,
      repository,
    );
    invalidateSpaceProjection(updated);
    return privateJson({
      space: updated,
      revision: updated.revision,
      publicImpact: updated.lifecycle === "active" ? "changed" : "unpublished",
    });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
