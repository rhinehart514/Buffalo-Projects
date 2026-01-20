/**
 * EdWorkspace Code-Specific API Routes
 *
 * GET /api/educator/workspace/[code] - Get workspace details
 * PUT /api/educator/workspace/[code] - Update workspace settings
 * DELETE /api/educator/workspace/[code] - Delete workspace
 * POST /api/educator/workspace/[code] - Join workspace (for students)
 */

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { edWorkspaceService } from "@/services/edWorkspaceService";
import { logger } from "@/utils/logger";

const UpdateWorkspaceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  semester: z.string().max(50).optional(),
  studentVisibility: z.enum(["private", "workspace"]).optional(),
});

const JoinWorkspaceSchema = z.object({
  projectCode: z.string().optional(),
  email: z.string().email().optional(),
  displayName: z.string().optional(),
});

async function getAuthenticatedUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("firebase-auth-token");

  if (!sessionCookie?.value) {
    return null;
  }

  try {
    const parts = sessionCookie.value.split(".");
    const payload = parts[1];
    if (!payload) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, "base64").toString()) as {
      user_id?: string;
    };
    return decoded.user_id ?? null;
  } catch {
    return null;
  }
}

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const { code } = await context.params;
    const workspace = await edWorkspaceService.getWorkspaceWithProjects(code);

    if (!workspace) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 },
      );
    }

    // Check if user is owner or participant
    const isOwner = workspace.educatorId === userId;
    const isParticipant = workspace.participantIds.includes(userId);

    if (!isOwner && !isParticipant) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // If participant, filter projects based on visibility
    let projects = workspace.projects;
    if (!isOwner && workspace.studentVisibility === "private") {
      // Only show user's own project
      projects = projects.filter((p) => p.userId === userId);
    }

    return NextResponse.json({
      success: true,
      workspace: { ...workspace, projects },
      role: isOwner ? "owner" : "participant",
    });
  } catch (error) {
    logger.error("Failed to get workspace", error);
    return NextResponse.json(
      { error: "Failed to get workspace" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const { code } = await context.params;
    const body = (await request.json()) as unknown;
    const parsed = UpdateWorkspaceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const workspace = await edWorkspaceService.updateWorkspace(
      code,
      userId,
      parsed.data,
    );

    if (!workspace) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, workspace });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Only the workspace owner")
    ) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    logger.error("Failed to update workspace", error);
    return NextResponse.json(
      { error: "Failed to update workspace" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const { code } = await context.params;
    const success = await edWorkspaceService.deleteWorkspace(code, userId);

    if (!success) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Only the workspace owner")
    ) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    logger.error("Failed to delete workspace", error);
    return NextResponse.json(
      { error: "Failed to delete workspace" },
      { status: 500 },
    );
  }
}

// POST is used for joining a workspace
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const { code } = await context.params;
    const body = (await request.json()) as unknown;
    const parsed = JoinWorkspaceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const result = await edWorkspaceService.joinWorkspace(
      userId,
      {
        email: parsed.data.email ?? null,
        displayName: parsed.data.displayName ?? null,
      },
      code,
      parsed.data.projectCode,
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, workspace: result.workspace });
  } catch (error) {
    logger.error("Failed to join workspace", error);
    return NextResponse.json(
      { error: "Failed to join workspace" },
      { status: 500 },
    );
  }
}
