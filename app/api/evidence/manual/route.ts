import crypto from "node:crypto";

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { enforce } from "@/lib/rateLimit";
import {
  detectMimeFromMagicBytes,
  uploadEvidence,
} from "@/services/evidenceStorageService";
import { writeMetric } from "@/services/metricService";
import { getProject, updateProject } from "@/services/projectService";
import { enqueue } from "@/services/queue";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import type { Metric } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * POST /api/evidence/manual
 * Create a manual WorkEntry with optional photos and optional metric.
 * Accepts multipart/form-data. See §3.6 of 03-evidence-ingestion.md.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }

  const rl = await enforce("api.write", `manual-evidence:${decoded.uid}`);
  if (rl) {
    return rl;
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data", code: "EVIDENCE_BAD_FORM" },
      { status: 400 },
    );
  }

  const rawTitle = form.get("title");
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (title.length < 3 || title.length > 120) {
    return NextResponse.json(
      {
        error: "title must be between 3 and 120 chars",
        code: "EVIDENCE_VALIDATION",
      },
      { status: 400 },
    );
  }
  const rawDescription = form.get("description");
  const description =
    typeof rawDescription === "string"
      ? rawDescription.trim().slice(0, 500)
      : "";
  const projectId = (form.get("projectId") as string | null) ?? undefined;
  const occurredAtRaw = form.get("occurredAt") as string | null;
  const occurredAt = occurredAtRaw ? new Date(occurredAtRaw) : new Date();

  // Photos
  const photoUrls: string[] = [];
  const rawPhotos = form.getAll("photos");
  const photoFiles = rawPhotos.filter((v): v is File => v instanceof File);
  if (photoFiles.length > MAX_PHOTOS) {
    return NextResponse.json(
      {
        error: `Max ${MAX_PHOTOS} photos per upload`,
        code: "EVIDENCE_TOO_MANY_FILES",
      },
      { status: 400 },
    );
  }

  try {
    for (const file of photoFiles) {
      if (file.size > MAX_PHOTO_BYTES) {
        return NextResponse.json(
          {
            error: "Photo exceeds 10MB",
            code: "EVIDENCE_UPLOAD_TOO_LARGE",
          },
          { status: 413 },
        );
      }
      if (!ALLOWED_MIMES.has(file.type)) {
        return NextResponse.json(
          {
            error: `Unsupported mime type: ${file.type}`,
            code: "EVIDENCE_MIME_MISMATCH",
          },
          { status: 400 },
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const detected = detectMimeFromMagicBytes(buffer);
      if (detected && detected !== file.type) {
        return NextResponse.json(
          {
            error: "Declared MIME does not match file signature",
            code: "EVIDENCE_MIME_MISMATCH",
          },
          { status: 400 },
        );
      }
      const res = await uploadEvidence({
        builderId: decoded.uid,
        buffer,
        contentType: file.type,
        originalName: file.name,
      });
      photoUrls.push(res.publicUrl);
    }
  } catch (err) {
    logger.error("manual-upload storage failed", err);
    return NextResponse.json(
      { error: "Could not save photo", code: "EVIDENCE_STORAGE_FAILED" },
      { status: 500 },
    );
  }

  // Optional supporting URLs
  const evidenceUrlsRaw = form.get("evidenceUrls") as string | null;
  const evidenceLinks = sanitizeEvidenceUrls(parseUrlList(evidenceUrlsRaw), 5);

  // Generate a unique sourceRef so repeated submits are distinct entries.
  const sourceRef = `manual_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  const workEntry = await createWorkEntryIdempotent(decoded.uid, sourceRef, {
    source: "manual",
    ...(projectId ? { projectId } : {}),
    title: title.slice(0, 120),
    ...(description ? { annotation: description } : {}),
    visibility: "public",
    occurredAt,
  });

  if (projectId && (evidenceLinks.length > 0 || photoUrls.length > 0)) {
    const project = await getProject(decoded.uid, projectId);
    if (project) {
      await updateProject(decoded.uid, projectId, {
        ...(!project.coverImageUrl && photoUrls[0]
          ? { coverImageUrl: photoUrls[0] }
          : {}),
        evidenceBindings: {
          ...(project.evidenceBindings ?? {}),
          customUrls: sanitizeEvidenceUrls(
            [
              ...(project.evidenceBindings?.customUrls ?? []),
              ...evidenceLinks,
              ...photoUrls.slice(project.coverImageUrl ? 0 : 1),
            ],
            10,
          ),
        },
      });
    }
  }

  // Optional metric
  const metricLabel = (form.get("metricLabel") as string | null) ?? "";
  const metricValueRaw = form.get("metricValue") as string | null;
  const metricUnit = (form.get("metricUnit") as string | null) ?? "";
  let metricDocId: string | undefined;
  if (metricLabel && metricValueRaw !== null) {
    const val = Number(metricValueRaw);
    if (Number.isFinite(val)) {
      const knownLabel = asKnownLabel(metricLabel);
      metricDocId = await writeMetric({
        builderId: decoded.uid,
        ...(projectId ? { projectId } : {}),
        label: knownLabel ?? "custom",
        ...(knownLabel ? {} : { customLabel: metricLabel.slice(0, 40) }),
        value: val,
        unit: asKnownUnit(metricUnit),
        source: "manual",
        sourceRef,
      });
    }
  }

  // Kick off Coach Agent draft if the builder opted in.
  await enqueue("agent.coach.draft", {
    builderId: decoded.uid,
    source: "manual",
    workEntryId: workEntry.id,
    reason: "manual",
    evidenceLinks,
  });

  return NextResponse.json(
    {
      workEntry: { id: workEntry.id },
      photoUrls,
      ...(metricDocId ? { metric: { id: metricDocId } } : {}),
    },
    { status: 201 },
  );
}

function parseUrlList(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  // Accept JSON array or comma-separated.
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((u): u is string => typeof u === "string");
    }
  } catch {
    // fall through
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const KNOWN_LABELS: Metric["label"][] = [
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

function asKnownLabel(label: string): Metric["label"] | null {
  return (KNOWN_LABELS as string[]).includes(label)
    ? (label as Metric["label"])
    : null;
}

function asKnownUnit(unit: string): Metric["unit"] {
  if (
    unit === "usd" ||
    unit === "count" ||
    unit === "percent" ||
    unit === "rating"
  ) {
    return unit;
  }
  return "count";
}
