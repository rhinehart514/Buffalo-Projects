import { unauthorizedResponse, mapOrganizationError } from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { offeringCommandSchema } from "@/organizations/offeringContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    return privateJson({
      offerings: await createOrganizationOfferings().list(
        (await params).id,
        subject,
      ),
    });
  } catch (error) {
    return error instanceof OrganizationTeamError
      ? privateJson({ error: error.message }, error.status)
      : mapOrganizationError(error);
  }
}
export async function POST(request: Request, { params }: Context) {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    return privateJson({
      offering: await createOrganizationOfferings().mutate(
        (await params).id,
        subject,
        offeringCommandSchema.parse(await readJsonObject(request)),
      ),
    });
  } catch (error) {
    return error instanceof OrganizationTeamError
      ? privateJson({ error: error.message }, error.status)
      : mapOrganizationError(error);
  }
}
