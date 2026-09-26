import {
  authenticateOrganizationSubject,
  authorizedOrganization,
  capabilitiesForOrganization,
  mapOrganizationError,
  organizationActionCommandSchema,
  organizationActor,
  organizationRepository,
  readJsonObject,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { privateNoStoreJson as privateJson } from "@/lib/noStoreJson";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/** Export the private, role-filtered Organization package for an owner. */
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
      "export",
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

    const exported = await capabilitiesForOrganization(
      repository,
    ).exportOrganization(managed.record.id, organizationActor(subject));
    if (exported.organization.revision !== command.expectedRevision) {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
    return privateJson({ ok: true, export: exported });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
