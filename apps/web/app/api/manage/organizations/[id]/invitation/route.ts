import { z } from "zod";

import { unauthorizedResponse, mapOrganizationError } from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { createOrganizationTeam } from "@/organizations/team";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const schema = z
  .object({
    invitationId: z.string().min(1).max(200),
    token: z.string().max(100),
    accept: z.boolean(),
  })
  .strict();
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    const { id } = await params;
    const body = schema.parse(await readJsonObject(request));
    return privateJson({
      ok: true,
      ...(await createOrganizationTeam().invitation(
        id,
        body.invitationId,
        body.token,
        subject,
        body.accept,
      )),
    });
  } catch (error) {
    return error instanceof OrganizationTeamError
      ? privateJson({ error: error.message }, error.status)
      : mapOrganizationError(error);
  }
}
