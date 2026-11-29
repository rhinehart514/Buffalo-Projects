import { projectRoleSchema } from "@buffalo/schema";
import { z } from "zod";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { getBuilder } from "@/builders/service";
import { readJsonBody } from "@/lib/http/body";
import { privateNoStoreJson as noStoreJson } from "@/lib/http/noStoreJson";
import { enforce } from "@/lib/http/rateLimit";
import {
  sendProjectInviteEmail,
  type ProjectInviteEmailDelivery,
} from "@/projects/inviteEmail";
import {
  createInvite,
  listInvites,
  listProjectMembers,
  ProjectInviteError,
  revokeInvite,
} from "@/projects/invites";
import { resolveEditableProject } from "@/projects/repository";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const createInviteSchema = z
  .object({
    kind: z.enum(["collaborator", "co_owner"]),
    role: projectRoleSchema.optional(),
    email: z.string().trim().email().max(320).optional().or(z.literal("")),
  })
  .strict();

// Reading who is on a Project is fine for an agent. Creating or revoking an
// invite is not: an invite emails a stranger as the person, and keys carry no
// scopes or per-action approval yet.
async function authenticate(
  request: Request,
  mode: "session" | "session-or-key",
) {
  return await selectBuilderIdentity(request, mode, {
    requireBuilder: true,
  });
}

function inviteErrorResponse(err: ProjectInviteError) {
  return noStoreJson({ error: err.message }, err.status);
}

/**
 * GET /api/builder/projects/[projectId]/invites
 * Members and pending invites, for the Project's owners and co-owners.
 */
export async function GET(request: Request, context: RouteContext) {
  const decoded = await authenticate(request, "session-or-key");
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }
  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }
    const [members, invites] = await Promise.all([
      listProjectMembers(resolved.project),
      listInvites(resolved.storageOwnerId, projectId),
    ]);
    return noStoreJson({
      viewer: {
        uid: decoded.uid,
        isStorageOwner: resolved.isStorageOwner,
      },
      members,
      invites,
    });
  } catch (err) {
    if (err instanceof ProjectInviteError) {
      return inviteErrorResponse(err);
    }
    logger.error("Failed to load project people", err);
    return noStoreJson({ error: "Failed to load project people" }, 500);
  }
}

/**
 * POST /api/builder/projects/[projectId]/invites
 * Body: { kind: "collaborator" | "co_owner", role?, email? }
 * Returns the invite link once. A co-owner invite needs the invitee's email,
 * and only that account can accept it. When an email is given, SMTP is
 * configured and PROJECT_INVITE_EMAILS=1, the link is also emailed;
 * `emailDelivery` reports what happened. Session only.
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await authenticate(request, "session");
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const { projectId } = await context.params;
    const rl = await enforce(
      "api.project-invite",
      `${decoded.uid}:${projectId}`,
    );
    if (rl) {
      return rl;
    }

    let rawBody: unknown;
    try {
      rawBody = await readJsonBody(request);
    } catch {
      return noStoreJson({ error: "Invalid JSON body" }, 400);
    }
    const body = createInviteSchema.safeParse(rawBody);
    if (!body.success) {
      return noStoreJson(
        {
          error:
            "kind must be 'collaborator' or 'co_owner'; email must be valid",
        },
        400,
      );
    }

    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }

    const created = await createInvite({
      storageOwnerId: resolved.storageOwnerId,
      projectId,
      actorUid: decoded.uid,
      kind: body.data.kind,
      role: body.data.role ?? null,
      email: body.data.email || null,
    });
    const inviteUrl = `${getSiteUrl()}/invite/${created.token}`;

    let emailDelivery: ProjectInviteEmailDelivery | "not_requested" =
      "not_requested";
    if (created.invite.inviteeEmail) {
      const inviter = await getBuilder(decoded.uid).catch(() => null);
      emailDelivery = await sendProjectInviteEmail({
        to: created.invite.inviteeEmail,
        inviteId: created.invite.id,
        inviteUrl,
        inviterName: inviter?.name || inviter?.handle || "A Buffalo builder",
        projectTitle: created.projectTitle,
        kind: body.data.kind,
      });
    }

    return noStoreJson(
      { invite: created.invite, inviteUrl, emailDelivery },
      201,
    );
  } catch (err) {
    if (err instanceof ProjectInviteError) {
      return inviteErrorResponse(err);
    }
    logger.error("Failed to create invite", err);
    return noStoreJson({ error: "Failed to create invite" }, 500);
  }
}

/**
 * DELETE /api/builder/projects/[projectId]/invites?id=X
 * Revoke a pending invite. Owners and co-owners only. Session only.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await authenticate(request, "session");
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }
  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;
    const inviteId = new URL(request.url).searchParams.get("id");
    if (!inviteId || inviteId.includes("/")) {
      return noStoreJson({ error: "id query parameter is required" }, 400);
    }
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }
    await revokeInvite(
      resolved.storageOwnerId,
      projectId,
      inviteId,
      decoded.uid,
    );
    return noStoreJson({ success: true });
  } catch (err) {
    if (err instanceof ProjectInviteError) {
      return inviteErrorResponse(err);
    }
    logger.error("Failed to revoke invite", err);
    return noStoreJson({ error: "Failed to revoke invite" }, 500);
  }
}
