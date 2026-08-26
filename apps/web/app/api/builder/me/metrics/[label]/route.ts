import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ label: string }>;
}

const VALID_LABELS = [
  "monthly_revenue",
  "followers",
  "subscribers",
  "orders",
  "reviews",
  "rating",
  "users",
  "mrr",
  "custom",
 ] as const;
type FirestoreTimestampValue = { toDate: () => Date };
const FirestoreTimestamp = z.custom<FirestoreTimestampValue>(() => true);
const StoredMetric = z.object({
  value: z.number().finite(),
  recordedAt: FirestoreTimestamp.optional(),
});
type MetricTrendResponse =
  | {
      points: Array<{ recordedAt: string; value: number }>;
      aggregation: {
        min: number;
        max: number;
        avg: number;
        latest: number;
        delta30d: number;
      };
    }
  | { error: string };

function privateJson(body: MetricTrendResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function metricsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("metrics");
}

function toIso(value: FirestoreTimestampValue | undefined): string | null {
  try {
    const date = value?.toDate();
    return date !== undefined && !Number.isNaN(date.getTime())
      ? date.toISOString()
      : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { label } = await params;
  if (!z.enum(VALID_LABELS).safeParse(label).success) {
    return privateJson({ error: "Invalid metric label" }, 400);
  }

  let snap;
  try {
    snap = await metricsRef(decoded.uid)
      .where("label", "==", label)
      .orderBy("recordedAt", "asc")
      .limit(365)
      .get();
  } catch {
    return privateJson({ error: "Failed to load metric history" }, 500);
  }

  const points: Array<{ recordedAt: string; value: number }> = [];
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let latest = 0;

  for (const doc of snap.docs) {
    // SAFETY: Firestore data is narrowed to the fields read below; malformed
    // values are skipped before entering the aggregate.
    const parsed = StoredMetric.safeParse(doc.data());
    const value = parsed.success ? parsed.data.value : null;
    const recordedAt = toIso(parsed.success ? parsed.data.recordedAt : undefined);

    if (recordedAt && value !== null) {
      points.push({
        recordedAt,
        value,
      });
      min = Math.min(min, value);
      max = Math.max(max, value);
      sum += value;
      latest = value;
    }
  }

  const avg = points.length > 0 ? sum / points.length : 0;

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentPoints = points.filter(
    (p) => new Date(p.recordedAt) >= thirtyDaysAgo,
  );
  const delta30d =
    recentPoints.length >= 2
      ? recentPoints[recentPoints.length - 1]!.value - recentPoints[0]!.value
      : 0;

  return privateJson({
    points,
    aggregation: {
      min: points.length > 0 ? min : 0,
      max: points.length > 0 ? max : 0,
      avg: Math.round(avg * 100) / 100,
      latest,
      delta30d,
    },
  });
}
