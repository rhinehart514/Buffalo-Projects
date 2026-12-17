import { z } from "zod";

import type { RuntimeCollectorConfig } from "./collectorTypes";
import {
  FreshnessSchema,
  OpportunityKindSchema,
  SectorSchema,
  SourceTierSchema,
} from "./schema";
import definitions from "./sourceDefinitions.json";
import { isAutomaticJobSource } from "./sourceRegistry";

/**
 * Each reviewed definition's `collector` block, checked against the adapter
 * it names. An unknown adapter or key fails at load, not mid-refresh.
 */
const strings = z.array(z.string());
const labels = z.record(z.string(), z.string().nullable());
const count = z.number().int().positive();
const adapter = <A extends string, S extends z.ZodRawShape>(
  name: A,
  shape: S,
) =>
  z.strictObject({
    adapter: z.literal(name),
    opportunityKind: OpportunityKindSchema.optional(),
    organizationAliases: strings.optional(),
    ...shape,
  });

const CollectorSchema = z.discriminatedUnion("adapter", [
  adapter("workday-cxs", {
    host: z.string(),
    tenant: z.string(),
    board: z.string(),
    searchText: z.string().optional(),
    appliedFacets: z.record(z.string(), strings).optional(),
    siteLocations: z.record(z.string(), z.string()).optional(),
    pageSize: count.optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
    discovery: z.enum(["search", "sitemap"]).optional(),
  }),
  adapter("lever-postings-api", {
    companySlug: z.string(),
    apiBaseUrl: z.string().optional(),
    locationFilters: strings.optional(),
    pageSize: count.optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("greenhouse-board-api", {
    boardToken: z.string(),
    apiBaseUrl: z.string().optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("wordpress-rest", {
    apiBaseUrl: z.string(),
    postType: z.string(),
    locationTaxonomy: z.string().optional(),
    employmentTaxonomy: z.string().optional(),
    pageSize: count.optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("paylocity-board", {
    boardUrl: z.string(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("extra-space-careers", { siteUrl: z.string() }),
  adapter("direct-employers", { siteUrl: z.string(), company: z.string() }),
  adapter("loxo-board", { boardUrl: z.string() }),
  adapter("jsonld", { url: z.string(), freshness: FreshnessSchema.optional() }),
  adapter("icims-portal", { portalUrl: z.string(), maxJobs: count.optional() }),
  adapter("icims-career-site", {
    siteUrl: z.string(),
    query: z.record(z.string(), z.string()).optional(),
    pageSize: count.optional(),
    maxJobs: count.optional(),
  }),
  adapter("infor-landmark-jobs", {
    appUrl: z.string(),
    hrOrganization: z.string(),
    jobBoards: strings,
    pageSize: count.optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("pinpoint-postings-json", {
    siteUrl: z.string(),
    maxJobs: count.optional(),
  }),
  adapter("findly-search-api", {
    apiUrl: z.string(),
    companyName: z.string(),
    query: z.string().optional(),
    atsPortalIds: strings,
    regions: strings.optional(),
    pageSize: count.optional(),
    maxPages: count.optional(),
  }),
  adapter("jsonld-sitemap", {
    sitemapUrl: z.string(),
    jobPathPattern: z.string(),
    states: strings.optional(),
    maxJobs: count.optional(),
  }),
  adapter("nfta-job-notices", {
    listUrl: z.string(),
    maxJobs: count.optional(),
  }),
  adapter("erie-county-job-postings", {
    listUrl: z.string(),
    maxJobs: count.optional(),
  }),
  adapter("crelate-rss", { tenant: z.string() }),
  adapter("successfactors-rss", {
    siteUrl: z.string(),
    locale: z.string().optional(),
    maxJobs: count.optional(),
  }),
  adapter("paradox-career-site", {
    siteUrl: z.string(),
    states: strings,
    maxPages: count.optional(),
  }),
  adapter("phenom-career-site", {
    siteUrl: z.string(),
    localePath: z.string().optional(),
    states: strings,
    pageSize: count.optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
  }),
  adapter("statejobsny-vacancy-table", {
    regions: strings,
    counties: strings,
    maxJobs: count.optional(),
  }),
  adapter("eightfold-career-site", {
    siteUrl: z.string(),
    domain: z.string(),
    location: z.string(),
    distanceKm: z.number().positive().optional(),
    maxPages: count.optional(),
  }),
  adapter("talentbrew-location-pages", {
    siteUrl: z.string(),
    locationPath: z.string(),
    payLabel: z.string().optional(),
    maxPages: count.optional(),
  }),
  adapter("target-job-search", {
    siteUrl: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    maxDistanceKm: z.number().positive(),
    maxPages: count.optional(),
  }),
  adapter("recruitfront-board", {
    boardUrl: z.string(),
    tenants: strings,
    maxJobs: count.optional(),
  }),
  adapter("schoolspring-board", {
    domains: strings,
    pageSize: count.optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
  }),
  adapter("adp-workforce-now", {
    cid: z.string(),
    ccId: z.string().optional(),
    lang: z.string().optional(),
    maxPages: count.optional(),
    maxJobs: count.optional(),
    includeDetails: z.boolean().optional(),
  }),
  adapter("isolved-hire-sitemap", {
    boardUrl: z.string(),
    maxJobs: count.optional(),
    localInventory: z.boolean().optional(),
  }),
  adapter("civicplus-jobs", {
    jobsUrl: z.string(),
    location: z.string(),
    categories: labels.optional(),
    maxJobs: count.optional(),
  }),
  adapter("mycivilservice-portal", {
    portalUrl: z.string(),
    location: z.string(),
    sections: labels,
    maxJobs: count.optional(),
  }),
]);

const SourceSchema = z.strictObject({
  sourceId: z.string(),
  organization: z.string(),
  sourceUrl: z.string(),
  sourceTier: SourceTierSchema,
  sector: SectorSchema,
  geography: z.string(),
  platform: z.string(),
  verifiedAt: z.string().optional(),
});

/** Every reviewed, unpaused source an adapter can read. */
export const JOB_COLLECTOR_CONFIGS: readonly (RuntimeCollectorConfig &
  z.infer<typeof SourceSchema>)[] = definitions.flatMap(
  ({ source: rawSource, collector: rawCollector, paused }) => {
    // 43North's portfolio board has its own runner (`sourceRegistry.ts`).
    if (paused || !rawCollector || rawCollector.adapter === "consider") {
      return [];
    }
    const source = SourceSchema.parse(rawSource);
    const collector = CollectorSchema.parse(rawCollector);
    return [
      {
        ...source,
        canonicalSourceId: source.sourceId,
        ...collector,
        source,
      },
    ];
  },
);

export const AUTOMATED_COLLECTOR_CONFIGS = JOB_COLLECTOR_CONFIGS.filter(
  (config) => isAutomaticJobSource(config.sourceId),
);
