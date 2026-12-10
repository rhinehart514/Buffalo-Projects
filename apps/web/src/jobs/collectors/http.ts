import {
  normalizeImageProvenance as imageProvenance,
  normalizeImageReviewState as imageReviewState,
} from "../imageMetadata";
import type { EmploymentType, ImageReference, WorkMode } from "../schema";
import type { RawJobPosting, RawJobSource, RawLocation } from "../types";
import { collectorWorkMode } from "../workMode";

import type {
  CollectorDetailFailure,
  CollectorResult,
  CollectorSourceOptions,
} from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import { CollectorError } from "@/lib/http/collectionTransport";
import {
  normalizeSafeUrl,
  type UrlSafetyOptions,
} from "@/lib/http/collectionUrl";

export function collectorFailure(
  cause: unknown,
  kind: CollectorFailure["kind"],
  url: string | null = null,
  externalId: string | null = null,
): CollectorFailure {
  if (cause instanceof CollectorError) {
    return {
      kind,
      code: cause.code,
      message: cause.message,
      httpStatus: cause.status,
      url,
      externalId,
    };
  }

  return {
    kind,
    code: "fetch",
    message: errorMessage(cause),
    httpStatus: null,
    url,
    externalId,
  };
}

/** A detail fetch that proves the posting itself is gone. */
export function isGoneDetail(failure: CollectorFailure): boolean {
  return (
    failure.kind === "detail" &&
    failure.code === "http" &&
    (failure.httpStatus === 404 || failure.httpStatus === 410)
  );
}

