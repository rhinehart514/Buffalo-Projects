import {
  organizationVerifiedEmailResponse,
  capabilitiesForOrganization,
  mapOrganizationError,
  organizationRepository,
  unavailableResponse,
  unauthorizedResponse,
} from "../_shared";

import { listOrganizationPublicSpaceLinks } from "@/composition/publicSpaces";
import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import {
  authoredFields,
  organizationUpdateCommandSchema,
} from "@/organizations/commands";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import {
  authorizedOrganization,
  organizationActor,
} from "@/organizations/management";
import { permissionsForOrganizationRole } from "@/organizations/policy";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/** Authorized Organization read. Missing and unauthorized are intentionally identical. */
export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }

  const { id } = await params;
  const repository = organizationRepository();
  try {
    const managed = await authorizedOrganization(
      id,
      subject,
      "read",
      repository,
    );
    if (!managed) {
      return unavailableResponse();
    }
    return privateJson({
      ok: true,
      organization: managed.record,
      role: managed.role,
      permissions: permissionsForOrganizationRole(managed.role),
      sources: await repository.listSourceConnections(managed.record.id),
      spaces: await listOrganizationPublicSpaceLinks(managed.record.id),
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}

/** Update only Organization-authored fields with an optimistic revision. */
export async function PATCH(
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
      "edit-authored-fields",
      repository,
    );
    if (!managed) {
      return unavailableResponse();
    }

    const result = await capabilitiesForOrganization(
      repository,
    ).updateAuthoredFields(
      managed.record.id,
      organizationActor(subject),
      authoredFields(command),
      {
        expectedRevision: command.expectedRevision,
        reason: command.reason,
        ...(command.requestId ? { requestId: command.requestId } : {}),
      },
    );
    // Cache invalidation follows the committed repository result.
    invalidateOrganizationProjection(result.organization);
    return privateJson({
      ok: true,
      organization: result.organization,
      revision: result.organization.revision,
      changedFields: result.changedFields,
      publicImpact: result.publicImpact,
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
