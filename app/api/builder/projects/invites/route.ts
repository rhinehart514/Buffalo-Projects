import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import {
  createEmailInvite,
  createLinkInvite,
  listProjectInvites,
} from "@/services/projectInviteService";
import { getProject } from "@/services/projectService";
import type { ProjectRole } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const VALID_ROLES: ProjectRole[] = [
  "lead",
  "developer",
  "designer",
  "business",
  "other",
];

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * POST /api/builder/projects/invites
 * Create an invite. Uses projectInviteService to write to project_invites collection.
 *
 * Body:
 * - projectId: string (required)
 * - role: ProjectRole (required)
 * - email?: string (for email invites)
 * - generateLink?: boolean (for link invites)
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const body = (await request.json()) as {
      projectId?: string;
      role?: string;
      email?: string;
      generateLink?: boolean;
    };

    // Validate required fields
    if (!body.projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 },
      );
    }

    if (!body.role || !VALID_ROLES.includes(body.role as ProjectRole)) {
      return NextResponse.json(
        { error: "Valid role is required" },
        { status: 400 },
      );
    }

    // Verify user owns this project
    const project = await getProject(decoded.uid, body.projectId);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found or not authorized" },
        { status: 404 },
      );
    }

    const role = body.role as ProjectRole;

    // Handle email invite
    if (body.email && !body.generateLink) {
      const email = body.email.trim().toLowerCase();
      if (!isValidEmail(email)) {
        return NextResponse.json(
          { error: "Invalid email address" },
          { status: 400 },
        );
      }

      // Check for existing pending invite
      const invites = await listProjectInvites(body.projectId);
      const existingInvite = invites.find(
        (inv) => inv.inviteeEmail === email && inv.status === "pending",
      );

      if (existingInvite) {
        return NextResponse.json(
          { error: "An invite for this email is already pending" },
          { status: 400 },
        );
      }

      // Create email invite (also sends email via projectInviteService)
      const invite = await createEmailInvite(
        body.projectId,
        decoded.uid,
        decoded.uid,
        role,
        email,
      );

      return NextResponse.json(
        {
          invite: {
            id: invite.id,
            projectId: body.projectId,
            role: invite.role,
            status: invite.status,
            inviteeEmail: invite.inviteeEmail,
          },
        },
        { status: 201 },
      );
    }

    // Handle link invite (generateLink or no email provided)
    const { invite, inviteUrl } = await createLinkInvite(
      body.projectId,
      decoded.uid,
      decoded.uid,
      role,
    );

    return NextResponse.json(
      {
        invite: {
          id: invite.id,
          projectId: body.projectId,
          role: invite.role,
          status: invite.status,
        },
        inviteLink: inviteUrl,
      },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error creating invite:", err);
    return NextResponse.json(
      { error: "Failed to create invite" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/builder/projects/invites?projectId=xxx
 * Get pending invites for a project. Uses projectInviteService.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 },
      );
    }

    // Verify user owns this project
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found or not authorized" },
        { status: 404 },
      );
    }

    const allInvites = await listProjectInvites(projectId);

    // Filter to pending only and format response
    const invites = allInvites
      .filter((inv) => inv.status === "pending")
      .map((inv) => ({
        id: inv.id,
        projectId: inv.projectId,
        inviterId: inv.inviterId,
        inviteeEmail: inv.inviteeEmail,
        role: inv.role,
        status: inv.status,
        createdAt: inv.createdAt.toISOString(),
      }));

    return NextResponse.json({ invites });
  } catch (err) {
    logger.error("Error fetching invites:", err);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 },
    );
  }
}
