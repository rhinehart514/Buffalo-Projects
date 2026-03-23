import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import type { DigestData } from "@/lib/digestEmail";

/**
 * GET /api/digest — Generate weekly digest data
 *
 * Auth: admin token OR x-api-key header matching DIGEST_API_KEY env var.
 * Returns structured JSON with this week's milestones, opportunities, and builder stats.
 */
export async function GET(request: Request) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await buildDigestData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("Error generating digest data:", err);
    return NextResponse.json(
      { error: "Failed to generate digest data" },
      { status: 500 },
    );
  }
}

// ── Auth ──────────────────────────────────────────────────────────────

async function authorizeRequest(request: Request): Promise<boolean> {
  // Check API key first (for cron jobs)
  const apiKey = request.headers.get("x-api-key");
  const digestKey = process.env["DIGEST_API_KEY"];
  if (digestKey && apiKey === digestKey) {
    return true;
  }

  // Fall back to admin auth
  const admin = await verifyAdmin(request);
  return admin !== null;
}

// ── Data ──────────────────────────────────────────────────────────────

function getTimestamp(d: unknown): number {
  if (d instanceof Date) {
    return d.getTime();
  }
  if (d && typeof d === "object" && "toDate" in d) {
    return (d as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof d === "string") {
    return new Date(d).getTime() || 0;
  }
  return Number(d ?? 0);
}

function getWeekOfDate(): string {
  // Monday of the current week (ISO week start)
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday = 1
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() + diff);
  return monday.toISOString().slice(0, 10);
}

async function buildDigestData(): Promise<DigestData> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Run queries in parallel for efficiency
  const [milestonesSnap, opportunitiesSnap, buildersSnap] = await Promise.all([
    adminDb
      .collection("submissions")
      .where("submittedAt", ">=", sevenDaysAgo)
      .orderBy("submittedAt", "desc")
      .get(),
    adminDb
      .collection("opportunities")
      .where("createdAt", ">=", sevenDaysAgo)
      .orderBy("createdAt", "desc")
      .get(),
    adminDb
      .collection("builders")
      .where("profilePublic", "==", true)
      .get(),
  ]);

  // Extract milestone data — need builder names for display
  const milestones = milestonesSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as {
      builderId: string;
      week: number;
      shipped: string;
      submittedAt: unknown;
    }),
  }));

  // Get unique builder IDs from milestones to look up names
  const builderIds = [...new Set(milestones.map((m) => m.builderId))];
  const builderMap = new Map<string, { name: string; handle: string }>();

  // Batch fetch builder profiles (Firestore getAll supports up to 500 refs)
  if (builderIds.length > 0) {
    const refs = builderIds.map((id) =>
      adminDb.collection("builders").doc(id),
    );
    const builderDocs = await adminDb.getAll(...refs);
    for (const doc of builderDocs) {
      if (doc.exists) {
        const data = doc.data() as {
          name?: string;
          handle?: string;
          profilePublic?: boolean;
        };
        if (data.profilePublic && data.name && data.handle) {
          builderMap.set(doc.id, { name: data.name, handle: data.handle });
        }
      }
    }
  }

  // Top 3 milestones from public builders, most recent first
  const topMilestones = milestones
    .filter((m) => builderMap.has(m.builderId))
    .slice(0, 3)
    .map((m) => {
      const builder = builderMap.get(m.builderId)!;
      return {
        builderName: builder.name,
        handle: builder.handle,
        week: m.week,
        shipped: m.shipped,
      };
    });

  // Opportunities
  const opportunities = opportunitiesSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as {
      title: string;
      organization: string;
      type: string;
      active: boolean;
      createdAt: unknown;
    }),
  }));

  const topOpportunities = opportunities
    .filter((o) => o.active !== false)
    .slice(0, 3)
    .map((o) => ({
      title: o.title,
      organization: o.organization,
      type: o.type,
    }));

  // Count active builders (those active within last 30 days)
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const activeBuilders = buildersSnap.docs.filter((d) => {
    const data = d.data() as { lastActiveAt?: unknown };
    return getTimestamp(data.lastActiveAt) > thirtyDaysAgo;
  }).length;

  return {
    weekOf: getWeekOfDate(),
    stats: {
      milestonesThisWeek: milestones.length,
      opportunitiesPosted: opportunities.length,
      activeBuilders,
    },
    topMilestones,
    topOpportunities,
  };
}
