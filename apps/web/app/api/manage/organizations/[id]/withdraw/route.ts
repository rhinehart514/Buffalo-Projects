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
import { organizationLifecycleCommandSchema } from "@/organizations/commands";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import {
  authorizedOrganization,
  organizationActor,
} from "@/organizations/management";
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
