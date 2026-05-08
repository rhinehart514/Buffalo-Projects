import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

// ── POST /api/analytics/clicks — public, no auth ────────────────────
// Records a click event (demo or github) for analytics.

export type ClickType = "demo" | "github";

interface ClickPayload {
  type: ClickType;
  handle: string;
  projectId?: string;
  projectTitle?: string;
  targetUrl?: string;
}

const EMPTY_CLICK_STATS = {
  demoClicks: 0,
  githubClicks: 0,
  total: 0,
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ClickPayload;

    if (!body.type || !["demo", "github"].includes(body.type)) {
      return NextResponse.json(
        { error: "type must be 'demo' or 'github'" },
        { status: 400 },
      );
    }

    if (!body.handle || typeof body.handle !== "string") {
      return NextResponse.json(
        { error: "handle is required" },
        { status: 400 },
      );
    }

    const handle = body.handle.trim().toLowerCase();
    if (handle.length === 0 || handle.length > 60) {
      return NextResponse.json({ error: "Invalid handle" }, { status: 400 });
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0]; // "YYYY-MM-DD"

    // Record individual click event
    await adminDb.collection("proof_clicks").add({
      type: body.type,
      handle,
      projectId: body.projectId || null,
      projectTitle: body.projectTitle || null,
      targetUrl: body.targetUrl || null,
      date,
      clickedAt: FieldValue.serverTimestamp(),
    });

    // Increment counter on builder doc
    const builderSnap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();

    if (!builderSnap.empty) {
      const field = body.type === "demo" ? "demoClicks" : "githubClicks";
      await builderSnap.docs[0]!.ref.update({
        [field]: FieldValue.increment(1),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error recording click:", err);
    return NextResponse.json(
      { error: "Failed to record click" },
      { status: 500 },
    );
  }
}

// ── GET /api/analytics/clicks?handle=xxx — authenticated ────────────
// Returns click stats. Builder can only see their own.

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const handle = url.searchParams.get("handle");

    if (!handle) {
      return NextResponse.json(
        { error: "handle query parameter is required" },
        { status: 400 },
      );
    }

    const requestedHandle = handle.trim().toLowerCase();
    const builderDoc = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .get();

    if (!builderDoc.exists) {
      return NextResponse.json(EMPTY_CLICK_STATS);
    }

    const builderHandle = String(builderDoc.data()?.["handle"] ?? "")
      .trim()
      .toLowerCase();
    if (!builderHandle || builderHandle !== requestedHandle) {
      logger.warn("Returning empty click stats for non-owned handle request", {
        uid: decoded.uid,
        requestedHandle,
      });
      return NextResponse.json(EMPTY_CLICK_STATS);
    }

    // Query all clicks for this handle
    const clicksSnap = await adminDb
      .collection("proof_clicks")
      .where("handle", "==", requestedHandle)
      .get();

    let demoClicks = 0;
    let githubClicks = 0;

    for (const doc of clicksSnap.docs) {
      const data = doc.data() as { type: ClickType };
      if (data.type === "demo") {
        demoClicks++;
      } else if (data.type === "github") {
        githubClicks++;
      }
    }

    return NextResponse.json({
      demoClicks,
      githubClicks,
      total: demoClicks + githubClicks,
    });
  } catch (err) {
    logger.error("Error fetching click stats:", err);
    return NextResponse.json(
      { error: "Failed to fetch click stats" },
      { status: 500 },
    );
  }
}
