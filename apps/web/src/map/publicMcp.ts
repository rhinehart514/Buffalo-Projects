import "server-only";

import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import { createPublicMapContext } from "./data";
import {
  publicSearchJev,
  searchPublicMap,
  type PublicSearchJev,
} from "./publicSearchJev";
import {
  ClarificationAnswersSchema,
  PublicMapLayerSchema,
  PublicSearchResponseSchema,
  type PublicSearchResult,
} from "./searchContract";
import type { PublicMapItem, PublicMapLayer } from "./types";

const SITE_URL = "https://buffaloprojects.com";

export const findWhatMattersInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .describe(
        "The job, event, or connected location the person wants to find in Buffalo or Western New York, in their own words.",
      ),
    kinds: z
      .array(PublicMapLayerSchema)
      .min(1)
      .max(3)
      .transform((kinds) => [...new Set(kinds)])
      .optional()
      .describe(
        "Optional result kinds when the person explicitly asks for jobs, events, or locations connected to those records. Buffalo Projects does not publish a standalone places directory.",
      ),
    clarified: ClarificationAnswersSchema.optional().describe(
      'Answers to an earlier clarification, keyed by its id, such as {"workMode": "remote"}. Each is applied as an explicit filter.',
    ),
    limit: cappedLimit(12, 6).describe(
      "Maximum number of organizations, events, and places: default 6, at most 12; a larger number returns 12.",
    ),
  })
  .strict();

/**
 * The public search response, with every path made an absolute URL on the
 * site, plus the boundaries an agent must respect.
 */
export const findWhatMattersOutputSchema = PublicSearchResponseSchema.omit({
  query: true,
  layers: true,
}).extend({
  request: z.string(),
  boundaries: z.object({
    sourceOwnership: z.string(),
    freshness: z.string(),
    privacy: z.string(),
  }),
});

export type FindWhatMattersInput = z.input<typeof findWhatMattersInputSchema>;
export type FindWhatMattersOutput = z.infer<typeof findWhatMattersOutputSchema>;

export interface FindWhatMattersDependencies {
  getItems?: () => readonly PublicMapItem[];
  jev?: PublicSearchJev;
  siteUrl?: string;
}

function absoluteUrl(value: string | null, siteUrl: string): string | null {
  if (!value) {
    return null;
  }
  try {
    return new URL(value, siteUrl).toString();
  } catch {
    return null;
  }
}

function withAbsoluteUrls(
  result: PublicSearchResult,
  siteUrl: string,
): PublicSearchResult {
  if (result.kind !== "organization") {
    return { ...result, detailPath: absoluteUrl(result.detailPath, siteUrl) };
  }
  return {
    ...result,
    path: absoluteUrl(result.path, siteUrl),
    postings: result.postings.map((posting) => ({
      ...posting,
      detailPath:
        absoluteUrl(posting.detailPath, siteUrl) ?? posting.detailPath,
      sourceUrl: absoluteUrl(posting.sourceUrl, siteUrl),
    })),
  };
}

export async function findWhatMatters(
  rawInput: FindWhatMattersInput,
  dependencies: FindWhatMattersDependencies = {},
): Promise<FindWhatMattersOutput> {
  const input = findWhatMattersInputSchema.parse(rawInput);
  const getItems =
    dependencies.getItems ?? (() => createPublicMapContext().items);
  const siteUrl = dependencies.siteUrl ?? SITE_URL;
  const layers: PublicMapLayer[] = input.kinds ?? ["job", "event", "place"];

  // Parsing drops the response's own query and layers for the output shape.
  const response = await searchPublicMap(
    {
      query: input.request,
      history: [],
      layers,
      limit: input.limit,
      clarified: input.clarified ?? {},
    },
    getItems(),
    dependencies.jev ?? publicSearchJev("public-mcp-find"),
  );

  return findWhatMattersOutputSchema.parse({
    ...response,
    request: input.request,
    results: response.results.map((result) =>
      withAbsoluteUrls(result, siteUrl),
    ),
    boundaries: {
      sourceOwnership:
        "The credited employer or event host controls applications, registration, prices, eligibility, schedules, and decisions. Continue at the source.",
      freshness:
        'Use each result\'s checks. "unknown" means nothing published says; do not present it as known. basis "classified" or "judged" is a model decision, not a quote.',
      privacy:
        "This search is accountless and read-only. It does not create a Project, save the request, or publish a person's identity or work.",
    },
  });
}
