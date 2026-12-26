import { z } from "zod";

import definitions from "../sourceDefinitions.json";

import { boardConfig, boardSystemFromUrl } from "./boards";
import type { SourceDefinition } from "./gate";
import { siteHost } from "./pages";

import { canonicalIdentityKey } from "@/publicData/identity";

/**
 * What Buffalo Projects already reads, by board, by website and by name, so
 * a company filed under another name or a parent comes back as registered.
 */
export interface RegisteredSources {
  /** Whether this source is still registered. */
  has(sourceId: string): boolean;
  byBoard(boardKey: string): string | null;
  bySite(url: string): string | null;
  byName(name: string): string | null;
  /** The source reading the same board as this candidate, whatever its name. */
  byCandidate(
    candidate: Pick<SourceDefinition, "source" | "collector">,
  ): string | null;
}

const text = z.string().optional();
const DefinitionSchema = z.object({
  source: z.object({
    sourceId: z.string(),
    organization: text,
    sourceUrl: text,
  }),
  collector: z
    .object({
      adapter: z.string(),
      tenant: text,
      board: text,
      boardToken: text,
      companySlug: text,
      cid: text,
      ccId: text,
      domains: z.array(z.string()).optional(),
      organizationAliases: z.array(z.string()).optional(),
      portalUrl: text,
      boardUrl: text,
      siteUrl: text,
      appUrl: text,
      jobsUrl: text,
      url: text,
      listUrl: text,
      pageUrl: text,
    })
    .nullish(),
  policy: z.object({ republisher: z.boolean().optional() }).optional(),
});
type Definition = z.infer<typeof DefinitionSchema>;

/** The domain a site answers as; a government host stands alone. */
function siteKey(url: string): string {
  const host = siteHost(url);
  return host.endsWith(".gov") ? host : host.split(".").slice(-2).join(".");
}

/** The board addresses a collector block carries. */
function boardUrls(collector: NonNullable<Definition["collector"]>) {
  const { portalUrl, boardUrl, siteUrl, appUrl, jobsUrl, url } = collector;
  return [portalUrl, boardUrl, siteUrl, appUrl, jobsUrl, url];
}

/** Every board key a definition answers to. */
function boardKeys({ source, collector }: Definition): string[] {
  if (!collector) {
    return [];
  }
  const keys: string[] = [];
  switch (collector.adapter) {
    case "workday-cxs":
      keys.push(`workday:${collector.tenant}:${collector.board}`);
      break;
    case "greenhouse-board-api":
      keys.push(`greenhouse:${collector.boardToken}`);
      break;
    case "lever-postings-api":
      keys.push(`lever:${collector.companySlug}`);
      break;
    case "adp-workforce-now":
      keys.push(`adp:${collector.cid}:${collector.ccId ?? "19000101_000001"}`);
      break;
    case "crelate-rss":
      keys.push(`crelate:${collector.tenant}`);
      break;
    case "schoolspring-board":
      keys.push(...(collector.domains ?? []).map((d) => `schoolspring:${d}`));
      break;
  }
  // A board URL says the same thing whichever adapter reads it.
  for (const url of [source.sourceUrl, ...boardUrls(collector)]) {
    const system = url ? boardSystemFromUrl(url) : null;
    if (url && system) {
      const found = boardConfig(
        { system, url, evidence: "url" },
        { organization: "", city: "", html: "", pageUrl: url },
      );
      if (found) {
        keys.push(found.boardKey);
      }
    }
  }
  return keys.map((key) => key.toLowerCase());
}

export function registeredSources(
  /** One employer's key, however its name is filed or registered. */
  nameKey: (name: string) => string,
  list: readonly object[] = definitions,
): RegisteredSources {
  const boards = new Map<string, string>();
  const sites = new Map<string, string>();
  const names = new Map<string, string>();
  const ids = new Set<string>();
  for (const definition of list.map((entry) => DefinitionSchema.parse(entry))) {
    const { source, collector, policy } = definition;
    ids.add(source.sourceId);
    if (policy?.republisher) {
      continue;
    }
    for (const key of boardKeys(definition)) {
      boards.set(key, source.sourceId);
    }
    const urls = collector
      ? [...boardUrls(collector), collector.listUrl, collector.pageUrl]
      : [];
    for (const url of [source.sourceUrl, ...urls]) {
      // A shared hiring system's domain says nothing about the employer.
      if (url && !boardSystemFromUrl(url)) {
        sites.set(siteKey(url), source.sourceId);
      }
    }
    for (const name of [
      source.organization,
      ...(collector?.organizationAliases ?? []),
    ]) {
      const key = name ? nameKey(name) : "";
      if (key.length >= 6) {
        names.set(key, source.sourceId);
      }
    }
  }
  const bySite = (url: string) =>
    boardSystemFromUrl(url) ? null : (sites.get(siteKey(url)) ?? null);
  return {
    has: (sourceId) => ids.has(sourceId),
    byBoard: (key) => boards.get(key.toLowerCase()) ?? null,
    bySite,
    byCandidate: (candidate) => {
      const definition = DefinitionSchema.parse(candidate);
      const board = boardKeys(definition).find((key) => boards.has(key));
      const { sourceUrl } = definition.source;
      return board
        ? (boards.get(board) ?? null)
        : sourceUrl
          ? bySite(sourceUrl)
          : null;
    },
    byName: (name) =>
      canonicalIdentityKey(name) ? (names.get(nameKey(name)) ?? null) : null,
  };
}
