import { personReadRefusal } from "@/account/personRead";
import { buildJson } from "@/lib/http/response";
import {
  roleDraftSchema,
  type AgentOrganization,
  type RoleDraft,
  type RoleDraftResult,
} from "@/organizations/agentRoles";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import type { ActorGrant } from "@/projectRecord/core";
import { readRecordBody } from "@/projectRecord/http";
import type { NetworkSubject } from "@/services/http/networkAuth";

export interface AgentRolesHandlers {
  /** The person a key acts for, as Organization grants know them. */
  readonly person: (uid: string) => Promise<NetworkSubject>;
  /** Loads the live Organizations before anything reads them. */
  readonly ready: () => Promise<void>;
  readonly read: (person: NetworkSubject) => Promise<AgentOrganization[]>;
  readonly draft: (
    person: NetworkSubject,
    draft: RoleDraft,
  ) => Promise<RoleDraftResult>;
}

/** A key reads these with the read scope and all of its person's projects. */
export async function readRoles(
  grant: ActorGrant,
  { person, ready, read }: AgentRolesHandlers,
): Promise<Response> {
  const refusal = personReadRefusal(grant);
  if (refusal) {
    return buildJson({ error: refusal }, 403);
  }
  await ready();
  return buildJson({
    organizations: await read(await person(grant.principalId)),
  });
}

/** Drafting needs the team scope as well. */
export async function draftRole(
  request: Request,
  grant: ActorGrant,
  { person, draft }: AgentRolesHandlers,
): Promise<Response> {
  const refusal =
    personReadRefusal(grant) ??
    (grant.scopes === "person" || grant.scopes.includes("team")
      ? null
      : "This key has no team scope; its person can add one");
  if (refusal) {
    return buildJson({ error: refusal }, 403);
  }
  const role = await readRecordBody(request, roleDraftSchema);
  try {
    return buildJson(await draft(await person(grant.principalId), role));
  } catch (error) {
    if (error instanceof OrganizationTeamError) {
      return buildJson({ error: error.message }, error.status);
    }
    throw error;
  }
}
