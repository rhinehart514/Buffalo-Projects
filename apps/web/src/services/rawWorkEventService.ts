import { FieldValue, type Query } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { rawWorkEventId } from "@/services/normalizers/ids";
import type {
  RawWorkEvent,
  RawWorkEventExtractionStatus,
  RawWorkEventSource,
  WorkActivityHeatMapDay,
} from "@/types/domain";

const MAX_PROVIDER_DEPTH = 3;
const MAX_PROVIDER_KEYS = 40;
const MAX_PROVIDER_ARRAY = 20;
const MAX_PROVIDER_STRING = 500;
const REDACTED = "[redacted]";
const SENSITIVE_KEY_RE =
  /token|secret|authorization|password|prompt|path|cwd|home|directory/i;

function rawWorkEventsRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("rawWorkEvents");
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return value;
  }
  if (value && typeof value === "object" && "toDate" in value) {
    const date = (value as { toDate?: () => Date }).toDate?.();
    return date instanceof Date ? date : undefined;
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

function stripUndefined(
  value: Record<string, unknown>,
): Record<string, unknown> {
  for (const key of Object.keys(value)) {
    if (value[key] === undefined) {
      delete value[key];
    }
  }
  return value;
}

function sanitizeProviderValue(
  key: string,
  value: unknown,
  depth: number,
): unknown {
  if (SENSITIVE_KEY_RE.test(key)) {
    return REDACTED;
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return value;
  }
  if (typeof value === "string") {
    return value.length > MAX_PROVIDER_STRING
      ? `${value.slice(0, MAX_PROVIDER_STRING)}...`
      : value;
  }
  if (Array.isArray(value)) {
    if (depth >= MAX_PROVIDER_DEPTH) {
      return "[array]";
    }
    return value
      .slice(0, MAX_PROVIDER_ARRAY)
      .map((item, index) =>
        sanitizeProviderValue(String(index), item, depth + 1),
      )
      .filter((item) => item !== undefined);
  }
  if (typeof value === "object") {
    if (depth >= MAX_PROVIDER_DEPTH) {
      return "[object]";
    }
    const output: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(
      value as Record<string, unknown>,
    ).slice(0, MAX_PROVIDER_KEYS)) {
      const sanitized = sanitizeProviderValue(childKey, childValue, depth + 1);
      if (sanitized !== undefined) {
        output[childKey] = sanitized;
      }
    }
    return output;
  }
  if (typeof value === "symbol") {
    return value.description ? `[symbol:${value.description}]` : "[symbol]";
  }
  if (typeof value === "function") {
    return "[function]";
  }
  return undefined;
}

function sanitizeProviderData(
  data?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!data) {
    return undefined;
  }
  return sanitizeProviderValue("providerData", data, 0) as Record<
    string,
    unknown
  >;
}

function hydrateRawWorkEvent(
  id: string,
  raw: Record<string, unknown>,
): RawWorkEvent {
  const occurredAt = toDate(raw["occurredAt"]) ?? new Date();
  const createdAt = toDate(raw["createdAt"]) ?? new Date();
  return {
    id,
    builderId: raw["builderId"] as string,
    source: raw["source"] as RawWorkEventSource,
    sourceRef: raw["sourceRef"] as string,
    occurredAt,
    dateKey: (raw["dateKey"] as string | undefined) ?? toDateKey(occurredAt),
    projectId: raw["projectId"] as string | undefined,
    externalProjectRefId: raw["externalProjectRefId"] as string | undefined,
    contributionRequestId: raw["contributionRequestId"] as string | undefined,
    rawTitle: raw["rawTitle"] as string | undefined,
    rawSummary: raw["rawSummary"] as string | undefined,
    rawUrl: raw["rawUrl"] as string | undefined,
    providerData: raw["providerData"] as Record<string, unknown> | undefined,
    extractionStatus:
      (raw["extractionStatus"] as RawWorkEventExtractionStatus | undefined) ??
      "pending",
    visibility: "private",
    createdAt,
  };
}

