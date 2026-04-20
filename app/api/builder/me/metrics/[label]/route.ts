import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import type { MetricLabel } from "@/types/accelerator";

interface Params {
  params: Promise<{ label: string }>;
}

const VALID_LABELS: MetricLabel[] = [
  "monthly_revenue",
  "followers",
  "subscribers",
  "orders",
  "reviews",
  "rating",
  "users",
  "mrr",
  "custom",
];

function metricsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("metrics");
}

export async function GET(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { label } = await params;
  if (!VALID_LABELS.includes(label as MetricLabel)) {
    return NextResponse.json(
      { error: "Invalid metric label" },
      { status: 400 },
    );
  }

  const snap = await metricsRef(decoded.uid)
    .where("label", "==", label)
    .orderBy("recordedAt", "asc")
    .limit(365)
    .get();

  const points: Array<{ recordedAt: string; value: number }> = [];
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let latest = 0;

  for (const doc of snap.docs) {
    const data = doc.data() as Record<string, unknown>;
    const value = data["value"] as number;
    const recordedAtField = data["recordedAt"] as
      | { toDate?: () => Date }
      | undefined;
    const recordedAt = recordedAtField?.toDate?.();

    if (recordedAt && typeof value === "number") {
      points.push({
        recordedAt: recordedAt.toISOString(),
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

  return NextResponse.json({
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
