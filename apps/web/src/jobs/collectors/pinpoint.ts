import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  workModeFromText,
} from "./http";
import type { CollectorResult } from "./types";

import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

/** Scope uses only the source's structured location, never the title. */
function namesWnyInNewYork(location: string | null): boolean {
  return Boolean(
    location &&
    /,\s*(?:NY|New York)\b/i.test(location) &&
    isWnyLocationText(location),
  );
}

const pinpointConfig = {
  siteUrl: z.string(),
  maxJobs: count.optional(),
};

export type PinpointCollectorConfig = CollectorConfig<typeof pinpointConfig>;

export const pinpointCollector = defineCollector({
  name: "pinpoint-postings-json",
  config: pinpointConfig,
  collect: collectPinpointJobsResult,
  listingScope: namesWnyInNewYork,
});

/** Posting identity remains primary; nested requisition identity is evidence. */
export interface PinpointRawJobPosting extends RawJobPosting {
  pinpointPostingId: string;
  pinpointJobId: string | null;
  pinpointRequisitionId: string | null;
}

const text = z.string().nullish();
const identity = z
  .union([z.string().trim().min(1), z.number().int().nonnegative()])
  .transform(String);
const locationSchema = z.object({
  city: text,
  name: text,
  province: text,
  postal_code: text,
  street_address: text,
});
const postingSchema = z.object({
  id: identity,
  title: z.string().trim().min(1),
  url: z.string().url(),
  location: locationSchema.nullish(),
  job: z.object({ id: identity.nullish(), requisition_id: text }).nullish(),
  compensation: text,
  compensation_visible: z.boolean().nullish(),
  description: text,
  key_responsibilities: text,
  skills_knowledge_expertise: text,
  benefits: text,
  employment_type: text,
  employment_type_text: text,
  workplace_type: text,
  deadline_at: text,
});
// The documented endpoint is a complete single-feed inventory, without pagination.
// Unexpected envelope fields fail closed rather than ignoring a new page cursor.
const envelopeSchema = z.object({ data: z.array(z.unknown()) }).strict();

export async function collectPinpointJobsResult(
  config: PinpointCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const endpoint = `${config.siteUrl.replace(/\/+$/, "")}/postings.json`;
  const source = buildSource(
    config,
    `pinpoint:${new URL(config.siteUrl).hostname}`,
    config.siteUrl,
    "Pinpoint postings JSON",
  );
  const jobs: PinpointRawJobPosting[] = [];
  const failures = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let truncated = false;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  const seen = new Map<string, string>();
  try {
    const response = await fetchJsonWithStatus<unknown>(endpoint, {
      ...options,
      ...hostPolicyForUrl(endpoint),
      headers: { ...options.headers, Accept: "application/json" },
    });
    pagesFetched = 1;
    httpStatus = response.status;
    const envelope = envelopeSchema.safeParse(response.data);
    if (!envelope.success) {
      throw new CollectorError(
        "Invalid Pinpoint inventory envelope",
        "invalid_response",
      );
    }
    sourceTotal = envelope.data.data.length;
    const maxJobs = boundedInteger(config.maxJobs, 1000, 10000);
    truncated = sourceTotal > maxJobs;
    for (const input of envelope.data.data.slice(0, maxJobs)) {
      const parsed = postingSchema.safeParse(input);
      if (!parsed.success) {
        failures.push(
          collectorFailure(
            new CollectorError("Invalid Pinpoint posting", "invalid_response"),
            "listing",
            endpoint,
          ),
        );
        continue;
      }
      const row = parsed.data;
      const url = canonicalUrl(row.url);
      if (!url || new URL(url).hostname !== new URL(config.siteUrl).hostname) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Invalid Pinpoint posting URL",
              "invalid_response",
            ),
            "listing",
            endpoint,
            row.id,
          ),
        );
        continue;
      }
      const fingerprint = JSON.stringify(row);
      if (seen.has(row.id)) {
        if (seen.get(row.id) !== fingerprint) {
          failures.push(
            collectorFailure(
              new CollectorError(
                "Conflicting Pinpoint posting ID",
                "invalid_response",
              ),
              "listing",
              endpoint,
              row.id,
            ),
          );
        }
        continue;
      }
      seen.set(row.id, fingerprint);
      const place = row.location;
      const label = place
        ? [place.city || place.name, place.province, place.postal_code]
            .filter(Boolean)
            .join(", ") || null
        : null;
      if (config.listingInScope && !config.listingInScope(label)) {
        outOfScopeCount += 1;
        continue;
      }
      const employmentType = employmentTypeFromText(
        row.employment_type_text ?? row.employment_type?.replaceAll("_", " "),
      );
      jobs.push({
        source,
        externalId: row.id,
        pinpointPostingId: row.id,
        pinpointJobId: row.job?.id ?? null,
        pinpointRequisitionId: row.job?.requisition_id ?? null,
        title: row.title,
        employer: source.organization,
        url,
        applicationUrl: url,
        location: place
          ? {
              raw: label,
              city: place.city,
              region: place.province,
              postalCode: place.postal_code,
              address: place.street_address,
            }
          : null,
        pay:
          row.compensation_visible === true ? (row.compensation ?? null) : null,
        description:
          [
            row.description,
            row.key_responsibilities,
            row.skills_knowledge_expertise,
            row.benefits,
          ]
            .filter(Boolean)
            .join("\n\n") || null,
        employmentType,
        opportunityKind: opportunityKindFromEmployment(employmentType),
        workMode: workModeFromText(row.workplace_type),
        postedAt: null,
        deadline: row.deadline_at ?? null,
      });
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", endpoint));
  }
  return {
    ...collectorResult(jobs, pagesFetched, httpStatus, [], failures, truncated),
    evidence: {
      sourceTotal,
      outOfScopeCount,
      notes: [
        "Posting IDs are primary; nested job/requisition IDs are retained on raw records. Unknown posting dates remain null.",
      ],
    },
  };
}
