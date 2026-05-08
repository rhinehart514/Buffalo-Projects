import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import { recordResponseEvent } from "@/services/launchControlService";
import { createViewNotification } from "@/services/profileViewService";
import type { CampaignChannel } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── POST /api/analytics/views — public, no auth ────────────────────
// Records a view on a builder's project page.

type ViewRequestBody = {
  handle?: string;
  projectId?: string | null;
  referrer?: string | null;
  viewerId?: string | null;
  viewerName?: string | null;
  viewerRole?: string | null;
  viewerAvatarUrl?: string | null;
  campaignId?: string | null;
  channel?: string | null;
};

const EMPTY_VIEW_STATS = {
  totalViews: 0,
  viewsByDay: {},
  topReferrers: {},
};

function isMissingFirestoreIndex(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return (
    message.includes("FAILED_PRECONDITION") &&
    message.toLowerCase().includes("index")
  );
}

export async function POST(request: Request) {
  try {
    let body: ViewRequestBody;

    try {
      body = (await request.json()) as ViewRequestBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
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

    // Extract referrer domain (strip to just hostname)
    let referrerDomain: string | null = null;
    if (body.referrer && typeof body.referrer === "string") {
      try {
        const url = new URL(body.referrer);
        referrerDomain = url.hostname.replace(/^www\./, "");
      } catch (_err) {
        // Invalid URL — ignore
      }
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0]; // "YYYY-MM-DD"

    // Build page view record with optional viewer info
    const viewData: Record<string, unknown> = {
      handle,
      projectId: typeof body.projectId === "string" ? body.projectId : null,
      referrerDomain,
      viewedAt: FieldValue.serverTimestamp(),
      date,
      campaignId: typeof body.campaignId === "string" ? body.campaignId : null,
      channel: typeof body.channel === "string" ? body.channel : null,
    };

    // Add viewer info if authenticated
    if (body.viewerId) {
      viewData["viewerId"] = body.viewerId;
      viewData["viewerName"] = body.viewerName || null;
      viewData["viewerRole"] = body.viewerRole || null;
      viewData["viewerAvatarUrl"] = body.viewerAvatarUrl || null;
    }

    await adminDb.collection("page_views").add(viewData);

    // Increment profileViews on the builder doc (fire-and-forget best effort)
    const builderSnap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();

    if (!builderSnap.empty) {
      const builderDoc = builderSnap.docs[0]!;
      const builderId = builderDoc.id;

      await builderDoc.ref.update({
        profileViews: FieldValue.increment(1),
      });

      await recordResponseEvent(builderId, {
        campaignId:
          typeof body.campaignId === "string" ? body.campaignId : undefined,
        projectId:
          typeof body.projectId === "string" ? body.projectId : undefined,
        type: "page_view",
        channel:
          typeof body.channel === "string"
            ? (body.channel as CampaignChannel)
            : undefined,
        metadata: {
          handle,
          referrerDomain,
          viewerRole: body.viewerRole || null,
        },
      });

      // Don't notify builders of their own views
      if (body.viewerId !== builderId) {
        // Fire-and-forget: create aggregated view notification
        void createViewNotification({
          builderId,
          handle,
          viewerId: body.viewerId || null,
          viewerName: body.viewerName || null,
          viewerRole: body.viewerRole || null,
          viewerAvatarUrl: body.viewerAvatarUrl || null,
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error recording page view:", err);
    return NextResponse.json(
      { error: "Failed to record view" },
      { status: 500 },
    );
  }
}

// ── GET /api/analytics/views?handle=xxx — authenticated ────────────
// Returns view stats for the last 7 days. Builder can only see their own.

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
      return NextResponse.json(EMPTY_VIEW_STATS);
    }

    const builderHandle = String(builderDoc.data()?.["handle"] ?? "")
      .trim()
      .toLowerCase();
    if (!builderHandle || builderHandle !== requestedHandle) {
      logger.warn("Returning empty view stats for non-owned handle request", {
        uid: decoded.uid,
        requestedHandle,
      });
      return NextResponse.json(EMPTY_VIEW_STATS);
    }

    // Query views from the last 7 days
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const startDate = sevenDaysAgo.toISOString().split("T")[0]!;

    const viewsSnap = await adminDb
      .collection("page_views")
      .where("handle", "==", requestedHandle)
      .where("date", ">=", startDate)
      .orderBy("date", "desc")
      .get();

    let totalViews = 0;
    const viewsByDay: Record<string, number> = {};
    const referrerCounts: Record<string, number> = {};

    for (const doc of viewsSnap.docs) {
      const data = doc.data() as {
        date: string;
        referrerDomain: string | null;
      };
      totalViews++;
      viewsByDay[data.date] = (viewsByDay[data.date] ?? 0) + 1;

      if (data.referrerDomain) {
        referrerCounts[data.referrerDomain] =
          (referrerCounts[data.referrerDomain] ?? 0) + 1;
      }
    }

    // Top 5 referrers
    const topReferrers: Record<string, number> = {};
    const sorted = Object.entries(referrerCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
    for (const [domain, count] of sorted) {
      topReferrers[domain] = count;
    }

    return NextResponse.json({
      totalViews,
      viewsByDay,
      topReferrers,
    });
  } catch (err) {
    if (isMissingFirestoreIndex(err)) {
      logger.warn(
        "Returning empty view stats while Firestore index is missing",
        err,
      );
      return NextResponse.json(EMPTY_VIEW_STATS);
    }

    logger.error("Error fetching view stats:", err);
    return NextResponse.json(
      { error: "Failed to fetch view stats" },
      { status: 500 },
    );
  }
}
