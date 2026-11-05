import {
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
import {
  authorizedOrganization,
  organizationActor,
} from "@/organizations/management";
import { canPublishOrganization } from "@/organizations/policy";
import { buildOrganizationPublicProjection } from "@/organizations/projections";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/**
 * Compile the current public projection without changing Organization state.
 * Explicit publication remains a separate lifecycle decision; this endpoint
 * exists so a stewardship UI can review the exact public read safely.
 */
export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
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
      "review-projection",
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
    const previewingActivation = managed.record.lifecycle === "inactive";
    if (managed.record.lifecycle === "closed") {
      return privateJson(
        { error: "Organization is not currently publishable" },
        409,
      );
    }
    if (previewingActivation && managed.role !== "owner") {
      return privateJson(
        {
          error: "Only the Organization owner can publish this record",
        },
        403,
      );
    }

    const candidateInput = {
      ...managed.record,
      ...authoredFields(command),
      updatedAt: new Date().toISOString(),
      revision: managed.record.revision + 1,
    };
    if (previewingActivation) {
      candidateInput.lifecycle = "active";
    }
    const candidate = parseOrganizationRecord(candidateInput);
    const [connectedSources, resolutions, grants] = await Promise.all([
      repository.listSourceConnections(managed.record.id),
      repository.listIdentityResolutions(),
      repository.listGrants(managed.record.id),
    ]);
    if (
      !canPublishOrganization(organizationActor(subject), candidate, grants)
    ) {
      return privateJson({ error: "Organization is not publishable" }, 422);
    }
    const projection = buildOrganizationPublicProjection(candidate, {
      connectedSources,
      resolutions,
    });
    return privateJson({
      ok: true,
      projection,
      expectedRevision: managed.record.revision,
      previewRevision: projection.organization.revision,
      publicImpact: "none",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
