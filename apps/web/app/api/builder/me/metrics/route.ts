import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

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

const VALID_UNITS = ["usd", "count", "percent", "rating"] as const;
const MetricInput = z
  .object({
    projectId: z.string().trim().min(1).optional(),
    label: z.enum(VALID_LABELS),
    customLabel: z.string().trim().min(1).max(50).optional(),
    value: z.number().finite().nonnegative(),
    unit: z.enum(VALID_UNITS),
    recordedAt: z.string().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.label === "custom" && !value.customLabel) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "customLabel is required when label is 'custom'",
        path: ["customLabel"],
      });
    }
  });
type FirestoreTimestampValue = { toDate: () => Date };
const FirestoreTimestamp = z.custom<FirestoreTimestampValue>(() => true);
const StoredMetric = z.object({
  label: z.string().optional(),
  customLabel: z.string().optional(),
  value: z.number().finite().optional(),
  unit: z.string().optional(),
  source: z.string().optional(),
  projectId: z.string().optional(),
  recordedAt: FirestoreTimestamp.optional(),
});
type MetricListItem = {
  id: string;
  label: string | null;
  customLabel: string | null;
  value: number | null;
  unit: string | null;
  source: string | null;
  projectId: string | null;
  recordedAt: string | null;
};
type MetricWrite = {
  builderId: string;
  label: (typeof VALID_LABELS)[number];
  value: number;
  unit: (typeof VALID_UNITS)[number];
  source: "manual";
  recordedAt: Date;
  createdAt: ReturnType<typeof FieldValue.serverTimestamp>;
  projectId?: string;
  customLabel?: string;
};
type MetricsResponse =
  | { metrics: MetricListItem[]; nextCursor: string | null }
  | { metric: Omit<MetricWrite, "recordedAt"> & { id: string; recordedAt: string } }
  | { error: string };

function privateJson(body: MetricsResponse, status = 200) {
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

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const label = url.searchParams.get("label") ?? undefined;
  const since = url.searchParams.get("since") ?? undefined;
  const rawLimit = url.searchParams.get("limit");
  let limit = 50;
  if (rawLimit !== null) {
    const parsedLimit = z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .safeParse(rawLimit);
    if (!parsedLimit.success) {
      return privateJson(
        { error: "limit must be an integer between 1 and 100" },
        400,
      );
    }
    limit = parsedLimit.data;
  }
  const cursor = url.searchParams.get("cursor") ?? undefined;

  const metricLabel = z.enum(VALID_LABELS);
  if (label && !metricLabel.safeParse(label).success) {
    return privateJson({ error: "Invalid metric label" }, 400);
  }

  let query = metricsRef(decoded.uid)
    .orderBy("recordedAt", "desc")
    .limit(limit + 1);

  if (label) {
    query = metricsRef(decoded.uid)
      .where("label", "==", label)
      .orderBy("recordedAt", "desc")
      .limit(limit + 1);
  }

  if (since) {
    const sinceDate = new Date(since);
    if (!isNaN(sinceDate.getTime())) {
      query = query.where("recordedAt", ">=", sinceDate);
    } else {
      return privateJson({ error: "since must be a valid date" }, 400);
    }
  }

  if (cursor) {
    const cursorDate = new Date(cursor);
    if (!isNaN(cursorDate.getTime())) {
      query = query.startAfter(cursorDate);
    } else {
      return privateJson({ error: "cursor must be a valid date" }, 400);
    }
  }

  let snap;
  try {
    snap = await query.get();
  } catch {
    return privateJson({ error: "Failed to load metrics" }, 500);
  }
  const metrics = snap.docs.slice(0, limit).flatMap((d): MetricListItem[] => {
    // SAFETY: Firestore data is narrowed to the fields read below; malformed
    // values are represented as null instead of crossing the API boundary.
    const parsed = StoredMetric.safeParse(d.data());
    if (!parsed.success) {
      return [];
    }
    const data = parsed.data;
    const value = data.value ?? null;
    const recordedAt = toIso(data.recordedAt);
    return [
      {
        id: d.id,
        label: data.label ?? null,
        customLabel: data.customLabel ?? null,
        value,
        unit: data.unit ?? null,
        source: data.source ?? null,
        projectId: data.projectId ?? null,
        recordedAt,
      },
    ];
  });

  const hasMore = snap.docs.length > limit;
  const nextCursor = hasMore
    ? (metrics[metrics.length - 1]?.recordedAt ?? null)
    : null;

  return privateJson({ metrics, nextCursor });
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const raw = (await request.json().catch(() => null)) as unknown;
  const parsed = MetricInput.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid metric input" }, 400);
  }
  const body = parsed.data;
  const recordedAt = body.recordedAt ? new Date(body.recordedAt) : new Date();

  if (isNaN(recordedAt.getTime())) {
    return privateJson({ error: "recordedAt must be a valid ISO date" }, 400);
  }

  const payload: MetricWrite = {
    builderId: decoded.uid,
    label: body.label,
    value: body.value,
    unit: body.unit,
    source: "manual",
    recordedAt,
    createdAt: FieldValue.serverTimestamp(),
  };

  if (body.projectId) {
    payload.projectId = body.projectId;
  }

  if (body.customLabel) {
    payload.customLabel = body.customLabel;
  }

  let ref;
  try {
    ref = await metricsRef(decoded.uid).add(payload);
  } catch {
    return privateJson({ error: "Failed to save metric" }, 500);
  }

  return privateJson(
    {
      metric: {
        id: ref.id,
        ...payload,
        recordedAt: recordedAt.toISOString(),
      },
    },
    201,
  );
}
