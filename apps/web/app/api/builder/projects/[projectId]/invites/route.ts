import { projectRoleSchema } from "@buffalo/schema";
import { z } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { privateNoStoreJson as noStoreJson } from "@/lib/noStoreJson";
import { enforce } from "@/lib/rateLimit";
import { getBuilder } from "@/services/domainService";
import { sendProjectInviteEmail } from "@/services/projectInviteEmail";
import {
  createInvite,
  listInvites,
  listProjectMembers,
  ProjectInviteError,
  revokeInvite,
} from "@/services/projectInviteService";
import { resolveEditableProject } from "@/services/projectService";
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

async function authenticate(request: Request) {
  return (
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request))
  );
}

function inviteErrorResponse(err: ProjectInviteError) {
  return noStoreJson({ error: err.message }, err.status);
}

/**
 * GET /api/builder/projects/[projectId]/invites
 * Members and pending invites, for the Project's owners and co-owners.
 */
export async function GET(request: Request, context: RouteContext) {
  const decoded = await authenticate(request);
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
 * Returns the invite link once. When an email is given and SMTP is configured,
 * the link is also emailed; `emailDelivery` reports what happened.
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await authenticate(request);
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
      rawBody = await request.json();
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

    let emailDelivery: "sent" | "failed" | "not_configured" | "not_requested" =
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
 * Revoke a pending invite. Owners and co-owners only.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await authenticate(request);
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