export function collectorResult(
  jobs: RawJobPosting[],
  pagesFetched: number,
  httpStatus: number | null,
  detailFailures: CollectorFailure[],
  failures: CollectorFailure[],
  truncated = false,
): CollectorResult {
  const unexplained = detailFailures.filter(
    (failure) => !isGoneDetail(failure),
  );
  const partial = truncated || unexplained.length > 0 || failures.length > 0;
  const details = (list: CollectorFailure[]) =>
    list.filter(
      (failure): failure is CollectorDetailFailure => failure.kind === "detail",
    );
  return {
    jobs,
    status: partial ? (jobs.length > 0 ? "partial" : "failed") : "complete",
    partial,
    truncated,
    httpStatus,
    pagesFetched,
    detailFailures: details(unexplained),
    goneDetails: details(detailFailures).filter(isGoneDetail),
    failures,
  };
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeUrl(
  value: string | null | undefined,
  baseUrl?: string,
  allowedHosts?: readonly string[],
  allowedHostRelation?: "exact" | "subdomain",
): string | null {
  const options: UrlSafetyOptions = {};
  if (baseUrl !== undefined) {
    options.baseUrl = baseUrl;
  }
  if (allowedHosts !== undefined) {
    options.allowedHosts = allowedHosts;
    options.allowedHostRelation = allowedHostRelation ?? "exact";
  }
  return normalizeSafeUrl(value, options);
}

export function safeImageReference(
  value: unknown,
  baseUrl?: string,
  sourceUrl?: string | null,
): ImageReference | null {
  if (Array.isArray(value)) {
    for (const candidate of value) {
      const image = safeImageReference(candidate, baseUrl, sourceUrl);
      if (image) {
        return image;
      }
    }
    return null;
  }

  if (typeof value === "string") {
    const url = safeUrl(value, baseUrl);
    return url
      ? {
          url,
          sourceUrl: safeUrl(sourceUrl),
          provenance: "unknown",
          reviewState: "unknown",
        }
      : null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const record = recordValue(value);
  if (!record) {
    return null;
  }
  const url = safeUrl(
    stringValue(record["url"] ?? record["image"] ?? record["imageUrl"]),
    baseUrl,
  );
  const sanitizedSourceUrl = safeUrl(
    stringValue(record["sourceUrl"]) ?? sourceUrl,
    baseUrl,
  );
  if (!url && !sanitizedSourceUrl) {
    return null;
  }

  return {
    url,
    sourceUrl: sanitizedSourceUrl,
    provenance: imageProvenance(stringValue(record["provenance"])),
    reviewState: imageReviewState(stringValue(record["reviewState"])),
  };
}

export function canonicalUrl(
  value: string | null | undefined,
  baseUrl?: string,
): string | null {
  return safeUrl(value, baseUrl);
}

export function externalIdFromUrl(
  value: string | null | undefined,
  baseUrl?: string,
): string | null {
  const canonical = canonicalUrl(value, baseUrl);
  if (!canonical) {
    return null;
  }

  const pathParts = new URL(canonical).pathname.split("/").filter(Boolean);
  const lastPart = pathParts.at(-1);
  if (!lastPart) {
    return null;
  }

  try {
    return decodeURIComponent(lastPart);
  } catch {
    return lastPart;
  }
}

export function boundedInteger(
  value: number | undefined,
  fallback: number,
  max: number,
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(1, Math.floor(value as number)));
}

export function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function recordValue(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

export function stringField(
  record: Record<string, unknown> | null,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = stringValue(record?.[key]);
    if (value) {
      return value;
    }
  }
  return null;
}

export function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** A base URL without its trailing slashes. */
export function trimEndSlash(value: string): string {
  return value.replace(/\/+$/u, "");
}

/** The YYYY-MM-DD a source's date string starts with, or null. */
export function calendarDate(value: string | null | undefined): string | null {
  return /^\d{4}-\d{2}-\d{2}/u.exec(value ?? "")?.[0] ?? null;
}

export function buildSource(
  options: CollectorSourceOptions,
  fallbackSourceId: string,
  fallbackSourceUrl: string,
  fallbackPlatform: string,
): RawJobSource {
  const source = options.source ?? {};
  const sourceUrl =
    safeUrl(source.sourceUrl) ??
    safeUrl(source.url) ??
    safeUrl(options.sourceUrl) ??
    safeUrl(fallbackSourceUrl);
  const sourceImage = safeImageReference(source.image, sourceUrl ?? undefined);
  return {
    ...source,
    sourceId:
      stringValue(source.sourceId) ??
      stringValue(options.sourceId) ??
      fallbackSourceId,
    organization:
      stringValue(source.organization) ??
      stringValue(options.organization) ??
      null,
    sourceUrl,
    url: safeUrl(source.url),
    careersUrl: safeUrl(source.careersUrl),
    image: sourceImage,
    sourceTier: source.sourceTier ?? options.sourceTier ?? null,
    sector: source.sector ?? options.sector ?? null,
    geography: source.geography ?? options.geography ?? null,
    platform: source.platform ?? options.platform ?? fallbackPlatform,
  };
}

export function workModeFromText(value: unknown): WorkMode | null {
  return collectorWorkMode(stringValue(value));
}

export function employmentTypeFromText(value: unknown): EmploymentType | null {
  // schema.org enums (FULL_TIME, PART_TIME) read like the prose forms.
  const text = stringValue(value)?.toLowerCase().replace(/_/g, " ") ?? "";
  if (text.includes("full-time") || text.includes("full time")) {
    return "full_time";
  }
  if (text.includes("part-time") || text.includes("part time")) {
    return "part_time";
  }
  if (text.includes("intern")) {
    return "internship";
  }
  if (text.includes("fellow")) {
    return "fellowship";
  }
  if (text.includes("season")) {
    return "seasonal";
  }
  if (text.includes("temporary") || text.includes("temp")) {
    return "temporary";
  }
  if (text.includes("contract")) {
    return "contract";
  }
  if (text.includes("per diem") || text.includes("per-diem")) {
    return "per_diem";
  }
  if (text.includes("civil service") || text.includes("civil-service")) {
    return "civil_service";
  }
  return null;
}

export function locationInput(value: unknown): string | RawLocation | null {
  const text = stringValue(value);
  if (text) {
    return text;
  }

  const record = recordValue(value);
  if (!record) {
    return null;
  }

  const location: RawLocation = {};
  const raw = stringValue(record["raw"]) ?? stringValue(record["display"]);
  const address =
    stringValue(record["address"]) ?? stringValue(record["streetAddress"]);
  const city =
    stringValue(record["city"]) ?? stringValue(record["addressLocality"]);
  const region =
    stringValue(record["region"]) ?? stringValue(record["addressRegion"]);
  const postalCode = stringValue(record["postalCode"]);
  const country =
    stringValue(record["country"]) ?? stringValue(record["addressCountry"]);
  if (raw) {
    location.raw = raw;
  }
  if (address) {
    location.address = address;
  }
  if (city) {
    location.city = city;
  }
  if (region) {
    location.region = region;
  }
  if (postalCode) {
    location.postalCode = postalCode;
  }
  if (country) {
    location.country = country;
  }
  return Object.keys(location).length > 0 ? location : null;
}
