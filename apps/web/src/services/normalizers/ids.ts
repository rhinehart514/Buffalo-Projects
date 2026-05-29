import crypto from "node:crypto";

import type { RawWorkEventSource, WorkEntrySource } from "@/types/domain";

/**
 * Deterministic WorkEntry id: `hash(builderId + source + sourceRef)`.
 * Guarantees at most one WorkEntry per external event.
 */
export function workEntryId(
  builderId: string,
  source: WorkEntrySource,
  sourceRef: string,
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${source}|${sourceRef}`)
    .digest("hex");
  // 32 hex chars is plenty for collision resistance + shorter than full 64.
  return `we_${hash.slice(0, 32)}`;
}

/**
 * Deterministic RawWorkEvent id: `hash(builderId + source + sourceRef)`.
 * Raw events are the private source ledger behind owner-side activity views.
 */
export function rawWorkEventId(
  builderId: string,
  source: RawWorkEventSource,
  sourceRef: string,
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${source}|${sourceRef}`)
    .digest("hex");
  return `rwe_${hash.slice(0, 32)}`;
}

/**
 * Deterministic Metric id for rolled-up / period-keyed metrics.
 * Pass a bucket key (e.g. 'monthly' + ISO month).
 */
export function metricId(
  builderId: string,
  label: string,
  periodKey: string,
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${label}|${periodKey}`)
    .digest("hex");
  return `m_${hash.slice(0, 32)}`;
}

/**
 * Deterministic Milestone id for milestones sourced from external events
 * (e.g. a tagged GitHub commit). Guarantees at most one milestone per
 * (builder, source, sourceRef) triple so re-delivered webhooks are a noop.
 */
export function externalMilestoneId(
  builderId: string,
  source: string,
  sourceRef: string,
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${source}|${sourceRef}`)
    .digest("hex");
  return `ms_${hash.slice(0, 32)}`;
}
