// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// METRIC SERVICE
// Time-series metric rows. Deterministic ids for aggregate rows prevent
// duplicates across cron reruns.
// Storage: builders/{uid}/metrics/{metricId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { metricId } from "@/services/normalizers/ids";
import type { Metric } from "@/types/accelerator";

function metricsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("metrics");
}

export interface WriteMetricInput {
  builderId: string;
  projectId?: string;
  label: Metric["label"];
  customLabel?: string;
  value: number;
  unit: Metric["unit"];
  source: Metric["source"];
  periodStart?: Date;
  periodEnd?: Date;
  sourceRef?: string;
  /** If provided, upsert under deterministic id (prevents duplicates on re-run). */
  bucketKey?: string;
}

export async function writeMetric(input: WriteMetricInput): Promise<string> {
  const id = input.bucketKey
    ? metricId(input.builderId, input.label, input.bucketKey)
    : metricsRef(input.builderId).doc().id;

  const data: Record<string, unknown> = {
    builderId: input.builderId,
    label: input.label,
    value: input.value,
    unit: input.unit,
    source: input.source,
    recordedAt: FieldValue.serverTimestamp(),
  };
  if (input.projectId) {
    data["projectId"] = input.projectId;
  }
  if (input.customLabel) {
    data["customLabel"] = input.customLabel;
  }
  if (input.periodStart) {
    data["periodStart"] = input.periodStart;
  }
  if (input.periodEnd) {
    data["periodEnd"] = input.periodEnd;
  }
  if (input.sourceRef) {
    data["sourceRef"] = input.sourceRef;
  }

  await metricsRef(input.builderId).doc(id).set(data, { merge: true });
  return id;
}

/** Monthly bucket key like '2026-04' for metricId hashing. */
export function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}
