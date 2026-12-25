import { personReadRefusal } from "@/account/personRead";
import { buildJson } from "@/lib/http/response";
import type {
  PostingAgent,
  RoleSyncResult,
} from "@/organizations/agentPosting";
import {
  roleSyncSchema,
  type RoleSync,
} from "@/organizations/agentPostingContracts";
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
  readonly read: (person: NetworkSubject) => Promise<AgentOrganization[]>;
  readonly draft: (
    person: NetworkSubject,
    draft: RoleDraft,
  ) => Promise<RoleDraftResult>;
  /** Null while agents keeping jobs current is closed. */
  readonly sync:
    | ((agent: PostingAgent, request: RoleSync) => Promise<RoleSyncResult>)
    | null;
}

/** A key reads these with the read scope and all of its person's projects. */
export async function readRoles(
  grant: ActorGrant,
  { person, read }: Pick<AgentRolesHandlers, "person" | "read">,
): Promise<Response> {
  const refusal = personReadRefusal(grant);
  if (refusal) {
    return buildJson({ error: refusal }, 403);
  }
  return buildJson({
    organizations: await read(await person(grant.principalId)),
  });
}

/** Drafting needs the team scope as well. */
export async function draftRole(
  request: Request,
  grant: ActorGrant,
  { person, draft }: Pick<AgentRolesHandlers, "person" | "draft">,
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

/**
 * A whole list of openings. Only an agent's own key, and only where its
 * person turned it on; the write checks that again itself.
 */
export async function syncRoles(
  request: Request,
  grant: ActorGrant,
  { sync }: Pick<AgentRolesHandlers, "sync">,
): Promise<Response> {
  if (!sync) {
    return buildJson({ error: "Not found" }, 404);
  }
  if (grant.actor.kind !== "agent") {
    return buildJson({ error: "This is for your agent" }, 403);
  }
  const refusal = personReadRefusal(grant);
  if (refusal) {
    return buildJson({ error: refusal }, 403);
  }
  const list = await readRecordBody(request, roleSyncSchema);
  try {
    return buildJson(
      await sync(
        { keyId: grant.actor.keyId, holderId: grant.principalId },
        list,
      ),
    );
  } catch (error) {
    if (error instanceof OrganizationTeamError) {
      return buildJson({ error: error.message }, error.status);
    }
    throw error;
  }
}
