import {
  organizationVerifiedEmailResponse,
  mapOrganizationError,
  organizationRepository,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import {
  authoredFields,
  organizationUpdateCommandSchema,
} from "@/organizations/commands";
import { parseOrganizationRecord } from "@/organizations/contracts";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import {
  authorizedOrganization,
  organizationActor,
} from "@/organizations/management";
import { canPublishOrganization } from "@/organizations/policy";
import { buildOrganizationPublicProjection } from "@/organizations/projections";
import type { OrganizationRepositoryMutationOptions } from "@/organizations/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/** Activate an inactive Organization from the submitted authored draft. */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const verification = organizationVerifiedEmailResponse(subject);
  if (verification) {
    return verification;
  }

  let command: ReturnType<typeof organizationUpdateCommandSchema.parse>;
  try {
    command = organizationUpdateCommandSchema.parse(
      await readJsonObject(request),
    );
  } catch (error) {
    return mapOrganizationError(error);
  }

  const { id } = await params;
  const repository = organizationRepository();
  try {
    const managed = await authorizedOrganization(
      id,
      subject,
      "withdraw",
      repository,
    );
    if (!managed || managed.role !== "owner") {
      return unavailableResponse();
    }
    if (managed.record.lifecycle !== "inactive") {
      return privateJson(
        { error: "Organization is not an inactive draft" },
        409,
      );
    }
    if (managed.record.revision !== command.expectedRevision) {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }

    const now = new Date().toISOString();
    const updates = authoredFields(command);
    const candidateInput = {
      ...managed.record,
      ...updates,
      lifecycle: "active",
      updatedAt: now,
      revision: managed.record.revision + 1,
    };
    const candidate = parseOrganizationRecord(candidateInput);
    const grants = await repository.listGrants(managed.record.id);
    if (
      !canPublishOrganization(organizationActor(subject), candidate, grants)
    ) {
      return privateJson({ error: "Organization is not publishable" }, 422);
    }
    const changedFields = ["lifecycle", ...Object.keys(updates)].filter(
      (field, index, fields) => fields.indexOf(field) === index,
    );
    const saveOptions = {
      actorId: subject.uid,
      expectedRevision: command.expectedRevision,
      reason: command.reason,
      changedFields,
      requestId: command.requestId,
    } satisfies OrganizationRepositoryMutationOptions;
    const organization = await repository.save(candidate, saveOptions);
    const [connectedSources, resolutions] = await Promise.all([
      repository.listSourceConnections(organization.id),
      repository.listIdentityResolutions(),
    ]);
    const projection = buildOrganizationPublicProjection(organization, {
      connectedSources,
      resolutions,
    });
    invalidateOrganizationProjection(organization);
    return privateJson({
      ok: true,
      organization,
      projection,
      revision: organization.revision,
      publicImpact: "published",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