export function sourceGroupForRawEvent(
  source: RawWorkEventSource,
): keyof WorkActivityHeatMapDay["sources"] {
  if (source.startsWith("github_")) {
    return "github";
  }
  if (source === "mcp_call") {
    return "mcp";
  }
  if (source === "cli_push") {
    return "cli";
  }
  if (source === "artifact_parse") {
    return "artifact";
  }
  return "manual";
}

export async function createRawWorkEventIdempotent(
  builderId: string,
  data: {
    source: RawWorkEventSource;
    sourceRef: string;
    occurredAt?: Date;
    projectId?: string;
    externalProjectRefId?: string;
    contributionRequestId?: string;
    rawTitle?: string;
    rawSummary?: string;
    rawUrl?: string;
    providerData?: Record<string, unknown>;
    extractionStatus?: RawWorkEventExtractionStatus;
  },
): Promise<{ id: string; created: boolean }> {
  const occurredAt = data.occurredAt ?? new Date();
  const id = rawWorkEventId(builderId, data.source, data.sourceRef);
  const payload = stripUndefined({
    builderId,
    source: data.source,
    sourceRef: data.sourceRef,
    occurredAt,
    dateKey: toDateKey(occurredAt),
    projectId: data.projectId,
    externalProjectRefId: data.externalProjectRefId,
    contributionRequestId: data.contributionRequestId,
    rawTitle: data.rawTitle,
    rawSummary: data.rawSummary,
    rawUrl: data.rawUrl,
    providerData: sanitizeProviderData(data.providerData),
    extractionStatus: data.extractionStatus ?? "pending",
    visibility: "private",
    createdAt: FieldValue.serverTimestamp(),
  });

  try {
    await rawWorkEventsRef(builderId).doc(id).create(payload);
    return { id, created: true };
  } catch (err) {
    const code = (err as { code?: number | string }).code;
    if (code === 6 || code === "already-exists") {
      return { id, created: false };
    }
    throw err;
  }
}

export async function getRawWorkEvents(
  builderId: string,
  opts?: {
    limit?: number;
    from?: Date;
    to?: Date;
    source?: RawWorkEventSource;
  },
): Promise<RawWorkEvent[]> {
  let query: Query = rawWorkEventsRef(builderId).orderBy("occurredAt", "desc");
  if (opts?.source) {
    query = query.where("source", "==", opts.source);
  }
  if (opts?.from) {
    query = query.where("occurredAt", ">=", opts.from);
  }
  if (opts?.to) {
    query = query.where("occurredAt", "<=", opts.to);
  }
  if (opts?.limit) {
    query = query.limit(opts.limit);
  }

  const snap = await query.get();
  return snap.docs.map((doc) =>
    hydrateRawWorkEvent(doc.id, doc.data() as Record<string, unknown>),
  );
}

export async function getWorkActivityHeatMap(
  builderId: string,
  opts?: { days?: number; from?: Date; to?: Date },
): Promise<WorkActivityHeatMapDay[]> {
  const days = Math.max(1, Math.min(opts?.days ?? 91, 366));
  const from =
    opts?.from ?? new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  const events = await getRawWorkEvents(builderId, {
    from,
    to: opts?.to,
    limit: days * 100,
  });
  const byDate = new Map<string, WorkActivityHeatMapDay>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - offset);
    const dateKey = toDateKey(d);
    byDate.set(dateKey, {
      dateKey,
      total: 0,
      sources: { github: 0, mcp: 0, cli: 0, manual: 0, artifact: 0 },
    });
  }

  for (const event of events) {
    const day =
      byDate.get(event.dateKey) ??
      ({
        dateKey: event.dateKey,
        total: 0,
        sources: { github: 0, mcp: 0, cli: 0, manual: 0, artifact: 0 },
      } satisfies WorkActivityHeatMapDay);
    day.total += 1;
    day.sources[sourceGroupForRawEvent(event.source)] += 1;
    byDate.set(event.dateKey, day);
  }

  return [...byDate.values()].sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey),
  );
}
