import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { orgId } = await params;

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const orgData = orgSnap.data() as Record<string, unknown>;
  const memberUids = (orgData["memberUids"] ?? []) as string[];

  const decoded = await requireRole(request, "admin");
  const isAdmin = decoded !== null;

  if (!isAdmin) {
    const authDecoded = await requireRole(request, "builder");
    if (!authDecoded || !memberUids.includes(authDecoded.uid)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const body = (await request.json()) as {
    email?: string;
    action?: "add" | "remove";
  };

  if (!body.email) {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }

  if (!body.action || !["add", "remove"].includes(body.action)) {
    return NextResponse.json(
      { error: "action must be 'add' or 'remove'" },
      { status: 400 },
    );
  }

  const email = body.email.toLowerCase().trim();

  let targetUid: string | null = null;
  try {
    const userRecord = await adminAuth.getUserByEmail(email);
    targetUid = userRecord.uid;
  } catch {
    if (body.action === "add") {
      const pendingRef = adminDb
        .collection("organizations")
        .doc(orgId)
        .collection("pendingMembers")
        .doc();

      await pendingRef.set({
        email,
        invitedAt: FieldValue.serverTimestamp(),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      });

      return NextResponse.json({
        success: true,
        pending: true,
        message: "User not found. Pending membership created for 14 days.",
      });
    } else {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
  }

  const orgRef = adminDb.collection("organizations").doc(orgId);

  if (body.action === "add") {
    if (memberUids.includes(targetUid)) {
      return NextResponse.json(
        { error: "User is already a member" },
        { status: 400 },
      );
    }

    await orgRef.update({
      memberUids: FieldValue.arrayUnion(targetUid),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    if (!memberUids.includes(targetUid)) {
      return NextResponse.json(
        { error: "User is not a member" },
        { status: 400 },
      );
    }

    await orgRef.update({
      memberUids: FieldValue.arrayRemove(targetUid),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  return NextResponse.json({ success: true });
}
