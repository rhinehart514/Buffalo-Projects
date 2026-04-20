import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";
import type { MetricLabel, MetricUnit } from "@/types/accelerator";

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

const VALID_UNITS: MetricUnit[] = ["usd", "count", "percent", "rating"];

function metricsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("metrics");
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const label = url.searchParams.get("label") ?? undefined;
  const since = url.searchParams.get("since") ?? undefined;
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50"), 100);
  const cursor = url.searchParams.get("cursor") ?? undefined;

  let query = metricsRef(decoded.uid)
    .orderBy("recordedAt", "desc")
    .limit(limit + 1);

  if (label && VALID_LABELS.includes(label as MetricLabel)) {
    query = metricsRef(decoded.uid)
      .where("label", "==", label)
      .orderBy("recordedAt", "desc")
      .limit(limit + 1);
  }

  if (since) {
    const sinceDate = new Date(since);
    if (!isNaN(sinceDate.getTime())) {
      query = query.where("recordedAt", ">=", sinceDate);
    }
  }

  if (cursor) {
    const cursorDate = new Date(cursor);
    if (!isNaN(cursorDate.getTime())) {
      query = query.startAfter(cursorDate);
    }
  }

  const snap = await query.get();
  const metrics = snap.docs.slice(0, limit).map((d) => {
    const data = d.data() as Record<string, unknown>;
    const recordedAtField = data["recordedAt"] as
      | { toDate?: () => Date }
      | undefined;
    return {
      id: d.id,
      label: data["label"],
      customLabel: data["customLabel"] ?? null,
      value: data["value"],
      unit: data["unit"],
      source: data["source"],
      projectId: data["projectId"] ?? null,
      recordedAt: recordedAtField?.toDate?.()?.toISOString() ?? null,
    };
  });

  const hasMore = snap.docs.length > limit;
  const nextCursor = hasMore
    ? metrics[metrics.length - 1]?.recordedAt ?? null
    : null;

  return NextResponse.json({ metrics, nextCursor });
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    projectId?: string;
    label?: string;
    customLabel?: string;
    value?: number;
    unit?: string;
    recordedAt?: string;
  };

  if (!body.label || !VALID_LABELS.includes(body.label as MetricLabel)) {
    return NextResponse.json(
      { error: "label must be one of: " + VALID_LABELS.join(", ") },
      { status: 400 },
    );
  }

  if (body.label === "custom" && !body.customLabel) {
    return NextResponse.json(
      { error: "customLabel is required when label is 'custom'" },
      { status: 400 },
    );
  }

  if (typeof body.value !== "number" || body.value < 0) {
    return NextResponse.json(
      { error: "value must be a non-negative number" },
      { status: 400 },
    );
  }

  if (!body.unit || !VALID_UNITS.includes(body.unit as MetricUnit)) {
    return NextResponse.json(
      { error: "unit must be one of: " + VALID_UNITS.join(", ") },
      { status: 400 },
    );
  }

  const recordedAt = body.recordedAt
    ? new Date(body.recordedAt)
    : new Date();

  if (isNaN(recordedAt.getTime())) {
    return NextResponse.json(
      { error: "recordedAt must be a valid ISO date" },
      { status: 400 },
    );
  }

  const payload: Record<string, unknown> = {
    builderId: decoded.uid,
    label: body.label,
    value: body.value,
    unit: body.unit,
    source: "manual",
    recordedAt,
    createdAt: FieldValue.serverTimestamp(),
  };

  if (body.projectId) {
    payload["projectId"] = body.projectId;
  }

  if (body.customLabel) {
    payload["customLabel"] = body.customLabel.slice(0, 50);
  }

  const ref = await metricsRef(decoded.uid).add(payload);

  return NextResponse.json(
    {
      metric: {
        id: ref.id,
        ...payload,
        recordedAt: recordedAt.toISOString(),
      },
    },
    { status: 201 },
  );
}
