import { unauthorizedResponse, mapOrganizationError } from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import {
  createOrganizationTeam,
  teamCommandSchema,
} from "@/organizations/team";
import { organizationTeamMemberView } from "@/organizations/teamPresentation";
import { adminAuth } from "@/services/firebaseAdmin";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const subject = await authenticateOrganizationSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    const { id } = await params;
    const result = await createOrganizationTeam().read(id, subject);
    const members = await Promise.all(
      result.grants.map(async (grant) => {
        if (grant.subjectKind !== "person") {
          return organizationTeamMemberView(grant, null, result.canManage);
        }
        try {
          const user = await adminAuth.getUser(grant.subjectId);
          return organizationTeamMemberView(grant, user, result.canManage);
        } catch {
          return organizationTeamMemberView(grant, null, result.canManage);
        }
      }),
    );
    return privateJson({ ok: true, ...result, grants: undefined, members });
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
    const command = teamCommandSchema.parse(await readJsonObject(request));
    const { id } = await params;
    return privateJson({
      ok: true,
      ...(await createOrganizationTeam().mutate(id, subject, command)),
    });
  } catch (error) {
    return error instanceof OrganizationTeamError
      ? privateJson({ error: error.message }, error.status)
      : mapOrganizationError(error);
  }
}
