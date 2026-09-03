import {
  authenticateOrganizationSubject,
  authoredFields,
  authorizedOrganization,
  mapOrganizationError,
  organizationRepository,
  organizationUpdateCommandSchema,
  privateJson,
  readJsonObject,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { parseOrganizationRecord } from "@/organizations/contracts";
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
        { ok: false, error: "Organization changed; reload before retrying" },
        409,
      );
    }
    if (managed.record.lifecycle !== "active") {
      return privateJson(
        { ok: false, error: "Organization is not currently public" },
        409,
      );
    }

    const candidate = parseOrganizationRecord({
      ...managed.record,
      ...authoredFields(command),
      updatedAt: new Date().toISOString(),
      revision: managed.record.revision + 1,
    });
    const [connectedSources, resolutions] = await Promise.all([
      repository.listSourceConnections(managed.record.id),
      repository.listIdentityResolutions(),
    ]);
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
