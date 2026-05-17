import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import {
  createEmailInvite,
  createLinkInvite,
  listProjectInvites,
  revokeInvite,
} from "@/services/projectInviteService";
import { getProject } from "@/services/projectService";
import type { ProjectRole } from "@/types/accelerator";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const VALID_ROLES: ProjectRole[] = [
  "lead",
  "developer",
  "designer",
  "business",
  "other",
];

/**
 * GET /api/builder/projects/[projectId]/invites
 * List all invites for a project. Owner only.
 */
export async function GET(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;

    // Verify ownership
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found or not authorized" },
        { status: 404 },
      );
    }

    const invites = await listProjectInvites(projectId);
    return NextResponse.json({ invites });
  } catch (err) {
    logger.error("Error listing project invites:", err);
    return NextResponse.json(
      { error: "Failed to list invites" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/builder/projects/[projectId]/invites
 * Create an invite. Owner only.
 *
 * Body:
 * - type: "email" | "link"
 * - role: ProjectRole
 * - email?: string (required if type is "email")
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;

    // Verify ownership
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found or not authorized" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      type?: string;
      role?: string;
      email?: string;
    };

    const type = body.type;
    if (type !== "email" && type !== "link") {
      return NextResponse.json(
        { error: "type must be 'email' or 'link'" },
        { status: 400 },
      );
    }

    const role = body.role as ProjectRole;
    if (!role || !VALID_ROLES.includes(role)) {
      return NextResponse.json(
        { error: `role must be one of: ${VALID_ROLES.join(", ")}` },
        { status: 400 },
      );
    }

    if (type === "email") {
      const email = body.email?.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { error: "Valid email is required for email invites" },
          { status: 400 },
        );
      }

      const invite = await createEmailInvite(
        projectId,
        decoded.uid,
        decoded.uid,
        role,
        email,
      );

      return NextResponse.json({ invite }, { status: 201 });
    }

    // Link invite
    const { invite, inviteUrl } = await createLinkInvite(
      projectId,
      decoded.uid,
      decoded.uid,
      role,
    );

    return NextResponse.json({ invite, inviteUrl }, { status: 201 });
  } catch (err) {
    logger.error("Error creating invite:", err);
    return NextResponse.json(
      { error: "Failed to create invite" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/builder/projects/[projectId]/invites?inviteId=xxx
 * Revoke a pending invite. Owner only.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const inviteId = url.searchParams.get("inviteId");

    if (!inviteId) {
      return NextResponse.json(
        { error: "inviteId query parameter is required" },
        { status: 400 },
      );
    }

    // Verify ownership
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found or not authorized" },
        { status: 404 },
      );
    }

    const result = await revokeInvite(inviteId, decoded.uid);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error revoking invite:", err);
    return NextResponse.json(
      { error: "Failed to revoke invite" },
      { status: 500 },
    );
  }
}
