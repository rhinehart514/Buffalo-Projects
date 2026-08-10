#!/usr/bin/env node
/* global AbortController, Buffer, clearTimeout, console, fetch, process, setTimeout */

/**
 * Fetch the audited source images once at build time and cache them under the
 * web app's same-origin public directory. Runtime code consumes the generated
 * TypeScript manifest; it never fetches a remote image.
 *
 * Inputs:
 *   gtm/jobs-research/wave3-canonical-source-registry.json
 *   gtm/jobs-research/wave3-image-candidate-audit.json
 *
 * Run from the repository root:
 *   node apps/web/scripts/cache-job-source-images.mjs
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { normalizeSafeUrl } from "../src/jobs/urlSafety.ts";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const APP_ROOT = resolve(join(SCRIPT_PATH, "..", ".."));
const REPO_ROOT = resolve(join(APP_ROOT, "..", ".."));
const REGISTRY_PATH = join(
  REPO_ROOT,
  "gtm",
  "jobs-research",
  "wave3-canonical-source-registry.json",
);
const IMAGE_AUDIT_PATH = join(
  REPO_ROOT,
  "gtm",
  "jobs-research",
  "wave3-image-candidate-audit.json",
);
const PUBLIC_ROOT = join(APP_ROOT, "public");
const ASSET_DIRECTORY = join(PUBLIC_ROOT, "jobs", "sources");
const MANIFEST_PATH = join(APP_ROOT, "src", "data", "job-source-images.ts");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 20_000;
const FETCH_CONCURRENCY = 4;
const APPROVED_RECOMMENDATIONS = new Set(["usable-contextually", "logo-only"]);
const HASHED_ASSET_PATTERN = /^[a-f0-9]{64}\.(?:png|jpg|webp|gif|ico)$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const FORMAT_DETAILS = {
  png: { contentType: "image/png", extension: "png" },
  jpeg: { contentType: "image/jpeg", extension: "jpg" },
  webp: { contentType: "image/webp", extension: "webp" },
  gif: { contentType: "image/gif", extension: "gif" },
  ico: { contentType: "image/x-icon", extension: "ico" },
};

const MIME_TO_FORMAT = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpeg"],
  ["image/jpg", "jpeg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/x-icon", "ico"],
  ["image/vnd.microsoft.icon", "ico"],
  ["image/ico", "ico"],
]);

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(
      `Could not read JSON input ${path}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
};

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const shortMessage = (error) => {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 240);
  }
  return String(error).slice(0, 240);
};

const asSafePublicHttps = (value) => {
  const normalized = normalizeSafeUrl(value);
  return normalized ?? null;
};

const recommendationRank = (value) => (value === "usable-contextually" ? 0 : 1);

const candidateLabel = (candidate) =>
  typeof candidate?.organization === "string"
    ? candidate.organization
    : "unknown organization";

const candidateRecord = (
  candidate,
  source,
  originalUrl = null,
  imageSourceUrl = null,
) => ({
  sourceId: source?.id ?? null,
  organization: source?.organization ?? candidateLabel(candidate),
  originalUrl,
  imageSourceUrl,
  candidate,
});

const excludedRecord = (record, reason, detail = null) => ({
  sourceId: record.sourceId,
  organization: record.organization,
  originalUrl: record.originalUrl,
  imageSourceUrl: record.imageSourceUrl,
  reason,
  ...(detail ? { detail: detail.slice(0, 240) } : {}),
});

const failureRecord = (record, reason, detail = null) => ({
  sourceId: record.sourceId,
  organization: record.organization,
  originalUrl: record.originalUrl,
  imageSourceUrl: record.imageSourceUrl,
  reason,
  ...(detail ? { detail: detail.slice(0, 240) } : {}),
});

const directPublisherRelationship = (candidate) => {
  const relationship = candidate?.directPublisherRelationship;
  return typeof relationship === "string" &&
    relationship.trim() !== "" &&
    /\b(?:first[- ]party|direct|official)\b/i.test(relationship)
    ? relationship.trim()
    : null;
};

const findSource = (candidate, sources) => {
  const exactImageMatches = sources.filter(
    (source) => source?.imageCandidate?.url === candidate?.imageUrl,
  );
  if (exactImageMatches.length === 1) return exactImageMatches[0];
  if (exactImageMatches.length > 1) return null;

  const contextualMatches = sources.filter(
    (source) =>
      source?.organization === candidate?.organization &&
      source?.imageCandidate?.sourceUrl === candidate?.imageSourceUrl,
  );
  if (contextualMatches.length === 1) return contextualMatches[0];
  if (contextualMatches.length > 1) return null;

  const organizationMatches = sources.filter(
    (source) => source?.organization === candidate?.organization,
  );
  return organizationMatches.length === 1 ? organizationMatches[0] : null;
};

const mimeType = (response) => {
  const value = response.headers.get("content-type");
  if (!value) return null;
  const normalized = value.split(";", 1)[0]?.trim().toLowerCase();
  return normalized || null;
};

const looksLikeSvg = (bytes) => {
  const prefix = bytes.subarray(0, 1024).toString("utf8");
  return /<svg(?:[\s>]|$)/i.test(prefix) || /<!doctype\s+svg/i.test(prefix);
};

const sniffFormat = (bytes) => {
  if (
    bytes.length >= 8 &&
    bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpeg";
  }
  if (
    bytes.length >= 6 &&
    (bytes.subarray(0, 6).toString("ascii") === "GIF87a" ||
      bytes.subarray(0, 6).toString("ascii") === "GIF89a")
  ) {
    return "gif";
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return "ico";
  }
  return null;
};

const readResponseBytes = async (response) => {
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_IMAGE_BYTES) {
      throw new Error(`response exceeds ${MAX_IMAGE_BYTES} bytes`);
    }
  }

  if (!response.body || typeof response.body.getReader !== "function") {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) {
      throw new Error(`response exceeds ${MAX_IMAGE_BYTES} bytes`);
    }
    return bytes;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      const chunk = Buffer.from(result.value);
      total += chunk.length;
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel();
        throw new Error(`response exceeds ${MAX_IMAGE_BYTES} bytes`);
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
};

const fetchCandidate = async (record) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(record.originalUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        Accept: "image/png,image/jpeg,image/webp,image/gif,image/x-icon",
        "User-Agent":
          "BuffaloProjectsSourceImageCache/1.0 (read-only build step)",
      },
      signal: controller.signal,
    });

    if (response.status !== 200) {
      return {
        ok: false,
        failure: failureRecord(record, `http-${response.status}`),
      };
    }

    const finalUrl = asSafePublicHttps(response.url);
    if (!finalUrl) {
      return {
        ok: false,
        failure: failureRecord(record, "unsafe-final-url"),
      };
    }

    const bytes = await readResponseBytes(response);
    const contentType = mimeType(response);
    const format = sniffFormat(bytes);
    if (looksLikeSvg(bytes)) {
      return {
        ok: false,
        failure: failureRecord(record, "svg-content-excluded", contentType),
      };
    }
    if (!contentType || !MIME_TO_FORMAT.has(contentType)) {
      return {
        ok: false,
        failure: failureRecord(record, "unsupported-content-type", contentType),
      };
    }
    if (!format || !FORMAT_DETAILS[format]) {
      return {
        ok: false,
        failure: failureRecord(
          record,
          "unsupported-raster-content",
          contentType,
        ),
      };
    }

    const expectedFormat = MIME_TO_FORMAT.get(contentType);
    if (expectedFormat !== format) {
      return {
        ok: false,
        failure: failureRecord(
          record,
          "content-type-mismatch",
          `${contentType} header; sniffed ${format}`,
        ),
      };
    }

    const digest = createHash("sha256").update(bytes).digest("hex");
    const details = FORMAT_DETAILS[format];
    return {
      ok: true,
      bytes,
      digest,
      finalUrl,
      contentType,
      format,
      extension: details.extension,
    };
  } catch (error) {
    const message = shortMessage(error);
    const reason =
      error?.name === "AbortError"
        ? "timeout"
        : message.startsWith("response exceeds")
          ? "response-too-large"
          : "fetch-error";
    return {
      ok: false,
      failure: failureRecord(record, reason, message),
    };
  } finally {
    clearTimeout(timeout);
  }
};

const increment = (counts, key) => {
  counts[key] = (counts[key] ?? 0) + 1;
};

const sortAuditRecords = (left, right) =>
  (left.sourceId ?? "").localeCompare(right.sourceId ?? "") ||
  (left.originalUrl ?? "").localeCompare(right.originalUrl ?? "");

const removeGeneratedAssets = () => {
  mkdirSync(ASSET_DIRECTORY, { recursive: true });
  for (const name of readdirSync(ASSET_DIRECTORY)) {
    if (HASHED_ASSET_PATTERN.test(name)) {
      rmSync(join(ASSET_DIRECTORY, name), { force: true });
    }
  }
};

const assertManifestAssets = (entries) => {
  for (const entry of entries) {
    if (
      !/^\/jobs\/sources\/[a-f0-9]{64}\.(?:png|jpg|webp|gif|ico)$/.test(
        entry.localPath,
      )
    ) {
      throw new Error(`Invalid generated image path: ${entry.localPath}`);
    }
    const absolutePath = join(PUBLIC_ROOT, entry.localPath.slice(1));
    if (!existsSync(absolutePath)) {
      throw new Error(
        `Generated image path does not exist: ${entry.localPath}`,
      );
    }
    const bytes = readFileSync(absolutePath);
    if (bytes.length !== entry.bytes) {
      throw new Error(
        `Generated image byte count mismatch: ${entry.localPath}`,
      );
    }
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== entry.sha256) {
      throw new Error(`Generated image hash mismatch: ${entry.localPath}`);
    }
    const format = sniffFormat(bytes);
    if (format !== entry.format) {
      throw new Error(`Generated image format mismatch: ${entry.localPath}`);
    }
  }
};

const writeManifest = (metadata, entries) => {
  const literal = (value) => JSON.stringify(value, null, 2);
  const body = `// AUTO-GENERATED by apps/web/scripts/cache-job-source-images.mjs — do not edit by hand.
// Inputs: gtm/jobs-research/wave3-canonical-source-registry.json and
//         gtm/jobs-research/wave3-image-candidate-audit.json
// Remote images are cached for same-origin delivery only. This preserves provenance;
// it does not claim a license, ownership, endorsement, or continuing availability.
// Excluded and failed candidates remain explicit in JOB_SOURCE_IMAGE_MANIFEST_METADATA.

export type JobSourceImageRecommendation = "usable-contextually" | "logo-only";
export type JobSourceImageFormat = "png" | "jpeg" | "webp" | "gif" | "ico";

export interface JobSourceImageManifestEntry {
  sourceId: string;
  org: string;
  organization: string;
  localPath: string;
  originalUrl: string;
  imageSourceUrl: string;
  finalUrl: string;
  kind: string;
  recommendation: JobSourceImageRecommendation;
  contentType: string;
  format: JobSourceImageFormat;
  sha256: string;
  bytes: number;
  capturedAt: string;
  directPublisherRelationship: string;
  uncertainty: string;
}

export interface JobSourceImageAuditItem {
  sourceId: string | null;
  organization: string;
  originalUrl: string | null;
  imageSourceUrl: string | null;
  reason: string;
  detail?: string;
}

export interface JobSourceImageManifestMetadata {
  schemaVersion: "wave8-job-source-images";
  capturedAt: string;
  maxBytes: number;
  fetchConcurrency: number;
  sourceRegistryPath: string;
  imageAuditPath: string;
  candidateCount: number;
  approvedCandidateCount: number;
  preflightExcludedCount: number;
  fetchAttemptCount: number;
  includedCount: number;
  excludedCount: number;
  failedCount: number;
  excludedByReason: Readonly<Record<string, number>>;
  failedByReason: Readonly<Record<string, number>>;
  excluded: readonly JobSourceImageAuditItem[];
  failures: readonly JobSourceImageAuditItem[];
  usageNotice: string;
}

export const JOB_SOURCE_IMAGE_MANIFEST_METADATA = ${literal(metadata)} as const satisfies JobSourceImageManifestMetadata;

export const JOB_SOURCE_IMAGES = ${literal(entries)} as const satisfies readonly JobSourceImageManifestEntry[];
`;
  mkdirSync(join(APP_ROOT, "src", "data"), { recursive: true });
  writeFileSync(MANIFEST_PATH, body, "utf8");
};

const main = async () => {
  const registry = readJson(REGISTRY_PATH);
  const imageAudit = readJson(IMAGE_AUDIT_PATH);
  if (!isRecord(registry) || !Array.isArray(registry.sources)) {
    throw new Error("Canonical source registry must contain a sources array");
  }
  if (!isRecord(imageAudit) || !Array.isArray(imageAudit.candidates)) {
    throw new Error("Image audit must contain a candidates array");
  }
  const capturedAt = imageAudit.verifiedAt;
  if (typeof capturedAt !== "string" || !ISO_DATE_PATTERN.test(capturedAt)) {
    throw new Error("Image audit verifiedAt must be YYYY-MM-DD");
  }

  const excluded = [];
  const preflightCandidates = [];
  const groups = new Map();
  let approvedCandidateCount = 0;

  const recordExcluded = (record, reason, detail = null) => {
    excluded.push(excludedRecord(record, reason, detail));
  };

  for (const candidate of imageAudit.candidates) {
    const source = findSource(candidate, registry.sources);
    const record = candidateRecord(
      candidate,
      source,
      asSafePublicHttps(candidate?.imageUrl),
      asSafePublicHttps(candidate?.imageSourceUrl),
    );
    if (!source) {
      recordExcluded(record, "unmatched-canonical-source");
      continue;
    }
    record.sourceId = source.id;
    record.organization = source.organization;

    if (!APPROVED_RECOMMENDATIONS.has(candidate?.recommendation)) {
      recordExcluded(
        record,
        `recommendation-${candidate?.recommendation ?? "unknown"}`,
      );
      continue;
    }
    approvedCandidateCount += 1;

    const relationship = directPublisherRelationship(candidate);
    if (!relationship) {
      recordExcluded(record, "missing-direct-publisher-relationship");
      continue;
    }
    const originalUrl = asSafePublicHttps(candidate?.imageUrl);
    const imageSourceUrl = asSafePublicHttps(candidate?.imageSourceUrl);
    if (!originalUrl || !imageSourceUrl) {
      recordExcluded(record, "unsafe-public-https-url");
      continue;
    }
    record.originalUrl = originalUrl;
    record.imageSourceUrl = imageSourceUrl;
    const prepared = {
      ...record,
      relationship,
      candidate,
    };
    preflightCandidates.push(prepared);
    const sourceCandidates = groups.get(source.id) ?? [];
    sourceCandidates.push(prepared);
    groups.set(source.id, sourceCandidates);
  }

  for (const sourceCandidates of groups.values()) {
    sourceCandidates.sort(
      (left, right) =>
        recommendationRank(left.candidate.recommendation) -
          recommendationRank(right.candidate.recommendation) ||
        left.originalUrl.localeCompare(right.originalUrl),
    );
  }

  const sourceGroups = [...groups.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  );
  const groupResults = new Array(sourceGroups.length);
  let nextGroup = 0;
  const worker = async () => {
    while (true) {
      const index = nextGroup++;
      if (index >= sourceGroups.length) return;
      const [sourceId, candidates] = sourceGroups[index];
      const failures = [];
      let success = null;
      for (const candidate of candidates) {
        const result = await fetchCandidate(candidate);
        if (result.ok) {
          success = { candidate, result };
          break;
        }
        failures.push(result.failure);
      }
      groupResults[index] = { sourceId, candidates, failures, success };
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(FETCH_CONCURRENCY, sourceGroups.length) },
      () => worker(),
    ),
  );

  const failures = [];
  const entries = [];
  removeGeneratedAssets();
  for (const result of groupResults) {
    failures.push(...result.failures);
    if (!result.success) continue;
    const { candidate, result: fetched } = result.success;
    const fileName = `${fetched.digest}.${fetched.extension}`;
    const localPath = `/jobs/sources/${fileName}`;
    const absolutePath = join(ASSET_DIRECTORY, fileName);
    writeFileSync(absolutePath, fetched.bytes);
    entries.push({
      sourceId: result.sourceId,
      org: candidate.organization,
      organization: candidate.organization,
      localPath,
      originalUrl: candidate.originalUrl,
      imageSourceUrl: candidate.imageSourceUrl,
      finalUrl: fetched.finalUrl,
      kind: candidate.candidate.likelyKind,
      recommendation: candidate.candidate.recommendation,
      contentType: fetched.contentType,
      format: fetched.format,
      sha256: fetched.digest,
      bytes: fetched.bytes.length,
      capturedAt,
      directPublisherRelationship: candidate.relationship,
      uncertainty:
        typeof candidate.candidate.uncertainty === "string"
          ? candidate.candidate.uncertainty
          : "Image audit did not provide an uncertainty note.",
    });

    for (const duplicate of result.candidates) {
      if (duplicate !== candidate) {
        excluded.push(
          excludedRecord(
            duplicate,
            "duplicate-source-candidate-not-selected",
            "Only one same-origin image is retained per canonical source.",
          ),
        );
      }
    }
  }

  const sortedEntries = entries.sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId),
  );
  const sortedExcluded = excluded.sort(sortAuditRecords);
  const sortedFailures = failures.sort(sortAuditRecords);
  const excludedByReason = {};
  for (const item of sortedExcluded) increment(excludedByReason, item.reason);
  const failedByReason = {};
  for (const item of sortedFailures) increment(failedByReason, item.reason);

  for (const entry of sortedEntries) {
    const sourcePath = join(ASSET_DIRECTORY, entry.localPath.split("/").at(-1));
    if (!existsSync(sourcePath)) {
      throw new Error(
        `Expected cached image was not written: ${entry.localPath}`,
      );
    }
  }
  assertManifestAssets(sortedEntries);

  const metadata = {
    schemaVersion: "wave8-job-source-images",
    capturedAt,
    maxBytes: MAX_IMAGE_BYTES,
    fetchConcurrency: FETCH_CONCURRENCY,
    sourceRegistryPath:
      "gtm/jobs-research/wave3-canonical-source-registry.json",
    imageAuditPath: "gtm/jobs-research/wave3-image-candidate-audit.json",
    candidateCount: imageAudit.candidates.length,
    approvedCandidateCount,
    preflightExcludedCount:
      preflightCandidates.length === 0
        ? imageAudit.candidates.length
        : imageAudit.candidates.length - preflightCandidates.length,
    fetchAttemptCount: preflightCandidates.length,
    includedCount: sortedEntries.length,
    excludedCount: sortedExcluded.length,
    failedCount: sortedFailures.length,
    excludedByReason,
    failedByReason,
    excluded: sortedExcluded,
    failures: sortedFailures,
    usageNotice:
      "Same-origin cache for audited public image delivery. Provenance is preserved; this metadata makes no license, ownership, endorsement, or continuing-availability claim.",
  };
  writeManifest(metadata, sortedEntries);

  console.log(
    JSON.stringify(
      {
        manifest: relative(REPO_ROOT, MANIFEST_PATH),
        assetDirectory: relative(REPO_ROOT, ASSET_DIRECTORY),
        candidateCount: metadata.candidateCount,
        approvedCandidateCount: metadata.approvedCandidateCount,
        fetchAttemptCount: metadata.fetchAttemptCount,
        includedCount: metadata.includedCount,
        excludedCount: metadata.excludedCount,
        failedCount: metadata.failedCount,
        excludedByReason: metadata.excludedByReason,
        failedByReason: metadata.failedByReason,
      },
      null,
      2,
    ),
  );
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
