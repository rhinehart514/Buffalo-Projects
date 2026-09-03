import {
  actorForSubject,
  authoredSpacePatch,
  authenticatedSubject,
  authorizedSpace,
  errorBody,
  invalidateSpaceProjection,
  privateJson,
  spacePatchSchema,
  spaceUpdateCommandSchema,
} from "../_lib";

import { updateSpace } from "@/spaces/capabilities";
import { assessSpacePublication } from "@/spaces/policy";
import { resolveEvidenceBackedSpacePlace } from "@/spaces/publicResolver";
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
    const managed = await authorizedSpace(spaceId, subject, "read", repository);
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

  const raw: unknown = await request.json().catch(() => null);
  const parsed = spaceUpdateCommandSchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid Space update" }, 400);
  }

  const { spaceId } = await params;
  const repository = createSpaceRepository();
  try {
    const managed = await authorizedSpace(spaceId, subject, "edit", repository);
    const record = managed.record;
    const grants = managed.grants;
    const { expectedRevision, reason, requestId, ...rawPatch } = parsed.data;
    const patch = authoredSpacePatch(
      record,
      spacePatchSchema.parse(rawPatch),
      actorForSubject(subject),
      new Date().toISOString(),
    );
    const updated = await updateSpace(
      record.id,
      patch,
      {
        subjectId: subject.uid,
        grants,
        actor: actorForSubject(subject),
        expectedRevision,
        reason,
        ...(requestId ? { requestId } : {}),
      },
      { repository },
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
