import {
  actorForSubject,
  authoredSpacePatch,
  authorizedSpaceOperator,
  authorizedSpace,
  errorBody,
  privateJson,
  resolveSpaceRecord,
} from "../_lib";

import { resolveEvidenceBackedSpacePlace } from "@/composition/publicSpaces";
import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { updateSpace } from "@/spaces/capabilities";
import { spacePatchSchema, spaceUpdateCommandSchema } from "@/spaces/commands";
import { invalidateSpaceProjection } from "@/spaces/invalidation";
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
    let managed;
    try {
      managed = await authorizedSpace(spaceId, subject, "read", repository);
    } catch {
      const record = await resolveSpaceRecord(spaceId, repository);
      if (!record) {
        throw Object.assign(new Error("Space not found"), {
          code: "not-found",
        });
      }
      const operator = await authorizedSpaceOperator(record, subject);
      if (!operator) {
        throw Object.assign(new Error("Space not found"), {
          code: "unauthorized",
        });
      }
      managed = {
        record,
        grants: await repository.listGrants(record.id),
        role: "operator-steward" as const,
      };
    }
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
