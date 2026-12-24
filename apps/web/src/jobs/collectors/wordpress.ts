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
  stringValue,
  workModeFromText,
} from "./http";
import { DEFAULT_MAX_PAGES, type CollectorResult } from "./types";
import { htmlText } from "./xml";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const wordPressRestConfig = {
  /** REST root, e.g. `https://westherrjobs.com/wp-json/wp/v2`. */
  apiBaseUrl: z.string(),
  postType: z.string(),
  /** Taxonomy whose embedded term names are the posting's locations. */
  locationTaxonomy: z.string().optional(),
  /** Taxonomy whose embedded term names describe the employment type. */
  employmentTaxonomy: z.string().optional(),
  pageSize: count.optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
  /** Read the rendered page of a record whose REST content is empty. */
  includeDetails: z.boolean().optional(),
};

export type WordPressRestCollectorConfig = CollectorConfig<
  typeof wordPressRestConfig
>;

export const wordPressRestCollector = defineCollector({
  name: "wordpress-rest",
  config: wordPressRestConfig,
  collect: collectWordPressRestJobsResult,
});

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

/** What a rendered posting page states that its REST record leaves empty. */
export interface PostingPageDetail {
  description: string | null;
  pay: string | null;
}

/** Fact-list rows such as `<li><strong>Base Wage:</strong> $16-$19/hr.</li>`. */
const FACT_ROW =
  /<li[^>]*>\s*<strong[^>]*>([^<]+?):?\s*<\/strong>([^<]*)<\/li>/gu;
const HEADING_ONLY = /^\s*<h2[^>]*>([\s\S]*?)<\/h2>\s*$/u;

/** An Elementor heading reading "Salary:", then the next heading's text. */
const ELEMENTOR_SALARY =
  /elementor-heading-title[^>]*>\s*Salary:\s*<[\s\S]*?elementor-heading-title[^>]*>([\s\S]*?)<\/(?:h[1-6]|p|span|div)>/u;

/** Pay from an Elementor posting page (HoliMont): "$16.50 Per Hour Starting". */
export function elementorStatedPay(html: string): string | null {
  const value = stringValue(htmlText(ELEMENTOR_SALARY.exec(html)?.[1] ?? ""));
  return value && /\$\s?\d/u.test(value) ? value : null;
}

/**
 * Description and pay from a Divi theme-builder posting page (West Herr):
 * the fact list under the title, then each `<h2>` section and its body. The
 * section listing dealership locations ends the posting; locations come from
 * the taxonomy. Only "Base Wage" is pay; bonus or commission potential is not.
 */
export function postingPageDetail(html: string): PostingPageDetail {
  const blocks = [
    ...html.matchAll(/<div class="et_pb_text_inner">([\s\S]*?)<\/div>/gu),
  ].map((match) => match[1] ?? "");
  const titleIndex = blocks.findIndex((block) => /<h1[\s>]/u.test(block));
  const kept: string[] = [];
  let pay: string | null = null;
  let afterHeading = false;
  for (const block of titleIndex < 0 ? [] : blocks.slice(titleIndex + 1)) {
    const heading = HEADING_ONLY.exec(block)?.[1];
    if (heading !== undefined && /location/iu.test(htmlText(heading))) {
      break;
    }
    const facts = [...block.matchAll(FACT_ROW)];
    if (facts.length > 0) {
      kept.push(block);
      const wage = facts.find(
        (row) => htmlText(row[1] ?? "").toLowerCase() === "base wage",
      );
      const value = stringValue(htmlText(wage?.[2] ?? ""));
      pay = value && /\$\s?\d/u.test(value) ? `Base Wage: ${value}` : null;
    } else if (heading !== undefined || afterHeading) {
      kept.push(block);
    }
    afterHeading = heading !== undefined;
  }
  const description = kept.join("\n").trim();
  return {
    description: htmlText(description) ? description : null,
    pay: pay ?? elementorStatedPay(html),
  };
}

function wordPressRawPosting(
  config: WordPressRestCollectorConfig,
  source: ReturnType<typeof buildSource>,
  post: WordPressPost,
  detail: PostingPageDetail | null,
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
    description: htmlText(content) ? content : (detail?.description ?? null),
    pay: detail?.pay ?? undefined,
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
 * inferred. West Herr's `position` records carry empty content and no ACF
 * fields (checked 2026-10-16), so with `includeDetails` an empty record reads
 * its rendered page for the description and stated base wage.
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
  const detailFailures: CollectorFailure[] = [];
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
      let detail: PostingPageDetail | null = null;
      const pageUrl = canonicalUrl(post.data.link);
      if (
        config.includeDetails &&
        pageUrl &&
        !htmlText(post.data.content?.rendered ?? "")
      ) {
        try {
          const page = await fetchTextWithStatus(pageUrl, {
            ...options,
            ...hostPolicyForUrl(firstUrl),
            headers: { Accept: "text/html", ...options.headers },
          });
          detail = postingPageDetail(page.text);
        } catch (error) {
          detailFailures.push({
            ...collectorFailure(error, "detail", pageUrl, String(post.data.id)),
            kind: "detail",
          });
        }
      }
      jobs.push(wordPressRawPosting(config, source, post.data, detail));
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
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = { sourceTotal };
  return result;
}
