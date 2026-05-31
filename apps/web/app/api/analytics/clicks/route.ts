import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

// ── POST /api/analytics/clicks — public, no auth ────────────────────
// Records project source clicks for analytics.

export type ClickType = "demo" | "github" | "supporting" | "contact" | "share";

interface ClickPayload {
  type: ClickType;
  handle: string;
  projectId?: string;
  channel?: string;
  projectTitle?: string;
  targetUrl?: string;
}

const EMPTY_CLICK_STATS = {
  demoClicks: 0,
  githubClicks: 0,
  supportingClicks: 0,
  contactClicks: 0,
  shareClicks: 0,
  total: 0,
};

const CLICK_TYPES: ClickType[] = [
  "demo",
  "github",
  "supporting",
  "contact",
  "share",
];

const CLICK_COUNTER_FIELDS: Record<ClickType, string> = {
  demo: "demoClicks",
  github: "githubClicks",
  supporting: "supportingClicks",
  contact: "contactClicks",
  share: "shareClicks",
};

export async function POST(request: Request) {
  try {
    const ip = ipIdentifier(request);
    const burst = await enforce("api.analytics-public-min", ip);
    if (burst) {
      return burst;
    }
    const daily = await enforce("api.analytics-public-day", ip);
    if (daily) {
      return daily;
    }

    const body = (await request.json()) as ClickPayload;

    if (!body.type || !CLICK_TYPES.includes(body.type)) {
      return NextResponse.json(
        {
          error:
            "type must be 'demo', 'github', 'supporting', 'contact', or 'share'",
        },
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
      channel: body.channel || null,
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
      const builderDoc = builderSnap.docs[0]!;
      const field = CLICK_COUNTER_FIELDS[body.type];
      await builderDoc.ref.update({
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
    let supportingClicks = 0;
    let contactClicks = 0;
    let shareClicks = 0;

    for (const doc of clicksSnap.docs) {
      const data = doc.data() as { type: ClickType };
      if (data.type === "demo") {
        demoClicks++;
      } else if (data.type === "github") {
        githubClicks++;
      } else if (data.type === "supporting") {
        supportingClicks++;
      } else if (data.type === "contact") {
        contactClicks++;
      } else if (data.type === "share") {
        shareClicks++;
      }
    }

    return NextResponse.json({
      demoClicks,
      githubClicks,
      supportingClicks,
      contactClicks,
      shareClicks,
      total:
        demoClicks +
        githubClicks +
        supportingClicks +
        contactClicks +
        shareClicks,
    });
  } catch (err) {
    logger.error("Error fetching click stats:", err);
    return NextResponse.json(
      { error: "Failed to fetch click stats" },
      { status: 500 },
    );
  }
}
