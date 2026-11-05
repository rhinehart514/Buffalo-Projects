import { mapOrganizationError, unauthorizedResponse } from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { organizationEngagementCommandSchema } from "@/projectEngagements/contracts";
import {
  executeOrganizationEngagement,
  listOrganizationEngagements,
} from "@/projectEngagements/service";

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
      engagements: await listOrganizationEngagements(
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
      engagement: await executeOrganizationEngagement(
        (await params).id,
        subject,
        organizationEngagementCommandSchema.parse(
          await readJsonObject(request),
        ),
      ),
    });
  } catch (error) {
    return error instanceof OrganizationTeamError
      ? privateJson({ error: error.message }, error.status)
      : mapOrganizationError(error);
  }
}
