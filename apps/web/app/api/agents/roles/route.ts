import { draftRole, readRoles, type AgentRolesHandlers } from "./handler";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { draftAgentRole, readAgentRoles } from "@/organizations/agentRoles";
import { recordRoute } from "@/projectRecord/http";
import { adminAuth } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const handlers: AgentRolesHandlers = {
  person: async (uid) => {
    const user = await adminAuth.getUser(uid);
    return {
      uid,
      email: user.email?.toLowerCase() ?? null,
      emailVerified: user.emailVerified,
      isAdmin: false,
    };
  },
  ready: async () => {
    await ensureOrganizationRecord();
  },
  read: (person) => readAgentRoles(person),
  draft: (person, role) => draftAgentRole(person, role),
};

/** GET /api/agents/roles: the jobs at the Organizations a person keeps. */
export function GET(request: Request) {
  return recordRoute(request, (grant) => readRoles(grant, handlers));
}

/**
 * POST /api/agents/roles: draft a job there. Only that Organization's team
 * sees it until a person posts it.
 */
export function POST(request: Request) {
  return recordRoute(request, (grant) => draftRole(request, grant, handlers));
}
