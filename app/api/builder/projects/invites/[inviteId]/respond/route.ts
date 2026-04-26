import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ inviteId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { inviteId } = await context.params;

  try {
    const body = (await request.json()) as {
      token?: string;
      accept?: boolean;
    };

    if (typeof body.accept !== "boolean") {
      return NextResponse.json(
        { error: "accept (boolean) is required" },
        { status: 400 },
      );
    }

    // Find the invite by ID or token
    let inviteDoc;
    let inviteRef;
    let projectId: string;
    let projectOwnerId: string;

    if (body.token) {
      // Look up by token across all projects
      const inviteSnap = await adminDb
        .collectionGroup("invites")
        .where("inviteToken", "==", body.token)
        .where("status", "==", "pending")
        .limit(1)
        .get();

      if (inviteSnap.empty) {
        return NextResponse.json(
          { error: "Invite not found or already responded" },
          { status: 404 },
        );
      }

      inviteDoc = inviteSnap.docs[0]!;
      inviteRef = inviteDoc.ref;

      // Extract IDs from path
      const pathParts = inviteRef.path.split("/");
      projectOwnerId = pathParts[1]!;
      projectId = pathParts[3]!;
    } else {
      // Direct lookup by invite ID - need to know the project
      return NextResponse.json(
        { error: "token is required for invite lookup" },
        { status: 400 },
      );
    }

    const inviteData = inviteDoc.data();

    // Verify invite ID matches
    if (inviteDoc.id !== inviteId) {
      return NextResponse.json(
        { error: "Invite ID mismatch" },
        { status: 400 },
      );
    }

    // Check if user is responding to their own invite
    if (projectOwnerId === decoded.uid) {
      return NextResponse.json(
        { error: "Cannot respond to your own invite" },
        { status: 400 },
      );
    }

    // If email invite, verify the responder's email matches
    const inviteeEmail = inviteData["inviteeEmail"] as string | undefined;
    if (inviteeEmail) {
      // Get user's email from Firebase Auth
      const { getAuth } = await import("firebase-admin/auth");
      const userRecord = await getAuth().getUser(decoded.uid);

      if (userRecord.email?.toLowerCase() !== inviteeEmail.toLowerCase()) {
        return NextResponse.json(
          { error: "This invite was sent to a different email address" },
          { status: 403 },
        );
      }
    }

    const now = FieldValue.serverTimestamp();

    if (body.accept) {
      // Accept: Update invite status and add collaborator to project
      const batch = adminDb.batch();

      // Update invite
      batch.update(inviteRef, {
        status: "accepted",
        respondedAt: now,
        responderId: decoded.uid,
      });

      // Add collaborator to project
      const projectRef = adminDb
        .collection("builders")
        .doc(projectOwnerId)
        .collection("projects")
        .doc(projectId);

      batch.update(projectRef, {
        collaborators: FieldValue.arrayUnion({
          builderId: decoded.uid,
          role: inviteData["role"] as string,
          joinedAt: new Date(),
          invitedBy: projectOwnerId,
        }),
        lastActiveAt: now,
      });

      await batch.commit();

      logger.info("Invite accepted", {
        inviteId: inviteDoc.id,
        projectId,
        acceptedBy: decoded.uid,
      });

      return NextResponse.json({
        success: true,
        status: "accepted",
        projectId,
      });
    } else {
      // Decline: Just update invite status
      await inviteRef.update({
        status: "declined",
        respondedAt: now,
        responderId: decoded.uid,
      });

      logger.info("Invite declined", {
        inviteId: inviteDoc.id,
        projectId,
        declinedBy: decoded.uid,
      });

      return NextResponse.json({
        success: true,
        status: "declined",
      });
    }
  } catch (err) {
    logger.error("Error responding to invite:", err);
    return NextResponse.json(
      { error: "Failed to respond to invite" },
      { status: 500 },
    );
  }
}
