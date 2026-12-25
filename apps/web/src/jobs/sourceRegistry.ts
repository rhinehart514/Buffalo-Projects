import { z } from "zod";

import { SectorSchema, SourceTierSchema } from "./schema";
import type { SourceDefinition } from "./sourceDefinition";
import definitions from "./sourceDefinitions.json";

/** How a source is trusted and scoped; the rest of the code asks by flag. */
const JobSourcePolicySchema = z.strictObject({
  /** Read by the unattended refresh. */
  automatic: z.boolean(),
  /** The employer's own complete inventory: a job missing from it has closed. */
  authoritative: z.boolean(),
  /** Every posting is in WNY, so none has to name a place. */
  localInventory: z.boolean(),
  /** The employer, or every employer on the board, is a WNY company. */
  wnyCompany: z.boolean(),
  /** Lists other employers' openings; each employer's own system outranks it. */
  republisher: z.boolean().default(false),
  /** Lists openings worldwide, so each one must name a WNY place. */
  requiresPlaceEvidence: z.boolean().default(false),
  /** Its older pay may be the board's estimate (`estimatedPay.ts`). */
  mayCarryEstimatedPay: z.boolean().default(false),
});

const byId = new Map(
  definitions.map(({ source, policy }) => [
    source.sourceId,
    { source, policy: JobSourcePolicySchema.parse(policy) },
  ]),
);

const portfolioDefinition = definitions.find(
  (definition) => definition.collector?.adapter === "consider",
)!;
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

/**
 * For the gate only (`finder/gate.ts`): reads under a candidate's policy as
 * the refresh would once it is registered. Call the returned function to
 * forget it; a registered source keeps its own policy.
 */
export function admitCandidateSource(
  source: SourceDefinition["source"],
  policy: SourceDefinition["policy"],
): () => void {
  const previous = byId.get(source.sourceId);
  byId.set(source.sourceId, {
    // SAFETY: only `sourceId`, `organization` and `policy` are read from a candidate.
    source: source as (typeof definitions)[number]["source"],
    policy: JobSourcePolicySchema.parse(policy),
  });
  return () => {
    if (previous) {
      byId.set(source.sourceId, previous);
    } else {
      byId.delete(source.sourceId);
    }
  };
}

export function jobSourcePolicy(sourceId: string) {
  return byId.get(sourceId)?.policy;
}

/** The page the source's openings are read from, as registered. */
export function jobSourceUrl(sourceId: string): string | null {
  const source = byId.get(sourceId)?.source;
  return (source && "sourceUrl" in source ? source.sourceUrl : null) ?? null;
}

export function isAutomaticJobSource(sourceId: string): boolean {
  return jobSourcePolicy(sourceId)?.automatic === true;
}

/** A board that lists other employers' openings, such as 43North's. */
export function isRepublisher(sourceId: string): boolean {
  return jobSourcePolicy(sourceId)?.republisher === true;
}

export function isRegisteredWnyCompany(sourceId: string): boolean {
  return jobSourcePolicy(sourceId)?.wnyCompany === true;
}

/**
 * Every name an employer read by an automatic Job Source goes by: the
 * registered organization, its aliases, and each part of a combined label
 * ("Delaware North / Patina Group", "Lactalis USA (Buffalo plant)").
 */
export function readEmployerNames(): string[] {
  const names = new Set<string>();
  for (const { source, collector, policy } of definitions) {
    if (!collector || !policy.automatic || !("organization" in source)) {
      continue;
    }
    const aliases: readonly string[] =
      ("organizationAliases" in collector
        ? collector.organizationAliases
        : null) ?? [];
    for (const label of [source.organization, ...aliases]) {
      const plain = label.replace(/\s*\([^)]*\)/gu, "");
      for (const part of [plain, ...plain.split(/\s+\/\s+/u)]) {
        if (part.trim()) {
          names.add(part.trim());
        }
      }
    }
  }
  return [...names].sort((left, right) => left.localeCompare(right));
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
