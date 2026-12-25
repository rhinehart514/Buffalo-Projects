import { z } from "zod";

import {
  searchOutcome,
  type FinishedSearch,
  type LookedForKind,
} from "./lookedFor";
import { finishedPublicSearch } from "./searchObservation";
import { filterTerm, termsNamedIn } from "./terms";

import {
  answeredToolCalls,
  FIRST_PARTY_CLIENT_HEADER,
  type AnsweredToolCall,
} from "@/ops/mcpUsage";
import { PublicSearchFiltersSchema } from "@/search/searchContract";

// The searches an agent made in one MCP request, each reduced to a kind,
// listed terms and an outcome. The agent's words are read here, in memory, to
// find the listed terms they name, and go no further. Names it filtered by
// (an employer, host, venue, agency or place) are not read at all.

/** The most searches one request is counted for. */
const MAX_COUNTED_CALLS = 10;
/** What find_what_matters shows when the call names no limit. */
const DEFAULT_MATTERS = 6;

const words = z.string().optional().catch(undefined);
const flag = z.boolean().optional().catch(undefined);
const list = z.array(z.string()).optional().catch(undefined);

const argsSchema = z.object({
  query: words,
  skill: words,
  occupation: words,
  license: words,
  type: words,
  sector: words,
  workMode: words,
  employmentType: words,
  kind: words,
  topic: list,
  kinds: list,
  limit: z.number().optional().catch(undefined),
  entryLevel: flag,
  noDegreeRequired: flag,
  // What makes a call something other than a first look for something.
  cursor: z.unknown().optional(),
  offset: z.number().optional().catch(undefined),
  newSince: z.unknown().optional(),
  programId: z.unknown().optional(),
  buyers: z.unknown().optional(),
  clarified: z.unknown().optional(),
});
type Args = z.infer<typeof argsSchema>;

const answerSchema = z.object({
  total: z.number().optional().catch(undefined),
  pagination: z
    .object({ totalMatching: z.number().optional() })
    .optional()
    .catch(undefined),
  relaxed: z.unknown().optional(),
  interpreted: z
    .object({ relaxed: z.unknown().optional() })
    .nullish()
    .catch(undefined),
  filters: PublicSearchFiltersSchema.optional().catch(undefined),
  coverage: z
    .object({ checkedAt: z.string().nullish() })
    .optional()
    .catch(undefined),
  results: z
    .array(z.object({ matchingOpenings: z.number().nullish() }))
    .optional()
    .catch(undefined),
});
type Answer = z.infer<typeof answerSchema>;

interface Read {
  readonly kind: LookedForKind;
  /** Read for listed terms, never kept. */
  readonly text: readonly (string | undefined)[];
  readonly chosen?: readonly string[];
  /** How many matched; null when the answer can't say. */
  readonly results: number | null;
}

const chosen = (
  group: Parameters<typeof filterTerm>[0],
  ...values: readonly (string | undefined)[]
) => values.flatMap((value) => (value ? [filterTerm(group, value)] : []));

/** An easier search that found something means the one asked for did not. */
const matched = (relaxed: boolean, results: number | undefined) =>
  relaxed ? 0 : (results ?? null);

/** Most look an organization up by name, so one match is the one they wanted. */
function foundOne(results: number | undefined): number | null {
  return results === undefined ? null : results ? Number.POSITIVE_INFINITY : 0;
}

/** Each public search of one kind, and what its call and answer say. */
const SEARCH_TOOLS = {
  search_jobs: (args, answer) => ({
    kind: "job",
    text: [args.query, args.skill, args.occupation, args.license],
    chosen: [
      ...chosen("sector", args.sector),
      ...chosen("work", args.workMode),
      ...chosen("type", args.employmentType),
      ...(args.entryLevel ? ["entry-level"] : []),
      ...(args.noDegreeRequired ? ["no-degree"] : []),
      ...chosen("skill", args.skill),
    ],
    results: matched(
      Boolean(answer.interpreted?.relaxed),
      answer.pagination?.totalMatching,
    ),
  }),
  search_events: (args, answer) => ({
    kind: "event",
    text: [args.query, args.type],
    chosen: chosen("topic", ...(args.topic ?? [])),
    results: answer.pagination?.totalMatching ?? null,
  }),
  search_funding: (args, answer) => ({
    kind: "funding",
    text: [args.query],
    chosen: chosen("kind", args.kind),
    results: matched(Boolean(answer.relaxed), answer.total),
  }),
  find_funding_calls: (args, answer) => ({
    kind: "funding",
    text: [args.query],
    // Never read means the source didn't answer, not that nothing is open.
    results: answer.coverage?.checkedAt ? (answer.total ?? null) : null,
  }),
  find_organizations: (args, answer) => ({
    kind: "organization",
    text: [args.query],
    results: foundOne(answer.results?.length),
  }),
} satisfies Record<string, (args: Args, answer: Answer) => Read>;

const isSearchTool = (tool: string): tool is keyof typeof SEARCH_TOOLS =>
  Object.hasOwn(SEARCH_TOOLS, tool);

/**
 * Not a first look: another page, a check for what's new since last time, a
 * lookup by id, or an answer to our own question.
 */
function isFollowUp(args: Args): boolean {
  return Boolean(
    args.cursor ||
    args.offset ||
    args.newSince ||
    args.programId ||
    args.buyers ||
    args.clarified,
  );
}

/** find_what_matters reads one request across kinds, as the map does. */
function acrossKinds(args: Args, answer: Answer): FinishedSearch[] {
  const { filters, results } = answer;
  if (!args.query || !filters || !results) {
    return [];
  }
  return [
    finishedPublicSearch({
      query: args.query,
      layers: args.kinds ?? [],
      filters,
      results: answer.relaxed
        ? 0
        : // A full list was cut at its limit, so it says nothing about few.
          results.length >= (args.limit ?? DEFAULT_MATTERS)
          ? Number.POSITIVE_INFINITY
          : results.reduce(
              (total, result) => total + (result.matchingOpenings || 1),
              0,
            ),
    }),
  ];
}

function finishedSearch(call: AnsweredToolCall): FinishedSearch[] {
  const parsedArgs = argsSchema.safeParse(call.args);
  const parsedAnswer = answerSchema.safeParse(call.structured);
  if (!call.ok || !parsedArgs.success || !parsedAnswer.success) {
    return [];
  }
  const args = parsedArgs.data;
  const answer = parsedAnswer.data;
  if (isFollowUp(args)) {
    return [];
  }
  if (call.tool === "find_what_matters") {
    return acrossKinds(args, answer);
  }
  if (!isSearchTool(call.tool)) {
    return [];
  }
  const read: Read = SEARCH_TOOLS[call.tool](args, answer);
  const { kind, text, chosen: ids = [], results } = read;
  const said = text.filter(Boolean).join(" ");
  if (results === null || !(said || ids.length)) {
    return [];
  }
  const outcome = searchOutcome(results);
  return [
    {
      kind,
      outcome,
      terms: outcome === "found" ? [] : termsNamedIn(kind, said, ids),
    },
  ];
}

/**
 * Every search in one answered MCP request. Our own tools (monitors, the
 * Slack job search) name themselves in a header and are left out.
 */
export function agentSearches(
  request: Request,
  body: string,
  answer: string,
): FinishedSearch[] {
  if (request.headers.has(FIRST_PARTY_CLIENT_HEADER)) {
    return [];
  }
  return answeredToolCalls(body, answer)
    .slice(0, MAX_COUNTED_CALLS)
    .flatMap(finishedSearch);
}
