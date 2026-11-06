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
import { activateOrganization } from "@/organizations/activation";
import { organizationUpdateCommandSchema } from "@/organizations/commands";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";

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
    const result = await activateOrganization(id, subject, command, repository);
    if (result.status === "unavailable") {
      return unavailableResponse();
    }
    if (result.status === "not-inactive") {
      return privateJson(
        { error: "Organization is not an inactive draft" },
        409,
      );
    }
    if (result.status === "revision-conflict") {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
    if (result.status === "not-publishable") {
      return privateJson({ error: "Organization is not publishable" }, 422);
    }
    const { organization, projection } = result;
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
