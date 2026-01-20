/**
 * EdWorkspace API Routes
 *
 * POST /api/educator/workspace - Create a new workspace
 * GET /api/educator/workspace - List workspaces for authenticated user
 */

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { edWorkspaceService } from "@/services/edWorkspaceService";
import { logger } from "@/utils/logger";

const CreateWorkspaceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  semester: z.string().max(50).optional(),
  studentVisibility: z.enum(["private", "workspace"]).optional(),
});

async function getAuthenticatedUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("firebase-auth-token");

  if (!sessionCookie?.value) {
    return null;
  }

  // Parse the JWT to extract user ID (simplified - in production use Firebase Admin SDK)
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

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const body = (await request.json()) as unknown;
    const parsed = CreateWorkspaceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const workspace = await edWorkspaceService.createWorkspace(
      userId,
      parsed.data,
    );

    return NextResponse.json({ success: true, workspace });
  } catch (error) {
    logger.error("Failed to create workspace", error);
    return NextResponse.json(
      { error: "Failed to create workspace" },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    // Get both owned and enrolled workspaces
    const [ownedWorkspaces, enrolledWorkspaces] = await Promise.all([
      edWorkspaceService.listEducatorWorkspaces(userId),
      edWorkspaceService.listEnrolledWorkspaces(userId),
    ]);

    return NextResponse.json({
      success: true,
      owned: ownedWorkspaces,
      enrolled: enrolledWorkspaces,
    });
  } catch (error) {
    logger.error("Failed to list workspaces", error);
    return NextResponse.json(
      { error: "Failed to list workspaces" },
      { status: 500 },
    );
  }
}
