import {
  authenticateOrganizationSubject,
  authorizedOrganization,
  capabilitiesForOrganization,
  mapOrganizationError,
  organizationActionCommandSchema,
  organizationActor,
  organizationRepository,
  privateJson,
  readJsonObject,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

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

  let command: ReturnType<typeof organizationActionCommandSchema.parse>;
  try {
    command = organizationActionCommandSchema.parse(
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
        { ok: false, error: "Organization changed; reload before retrying" },
        409,
      );
    }

    const projection = await capabilitiesForOrganization(
      repository,
    ).publishOrganization(managed.record.id, organizationActor(subject));
    if (projection.organization.revision !== command.expectedRevision) {
      return privateJson(
        { ok: false, error: "Organization changed; reload before retrying" },
        409,
      );
    }
    return privateJson({
      ok: true,
      projection,
      revision: projection.organization.revision,
      publicImpact: "none",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
