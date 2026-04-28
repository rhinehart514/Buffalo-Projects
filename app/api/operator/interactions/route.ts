import type { Timestamp } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { forbidden } from "@/lib/appError";
import { enforce } from "@/lib/rateLimit";
import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface InteractionDoc {
  viewed?: boolean;
  viewedAt?: Timestamp;
  interested?: boolean;
  interestedAt?: Timestamp;
  saved?: boolean;
  savedAt?: Timestamp;
}

export interface OperatorInteraction {
  builderId: string;
  type: "viewed" | "interested" | "saved";
  createdAt: string;
}

/**
 * GET /api/operator/interactions
 * Fetch all interactions for the current operator.
 */
export async function GET(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — operator access required");
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const snap = await adminDb
      .collection("operatorInteractions")
      .doc(decoded.uid)
      .collection("builders")
      .get();

    const interactions: OperatorInteraction[] = [];

    for (const doc of snap.docs) {
      const data = doc.data() as InteractionDoc;
      if (data.viewed) {
        interactions.push({
          builderId: doc.id,
          type: "viewed",
          createdAt: data.viewedAt?.toDate?.().toISOString() ?? "",
        });
      }
      if (data.interested) {
        interactions.push({
          builderId: doc.id,
          type: "interested",
          createdAt: data.interestedAt?.toDate?.().toISOString() ?? "",
        });
      }
      if (data.saved) {
        interactions.push({
          builderId: doc.id,
          type: "saved",
          createdAt: data.savedAt?.toDate?.().toISOString() ?? "",
        });
      }
    }

    return NextResponse.json({ interactions });
  } catch (err) {
    logger.error("Error fetching operator interactions:", err);
    return NextResponse.json(
      { error: "Failed to fetch interactions" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/operator/interactions
 * Record an interaction (viewed, interested, saved).
 */
export async function POST(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — operator access required");
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const body = (await request.json()) as {
      builderId?: string;
      type?: "viewed" | "interested" | "saved";
    };
    const { builderId, type } = body;

    if (!builderId || !type) {
      return NextResponse.json(
        { error: "Missing builderId or type" },
        { status: 400 },
      );
    }

    if (!["viewed", "interested", "saved"].includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    const docRef = adminDb
      .collection("operatorInteractions")
      .doc(decoded.uid)
      .collection("builders")
      .doc(builderId);

    const updateData: Record<string, unknown> = {
      [type]: true,
      [`${type}At`]: FieldValue.serverTimestamp(),
    };

    await docRef.set(updateData, { merge: true });

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error recording operator interaction:", err);
    return NextResponse.json(
      { error: "Failed to record interaction" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/operator/interactions
 * Remove an interaction (interested, saved — viewed is permanent).
 */
export async function DELETE(request: Request) {
  const decoded = await requireRole(request, "partner-employer");
  if (!decoded) {
    return forbidden("Forbidden — operator access required");
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const body = (await request.json()) as {
      builderId?: string;
      type?: "interested" | "saved";
    };
    const { builderId, type } = body;

    if (!builderId || !type) {
      return NextResponse.json(
        { error: "Missing builderId or type" },
        { status: 400 },
      );
    }

    // Don't allow removing "viewed" — it's permanent
    if (!["interested", "saved"].includes(type)) {
      return NextResponse.json(
        { error: "Can only remove interested or saved" },
        { status: 400 },
      );
    }

    const docRef = adminDb
      .collection("operatorInteractions")
      .doc(decoded.uid)
      .collection("builders")
      .doc(builderId);

    const updateData: Record<string, unknown> = {
      [type]: false,
      [`${type}At`]: FieldValue.delete(),
    };

    await docRef.update(updateData);

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error removing operator interaction:", err);
    return NextResponse.json(
      { error: "Failed to remove interaction" },
      { status: 500 },
    );
  }
}
