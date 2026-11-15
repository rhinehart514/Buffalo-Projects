import { z } from "zod";

import { SectorSchema, SourceTierSchema } from "./schema";
import definitions from "./sourceDefinitions.json";

const byId = new Map(
  definitions.map((definition) => [definition.source.sourceId, definition]),
);

const portfolioDefinition = definitions.find(
  (definition) => definition.collector?.adapter === "consider",
)!;
export const FORTY_THREE_NORTH_COLLECTION = z
  .object({
    pageSize: z.number(),
    maxPages: z.number(),
    maxJobs: z.number(),
    verifyCanonicalDetails: z.boolean(),
  })
  .parse(portfolioDefinition.collector);
export const FORTY_THREE_NORTH_SOURCE = z
  .object({
    sourceId: z.string(),
    organization: z.string(),
    sourceUrl: z.string(),
    sourceTier: SourceTierSchema,
    sector: SectorSchema,
    geography: z.string(),
    platform: z.string(),
  })
  .parse(portfolioDefinition.source);
export const FORTY_THREE_NORTH_SOURCE_ID = FORTY_THREE_NORTH_SOURCE.sourceId;
export const WNY_PORTFOLIO_BOARD_PREFIX = "43north-jobs-";
/** Source ids of openings an Organization's own team posted on Buffalo Projects. */
export const ORGANIZATION_SOURCE_PREFIX = "organization:";

export function jobSourcePolicy(sourceId: string) {
  return byId.get(sourceId)?.policy;
}

export function isAutomaticJobSource(sourceId: string): boolean {
  return jobSourcePolicy(sourceId)?.automatic === true;
}

export function isRegisteredWnyCompany(sourceId: string): boolean {
  return jobSourcePolicy(sourceId)?.wnyCompany === true;
}

export const PAUSED_JOB_SOURCES = definitions.flatMap(({ source, paused }) =>
  paused ? [{ sourceId: source.sourceId, ...paused }] : [],
);

export const FORTY_THREE_NORTH_ACCESS = z
  .object({
    endpoint: z.string(),
    boardId: z.string(),
    parentSlug: z.string(),
    allowedSourceHosts: z.array(z.string()),
    allowedApplyHosts: z.array(z.string()),
  })
  .parse(portfolioDefinition.access);
