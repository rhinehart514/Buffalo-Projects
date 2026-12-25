import {
  draftRole,
  readRoles,
  syncRoles,
  type AgentRolesHandlers,
} from "./handler";

import {
  agentJobPostingOpen,
  createAgentPosting,
} from "@/organizations/agentPosting";
import {
  draftAgentRole,
  readAgentRoles,
  syncAgentRoles,
} from "@/organizations/agentRoles";
import { recordRoute } from "@/projectRecord/http";
import { adminAuth } from "@/services/firebaseAdmin";
import { agentPostingHolder } from "@/teams/agentPostingHolder";

export const dynamic = "force-dynamic";

const posting = () => createAgentPosting(agentPostingHolder());

const handlers: Pick<AgentRolesHandlers, "person" | "draft"> = {
  person: async (uid) => {
    const user = await adminAuth.getUser(uid);
    return {
      uid,
      email: user.email?.toLowerCase() ?? null,
      emailVerified: user.emailVerified,
      isAdmin: false,
    };
  },
  draft: (person, role) => draftAgentRole(person, role),
};

/** GET /api/agents/roles: the jobs at the Organizations a person keeps. */
export function GET(request: Request) {
  return recordRoute(request, (grant) =>
    readRoles(grant, {
      ...handlers,
      // Says where this key may change jobs, once that is open.
      read: (person) =>
        readAgentRoles(
          person,
          undefined,
          agentJobPostingOpen() && grant.actor.kind === "agent"
            ? (organizationId) =>
                posting().mayPost(organizationId, {
                  keyId: grant.actor.kind === "agent" ? grant.actor.keyId : "",
                  holderId: grant.principalId,
                })
            : undefined,
        ),
    }),
  );
}

/**
 * POST /api/agents/roles: draft a job there. Only that Organization's team
 * sees it until a person posts it.
 */
export function POST(request: Request) {
  return recordRoute(request, (grant) => draftRole(request, grant, handlers));
}

/**
 * PUT /api/agents/roles: the employer's whole list of openings, from an agent
 * its person turned on for that Organization.
 */
export function PUT(request: Request) {
  return recordRoute(request, (grant) =>
    syncRoles(request, grant, {
      sync: agentJobPostingOpen()
        ? async (agent, list) =>
            syncAgentRoles(
              await handlers.person(agent.holderId),
              agent,
              list,
              posting().sync,
            )
        : null,
    }),
  );
}
