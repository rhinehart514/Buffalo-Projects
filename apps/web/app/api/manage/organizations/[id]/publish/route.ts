import {
  authenticateOrganizationSubject,
  authorizedOrganization,
  capabilitiesForOrganization,
  mapOrganizationError,
  organizationActor,
  organizationActionCommandSchema,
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

/** Compile the exact public projection after checking the expected revision. */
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
    // Publication is a read/compile operation in the Organization domain: it
    // does not change stewardship or lifecycle, so there is no cache write to
    // invalidate here. Refuse a response assembled from a newer revision.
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
      publicImpact: "compiled",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
