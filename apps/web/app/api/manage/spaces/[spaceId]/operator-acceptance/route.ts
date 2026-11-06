import { errorBody, privateJson } from "../../_lib";

import { readJsonBody } from "@/lib/http/body";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { mutationCommandSchema } from "@/spaces/commands";
import type { SpaceGrantV1 } from "@/spaces/contracts";
import { invalidateSpaceProjection } from "@/spaces/invalidation";
import {
  actorForSubject,
  authorizedSpaceOperator,
  resolveSpaceRecord,
} from "@/spaces/management";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ spaceId: string }>;
}

/**
 * Accept an operator relationship only when the authenticated person already
 * has a current grant to publish for one of the named operator Organizations.
 * Acceptance bootstraps only a manager grant for this exact Space; the request
 * cannot choose or assert an Organization identity.
 */
export async function POST(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const raw: unknown = await readJsonBody(request).catch(() => null);
  const parsed = mutationCommandSchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid operator confirmation" }, 400);
  }

  const { spaceId } = await params;
  const spaceRepository = createSpaceRepository();
  try {
    const record = await resolveSpaceRecord(spaceId, spaceRepository);
    if (!record) {
      return privateJson({ error: "Space not found" }, 404);
    }
    const operator = await authorizedSpaceOperator(record, subject);
    if (!operator) {
      return privateJson(
        {
          error:
            "A current steward of the operator Organization must confirm this relationship.",
        },
        403,
      );
    }

    const existingAcceptance = (record.operatorAcceptances ?? []).some(
      (acceptance) => acceptance.organizationId === operator.id,
    );
    if (
      !existingAcceptance &&
      record.revision !== parsed.data.expectedRevision
    ) {
      return privateJson(
        { error: "Space changed; reload before retrying" },
        409,
      );
    }

    const actor = actorForSubject(subject);
    const acceptedAt = new Date().toISOString();
    const mutationContext = parsed.data.requestId
      ? {
          actor,
          expectedRevision: parsed.data.expectedRevision,
          reason: parsed.data.reason,
          requestId: parsed.data.requestId,
        }
      : {
          actor,
          expectedRevision: parsed.data.expectedRevision,
          reason: parsed.data.reason,
        };
    const accepted = existingAcceptance
      ? record
      : await spaceRepository.update(
          record.id,
          {
            operatorAcceptances: [
              ...(record.operatorAcceptances ?? []),
              {
                organizationId: operator.id,
                acceptedBy: actor,
                acceptedAt,
              },
            ],
          },
          mutationContext,
        );
    const grants = await spaceRepository.listGrants(record.id);
    const existingManager = grants.some(
      (grant) =>
        grant.subjectId === subject.uid &&
        grant.subjectKind === "person" &&
        grant.status === "active" &&
        (grant.role === "owner" || grant.role === "manager") &&
        grant.issuedBy.kind === "organization" &&
        grant.issuedBy.id === operator.id,
    );
    if (!existingManager) {
      const managerGrant: SpaceGrantV1 = {
        schemaVersion: 1,
        id: `grant:operator-manager:${operator.id}:${subject.uid}`,
        spaceId: record.id,
        subjectId: subject.uid,
        subjectKind: "person",
        role: "manager",
        status: "active",
        issuedBy: {
          kind: "organization",
          id: operator.id,
          label: operator.label,
        },
        createdAt: acceptedAt,
        updatedAt: acceptedAt,
        expiresAt: null,
        revokedAt: null,
      };
      await spaceRepository.saveGrant(managerGrant);
    }
    invalidateSpaceProjection(accepted);
    return privateJson({ space: accepted, accepted: true, role: "manager" });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
