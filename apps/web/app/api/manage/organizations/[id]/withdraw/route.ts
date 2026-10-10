import {
  authenticateOrganizationSubject,
  organizationVerifiedEmailResponse,
  authorizedOrganization,
  capabilitiesForOrganization,
  invalidateOrganizationProjection,
  mapOrganizationError,
  organizationActor,
  organizationRepository,
  readJsonObject,
  organizationLifecycleCommandSchema,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { privateNoStoreJson as privateJson } from "@/lib/noStoreJson";
import type { OrganizationRepositoryMutationOptions } from "@/organizations/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ id: string }>;
}

/** Withdraw a public Organization. Only its current owner may do this. */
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

  let command: ReturnType<typeof organizationLifecycleCommandSchema.parse>;
  try {
    command = organizationLifecycleCommandSchema.parse(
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
    if (managed.record.lifecycle !== "active") {
      return privateJson(
        { error: "Organization is not currently public" },
        409,
      );
    }
    if (managed.record.revision !== command.expectedRevision) {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
    const mutationOptions = {
      expectedRevision: command.expectedRevision,
      reason: command.reason,
      requestId: command.requestId,
    } satisfies Omit<
      OrganizationRepositoryMutationOptions,
      "actorId" | "changedFields"
    >;
    const result = await capabilitiesForOrganization(
      repository,
    ).withdrawOrganization(
      managed.record.id,
      organizationActor(subject),
      mutationOptions,
    );
    invalidateOrganizationProjection(result.organization);
    return privateJson({
      ok: true,
      organization: result.organization,
      revision: result.organization.revision,
      publicImpact: result.publicImpact,
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}
