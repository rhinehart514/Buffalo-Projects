/**
 * Paradox career sites on the employer's own domain
 * (careers.highmarkhealth.org).
 *
 * The job list is server-rendered with its data as
 * `window.__PRELOAD_STATE__ = {...}`: ten postings a page for a state filter
 * (`/jobs?filter[state]=New York`, then `/jobs/page/2?...`), with the total.
 * Each posting's own page carries a schema.org JobPosting with the full
 * text. The posting's `requisitionID` is the ATS requisition id (J291750), so
 * a source that used to read the same employer's Workday board keeps its ids.
 */
import { z } from "zod";

import type { RawJobPosting } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import { embeddedObject } from "./embeddedJson";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
  locationInput,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const paradoxConfig = {
  /** The career site origin, e.g. `https://careers.highmarkhealth.org`. */
  siteUrl: z.string(),
  /** The `state` filter values to list, e.g. `["New York"]`. */
  states: strings,
  maxPages: count.optional(),
};

type ParadoxCollectorConfig = CollectorConfig<typeof paradoxConfig>;

export const paradoxCollector = defineCollector({
  name: "paradox-career-site",
  config: paradoxConfig,
  collect: collectParadoxJobsResult,
});

const text = z.string().trim().nullish().catch(null);
const jobRowSchema = z.object({
  requisitionID: text,
  /** Paradox's own id, one per opening and restaurant. */
  uniqueID: text,
  title: text,
  originalURL: z.string().min(1),
  locations: z
    .array(
      z.object({
        streetAddress: text,
        city: text,
        state: text,
        zipCode: text,
      }),
    )
    .catch([]),
});
/** A posting made in Paradox itself has no ATS requisition behind it. */
const jobSchema = jobRowSchema.transform((job, context) => {
  const id = job.requisitionID || job.uniqueID;
  if (!id) {
    context.addIssue({ code: "custom", message: "posting has no id" });
    return z.NEVER;
  }
  return { ...job, requisitionID: id };
});
type ParadoxJob = z.infer<typeof jobSchema>;

const stateSchema = z.object({
  jobSearch: z.object({
    totalJob: z.number().int().nonnegative(),
    jobs: z.array(z.unknown()),
  }),
});

/** One list page: the total for the filter and the postings it shows. */
function paradoxListPage(html: string): {
  total: number;
  jobs: ParadoxJob[];
} {
  const parsed = embeddedObject(
    html,
    /window\.__PRELOAD_STATE__\s*=\s*/u,
    stateSchema,
  );
  if (!parsed) {
    throw new CollectorError(
      "Paradox job list carries no __PRELOAD_STATE__ job search",
      "invalid_response",
    );
  }
  return {
    total: parsed.jobSearch.totalJob,
    jobs: parsed.jobSearch.jobs.flatMap((row) => {
      const job = jobSchema.safeParse(row);
      return job.success ? [job.data] : [];
    }),
  };
}

/** The first WNY place a posting names, else null. */
function paradoxWnyLocation(job: ParadoxJob) {
  const place = job.locations.find((location) =>
    isWnyLocationText(
      [location.city, location.state].filter(Boolean).join(", "),
    ),
  );
  return place
    ? locationInput({
        address: place.streetAddress,
        city: place.city,
        region: place.state,
        postalCode: place.zipCode,
      })
    : null;
}

export async function collectParadoxJobsResult(
  config: ParadoxCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const site = new URL(config.siteUrl);
  if (site.protocol !== "https:") {
    throw new Error(`Invalid Paradox site: ${config.siteUrl}`);
  }
  const origin = site.origin;
  const source = buildSource(
    config,
    `paradox:${site.hostname}`,
    `${origin}/jobs`,
    "Paradox",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(origin),
    headers: {
      Accept: "text/html, application/xhtml+xml",
      ...options.headers,
    },
  };
  const maxPages = boundedInteger(config.maxPages, 30, 300);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<string, ParadoxJob>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal = 0;
  let truncated = false;

  for (const state of config.states) {
    const filter = new URLSearchParams({ "filter[state]": state }).toString();
    let total: number | null = null;
    const seen = new Set<string>();
    for (let page = 1; page <= maxPages; page += 1) {
      const url =
        page === 1
          ? `${origin}/jobs?${filter}`
          : `${origin}/jobs/page/${page}?${filter}`;
      let result: ReturnType<typeof paradoxListPage>;
      try {
        const response = await fetchTextWithStatus(url, request);
        pagesFetched += 1;
        httpStatus = response.status;
        result = paradoxListPage(response.text);
      } catch (error) {
        failures.push(collectorFailure(error, "listing", url));
        break;
      }
      total ??= result.total;
      for (const job of result.jobs) {
        seen.add(job.requisitionID);
        listed.set(job.requisitionID, job);
      }
      if (result.jobs.length === 0 || seen.size >= total) {
        break;
      }
    }
    sourceTotal += total ?? 0;
    if (total !== null && seen.size < total && failures.length === 0) {
      truncated = true;
      failures.push(
        collectorFailure(
          new CollectorError(
            `Paradox list for ${state} showed ${seen.size} of ${total} postings`,
            "truncated",
          ),
          "listing",
          `${origin}/jobs?${filter}`,
        ),
      );
    }
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  let noPostingCount = 0;
  for (const job of listed.values()) {
    const location = paradoxWnyLocation(job);
    const url = canonicalUrl(job.originalURL, `${origin}/`);
    if (!location || !url || new URL(url).origin !== origin) {
      outOfScopeCount += 1;
      continue;
    }
    let posting: RawJobPosting | undefined;
    try {
      const response = await fetchTextWithStatus(url, request);
      pagesFetched += 1;
      posting = extractJsonLdJobPostingsWithEvidence(response.text, url, {
        ...config,
        source,
        organizationMismatchAction: "quarantine",
      }).jobs[0];
    } catch (error) {
      detailFailures.push(
        collectorFailure(error, "detail", url, job.requisitionID),
      );
      continue;
    }
    if (!posting) {
      noPostingCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: job.requisitionID,
      title: posting.title ?? job.title,
      employer: source.organization ?? null,
      url,
      applicationUrl: url,
      location,
      opportunityKind: config.opportunityKind ?? "job",
      postedAt: /^\d{4}-\d{2}-\d{2}/u.exec(posting.postedAt ?? "")?.[0] ?? null,
      deadline: /^\d{4}-\d{2}-\d{2}/u.exec(posting.deadline ?? "")?.[0] ?? null,
    });
  }

  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = {
    sourceTotal,
    outOfScopeCount,
    noPostingCount,
    notes: [
      `Postings whose page carries no JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}
