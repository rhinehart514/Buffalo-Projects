import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getPublicMapItems } from "./data";
import {
  describeIntent,
  rankPublicMapItems,
  type PublicSearchIntent,
} from "./publicSearch";
import { interpretPublicSearchQuery } from "./publicSearchAi";
import type { PublicMapItem, PublicMapLayer, PublicMapOpening } from "./types";

const SITE_URL = "https://buffaloprojects.com";
const publicMapLayerSchema = z.enum(["job", "event", "place"]);
const publicResultKindSchema = z.enum(["job", "event", "place"]);

export const findWhatMattersInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .describe(
        "The job, event, or connected location the person wants to find in Buffalo or Western New York.",
      ),
    kinds: z
      .array(publicMapLayerSchema)
      .min(1)
      .max(3)
      .transform((kinds) => [...new Set(kinds)])
      .optional()
      .describe(
        "Optional result kinds when the person explicitly asks for jobs, events, or locations connected to those records. Buffalo Projects does not publish a standalone places directory.",
      ),
    limit: z
      .number()
      .int()
      .min(1)
      .max(12)
      .default(6)
      .describe("Maximum number of source identities to return."),
  })
  .strict();

const sourceSchema = z.object({
  name: z.string(),
  url: z.string().url().nullable(),
});

const openingSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  location: z.string(),
  compensation: z.string().nullable(),
  deadline: z.string().nullable(),
  freshness: z.string(),
  detailsUrl: z.string().url(),
  actionUrl: z.string().url().nullable(),
});

const resultSchema = z.object({
  id: z.string(),
  kind: publicResultKindSchema,
  title: z.string(),
  organization: z.string(),
  summary: z.string(),
  location: z.string(),
  facts: z.array(z.string()),
  date: z.string().nullable(),
  freshness: z.string(),
  why: z.array(z.string()),
  gaps: z.array(z.string()),
  source: sourceSchema,
  detailsUrl: z.string().url().nullable(),
  openings: z.array(openingSchema),
});

export const findWhatMattersOutputSchema = z.object({
  request: z.string(),
  interpretation: z.string(),
  mode: z.enum(["ai", "local"]),
  criteria: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      strength: z.enum(["required", "preferred"]),
    }),
  ),
  results: z.array(resultSchema),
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
  interpret?: (request: string) => Promise<{
    intent: PublicSearchIntent;
    mode: "ai" | "local";
  }>;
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

function selectedOpenings(
  item: PublicMapItem,
  matchingOpeningIds: readonly string[],
): readonly PublicMapOpening[] {
  if (!item.openings?.length) {
    return [];
  }
  if (!matchingOpeningIds.length) {
    return item.openings.slice(0, 4);
  }
  const matchingIds = new Set(matchingOpeningIds);
  return item.openings
    .filter((opening) => matchingIds.has(opening.id))
    .slice(0, 4);
}

function publicKind(
  item: PublicMapItem,
): z.infer<typeof publicResultKindSchema> {
  return item.kind === "venue" ? "place" : item.kind;
}

export async function findWhatMatters(
  rawInput: FindWhatMattersInput,
  dependencies: FindWhatMattersDependencies = {},
): Promise<FindWhatMattersOutput> {
  const input = findWhatMattersInputSchema.parse(rawInput);
  const getItems = dependencies.getItems ?? getPublicMapItems;
  const interpret =
    dependencies.interpret ??
    ((request: string) =>
      interpretPublicSearchQuery(request, "public-mcp-find"));
  const siteUrl = dependencies.siteUrl ?? SITE_URL;
  const layers: PublicMapLayer[] = input.kinds ?? ["job", "event", "place"];

  const { intent, mode } = await interpret(input.request);
  const items = getItems();
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const matches = rankPublicMapItems(items, intent, layers, input.limit);
  const results = matches.flatMap((match) => {
    const item = itemsById.get(match.id);
    if (!item) {
      return [];
    }
    return [
      {
        id: item.id,
        kind: publicKind(item),
        title: item.title,
        organization: item.organization,
        summary: item.summary,
        location: item.locationLabel,
        facts: [...item.facts],
        date: item.date,
        freshness: item.freshnessLabel,
        why: match.why,
        gaps: match.gaps,
        source: {
          name: item.sourceName,
          url: absoluteUrl(item.sourceUrl, siteUrl),
        },
        detailsUrl: absoluteUrl(
          item.organizationPath ?? item.detailPath,
          siteUrl,
        ),
        openings: selectedOpenings(item, match.matchingOpeningIds).map(
          (opening) => ({
            id: opening.id,
            title: opening.title,
            summary: opening.description,
            location: opening.locationLabel,
            compensation: opening.compensation,
            deadline: opening.deadline,
            freshness: opening.freshnessLabel,
            detailsUrl: new URL(opening.detailPath, siteUrl).toString(),
            actionUrl: absoluteUrl(opening.sourceUrl, siteUrl),
          }),
        ),
      },
    ];
  });

  return findWhatMattersOutputSchema.parse({
    request: input.request,
    interpretation: describeIntent(intent),
    mode,
    criteria: intent.criteria.map(({ label, value, strength }) => ({
      label,
      value,
      strength,
    })),
    results,
    boundaries: {
      sourceOwnership:
        "The credited employer or event host controls applications, registration, prices, eligibility, schedules, and decisions. Continue at the source.",
      freshness:
        "Use each result's freshness and gaps. Do not present missing or unverified facts as known.",
      privacy:
        "This search is accountless and read-only. It does not create a Project, save the request, or publish a person's identity or work.",
    },
  });
}

const SERVER_INSTRUCTIONS =
  "Use find_what_matters to find current jobs or events in Buffalo or Western New York, including locations connected to those records. Return only relevant published records, explain why each fits, include the credited source and direct action link, and state important gaps. If the person asks for help building, learning, solving, or contributing, return a job or event only when it directly fits; this tool does not perform or continue their work. Buffalo Projects does not control an employer's or event host's rules or decisions. The tool is free, accountless, read-only, and does not save the person's request.";

export function createPublicBuffaloMcpServer(
  dependencies: FindWhatMattersDependencies = {},
): McpServer {
  const server = new McpServer(
    { name: "buffalo-projects-public", version: "0.1.0" },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "find_what_matters",
    {
      title: "Find what matters in Buffalo",
      description:
        "Find current jobs or events in Buffalo or Western New York, including locations connected to those records. Returns source links, freshness, relevance reasons, and known gaps. It does not perform the person's work, save the request, or make source-owned decisions.",
      inputSchema: findWhatMattersInputSchema,
      outputSchema: findWhatMattersOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      const result = await findWhatMatters(input, dependencies);
      return {
        structuredContent: result,
        content: [
          {
            type: "text",
            text:
              result.results.length === 0
                ? `No current public results matched: ${result.interpretation}. Say that plainly, preserve the stated criteria, and do not invent an alternative.`
                : `Found ${result.results.length} current source-attributed result${result.results.length === 1 ? "" : "s"}: ${result.interpretation}. Use the structured result to explain fit, gaps, freshness, and the real source-owned next action.`,
          },
        ],
      };
    },
  );

  return server;
}
