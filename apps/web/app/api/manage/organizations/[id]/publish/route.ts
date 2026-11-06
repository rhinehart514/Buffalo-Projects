import {
  organizationVerifiedEmailResponse,
  capabilitiesForOrganization,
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
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import {
  authorizedOrganization,
  organizationActor,
} from "@/organizations/management";
import { buildOrganizationPublicProjection } from "@/organizations/projections";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/** Commit reviewed authored fields, then return their exact public projection. */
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
      "publish",
      repository,
    );
    if (!managed) {
      return unavailableResponse();
    }
    if (managed.record.revision !== command.expectedRevision) {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
    if (managed.record.lifecycle !== "active") {
      return privateJson(
        { error: "Organization is not currently public" },
        409,
      );
    }

    const capabilities = capabilitiesForOrganization(repository);
    const result = await capabilities.updateAuthoredFields(
      managed.record.id,
      organizationActor(subject),
      authoredFields(command),
      {
        expectedRevision: command.expectedRevision,
        reason: command.reason,
        requestId: command.requestId,
      },
    );
    const [connectedSources, resolutions] = await Promise.all([
      repository.listSourceConnections(result.organization.id),
      repository.listIdentityResolutions(),
    ]);
    const projection = buildOrganizationPublicProjection(result.organization, {
      connectedSources,
      resolutions,
    });
    invalidateOrganizationProjection(result.organization);
    return privateJson({
      ok: true,
      organization: result.organization,
      projection,
      revision: projection.organization.revision,
      changedFields: result.changedFields,
      publicImpact: result.publicImpact,
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
