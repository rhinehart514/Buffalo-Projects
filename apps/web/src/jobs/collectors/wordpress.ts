import { z } from "zod";

import type { RawJobPosting } from "../types";

import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  CollectorError,
  employmentTypeFromText,
  fetchTextWithStatus,
  hostPolicyForUrl,
  stringValue,
  workModeFromText,
} from "./http";
import {
  DEFAULT_MAX_PAGES,
  type CollectorFailure,
  type CollectorFetchOptions,
  type CollectorResult,
  type WordPressRestCollectorConfig,
} from "./types";
import { htmlText } from "./xml";

const renderedSchema = z.object({ rendered: z.string() });
/** Non-public taxonomies embed error objects, so term fields stay optional. */
const termSchema = z.object({
  name: z.string().optional(),
  taxonomy: z.string().optional(),
});
const postSchema = z.object({
  id: z.number().int(),
  link: z.string(),
  date_gmt: z.string().nullish(),
  title: renderedSchema,
  content: renderedSchema.nullish(),
  _embedded: z
    .object({ "wp:term": z.array(z.array(termSchema)).optional() })
    .optional(),
});
type WordPressPost = z.infer<typeof postSchema>;
const collectionSchema = z.array(z.unknown());

function collectionUrl(
  config: WordPressRestCollectorConfig,
  page: number,
  pageSize: number,
): string {
  const base = config.apiBaseUrl.replace(/\/+$/, "");
  return `${base}/${encodeURIComponent(config.postType)}?per_page=${pageSize}&page=${page}&_embed=wp%3Aterm`;
}

function headerCount(
  headers: { get(name: string): string | null } | undefined,
  name: string,
): number | null {
  const value = Number(headers?.get(name) ?? Number.NaN);
  return Number.isInteger(value) && value >= 0 ? value : null;
}

/** Names of embedded `wp:term` entries that belong to one taxonomy. */
function termNames(post: WordPressPost, taxonomy?: string): string[] {
  if (!taxonomy) {
    return [];
  }
  return (post._embedded?.["wp:term"] ?? [])
    .flat()
    .filter((term) => term.taxonomy === taxonomy)
    .map((term) => stringValue(htmlText(term.name ?? "")))
    .filter((name): name is string => name !== null);
}

function postedAt(post: WordPressPost): string | null {
  const gmt = post.date_gmt;
  return gmt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(gmt)
    ? `${gmt}Z`
    : null;
}

function wordPressRawPosting(
  config: WordPressRestCollectorConfig,
  source: ReturnType<typeof buildSource>,
  post: WordPressPost,
): RawJobPosting {
  const url = canonicalUrl(post.link);
  const locations = termNames(post, config.locationTaxonomy);
  const location = locations.length > 0 ? locations.join("; ") : null;
  const employmentType = employmentTypeFromText(
    termNames(post, config.employmentTaxonomy).join(" "),
  );
  const content = post.content?.rendered ?? "";
  return {
    source,
    externalId: String(post.id),
    title: stringValue(htmlText(post.title.rendered)),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    description: htmlText(content) ? content : null,
    location,
    opportunityKind:
      config.opportunityKind ?? opportunityKindFromEmployment(employmentType),
    sector: source.sector,
    sourceTier: source.sourceTier,
    workMode: workModeFromText(location),
    employmentType,
    postedAt: postedAt(post),
  };
}

/**
 * Generic WordPress REST custom-post-type collector. Pages with
 * `per_page`/`page` and proves completeness with X-WP-Total/X-WP-TotalPages.
 * Only fields WordPress exposes are mapped; pay and deadlines are never
 * inferred.
 */
export async function collectWordPressRestJobsResult(
  config: WordPressRestCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const firstUrl = collectionUrl(config, 1, 1);
  const source = buildSource(
    config,
    `wordpress:${new URL(firstUrl).host}:${config.postType}`,
    firstUrl,
    "WordPress REST API",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 100);
  const maxPages = boundedInteger(config.maxPages, DEFAULT_MAX_PAGES, 50);
  const maxJobs = boundedInteger(config.maxJobs, pageSize * maxPages, 1000);
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<number>();
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let totalPages: number | null = null;

  for (let page = 1; page <= maxPages && jobs.length < maxJobs; page += 1) {
    const url = collectionUrl(config, page, pageSize);
    let rows: unknown[];
    try {
      const response = await fetchTextWithStatus(url, {
        ...options,
        ...hostPolicyForUrl(url),
        headers: { Accept: "application/json", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      sourceTotal ??= headerCount(response.headers, "x-wp-total");
      totalPages ??= headerCount(response.headers, "x-wp-totalpages");
      let parsed: z.ZodSafeParseResult<unknown[]>;
      try {
        parsed = collectionSchema.safeParse(JSON.parse(response.text));
      } catch (error) {
        throw new CollectorError(
          "WordPress REST response was not valid JSON",
          "invalid_json",
          response.status,
          error,
        );
      }
      if (!parsed.success) {
        throw new CollectorError(
          "WordPress REST collection was not an array",
          "invalid_response",
          response.status,
        );
      }
      rows = parsed.data;
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(url)));
      break;
    }

    // Posts that fail the schema are skipped and surface as a count shortfall.
    for (const row of rows) {
      const post = postSchema.safeParse(row);
      if (!post.success || jobs.length >= maxJobs) {
        continue;
      }
      if (seenIds.has(post.data.id)) {
        continue;
      }
      seenIds.add(post.data.id);
      jobs.push(wordPressRawPosting(config, source, post.data));
    }

    if (totalPages === null || page >= totalPages || rows.length === 0) {
      break;
    }
  }

  if (failures.length === 0 && (sourceTotal === null || totalPages === null)) {
    failures.push({
      kind: "listing",
      code: "invalid_response",
      message: "WordPress REST response omitted X-WP-Total/X-WP-TotalPages",
      httpStatus,
      url: canonicalUrl(firstUrl),
      externalId: null,
    });
  }
  const truncated =
    failures.length === 0 && sourceTotal !== null && jobs.length < sourceTotal;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `WordPress REST listing stopped at ${jobs.length} of ${sourceTotal} posts`,
      httpStatus,
      url: canonicalUrl(firstUrl),
      externalId: null,
    });
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    [],
    failures,
    truncated,
  );
  result.evidence = { sourceTotal };
  return result;
}
