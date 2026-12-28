import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import { awardRange } from "./amount";
import {
  fundingCheckedAt,
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
  searchFunding,
  takesNoEquity,
} from "./catalog";
import {
  FUNDING_FACT_FIELDS,
  FUNDING_KINDS,
  type FundingProgram,
} from "./contracts";
import { sayNeed, splitByNeed } from "./need";

import { means } from "@/kernel/shape";
import { agentPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { closestWords } from "@/lib/wordMatch";

export const agentProgramSchema = z.object({
  id: z.string(),
  name: z.string(),
  organizer: z.object({ name: z.string(), url: z.url() }),
  kind: z.enum(FUNDING_KINDS),
  summary: z.string(),
  status: z.enum(["deadline", "rolling", "upcoming"]),
  deadline: z.iso.date().nullable(),
  opensAt: z.iso.date().nullable(),
  noEquityStated: z.boolean(),
  facts: z.array(
    z.object({
      field: z.enum(FUNDING_FACT_FIELDS),
      text: z.string(),
      quote: z.string(),
    }),
  ),
  sourceUrl: z.url(),
  applyUrl: z.url().nullable(),
  url: z.url(),
  checkedAt: z.iso.date(),
});

const GUIDANCE =
  "Every fact is a quote from the organizer's own page, checked on checkedAt. Repeat only what the facts say, and send the person to applyUrl or sourceUrl to apply. The organizer decides who gets in; Buffalo Projects applies for no one, ranks no one and takes no stake.";

export const searchFundingMcpInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("Words to match, e.g. 'food', 'clean energy', 'pre-seed'."),
    kind: z
      .enum(FUNDING_KINDS)
      .optional()
      .describe(
        "Only this kind.",
      ),
    deadlineBefore: z.iso
      .date()
      .optional()
      .describe("Only programs whose deadline falls on or before this day."),
    noEquity: z
      .boolean()
      .optional()
      .describe("Only programs whose own page says they take no equity."),
    amount: means("money", z.number().min(1).max(1_000_000_000))
      .optional()
      .describe("Dollars needed: only programs whose page states that much."),
    // Ten is about 15K characters; total says how many more there are.
    limit: cappedLimit(50, 10),
    programId: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Load one program instead of searching: its id or page URL. The other inputs are ignored.",
      ),
  })
  .strict();

export const searchFundingMcpOutputSchema = z.object({
  programs: z.array(agentProgramSchema),
  total: z.number().int().min(0),
  relaxed: z
    .object({
      droppedWords: z.string(),
      keptWords: z.string().optional(),
      note: z.string(),
    })
    .nullable()
    .describe(
      "Set when no program had every word in query: these match keptWords, or, without it, only the other filters. Judge fit from each summary.",
    ),
  /** With amount: who to ask, since their page doesn't say how much. */
  doesntSay: z.array(z.object({ name: z.string(), url: z.url() })).optional(),
  checkedAt: z.iso.date().nullable(),
  url: z.url(),
  guidance: z.string(),
  program: agentProgramSchema
    .nullable()
    .optional()
    .describe(
      "Only when programId was passed: that program with every fact quoted from its source, or null once its deadline has passed or the id is unknown. programs is then empty.",
    ),
});

export function toAgentProgram(program: FundingProgram) {
  return {
    id: program.id,
    name: program.name,
    organizer: program.organizer,
    kind: program.kind,
    summary: program.summary,
    status: program.status,
    deadline: program.deadline,
    opensAt: program.opensAt,
    noEquityStated: takesNoEquity(program),
    facts: program.facts,
    sourceUrl: program.sourceUrl,
    applyUrl: program.applyUrl,
    url: agentPageUrl(fundingProgramPath(program.id)),
    checkedAt: program.checkedAt,
  };
}

type SearchInput = z.output<typeof searchFundingMcpInputSchema>;

/** What matches, in order, and what every answer about the list says. */
async function findFunding(
  search: Omit<SearchInput, "limit" | "programId" | "amount">,
  today: string,
  programs?: readonly FundingProgram[],
) {
  let matches = searchFunding(search, today, programs);
  let relaxed: {
    droppedWords: string;
    keptWords?: string;
    note: string;
  } | null = null;
  // Programs rarely name the product ("hardware", "SaaS"). Keep the words
  // some program does use; with none, the few open ones are better than
  // nothing. Either way, say so.
  if (matches.length === 0 && search.query) {
    const closest = await closestWords(
      search.query,
      (query) => searchFunding({ ...search, query }, today, programs).length,
    );
    const everything = searchFunding(
      { ...search, query: closest?.kept },
      today,
      programs,
    );
    if (closest) {
      matches = everything;
      relaxed = {
        droppedWords: closest.dropped,
        keptWords: closest.kept,
        note: `No open program mentions all of "${search.query}", so these ${everything.length} mention "${closest.kept}"${closest.dropped ? ` and not "${closest.dropped}"` : ""}. Judge fit from each summary, search again without query for every open program, or call check_funding_fit with the company's place, age and sector.`,
      };
    } else if (everything.length > 0) {
      matches = everything;
      relaxed = {
        droppedWords: search.query,
        note: `No open program mentions "${search.query}", so these are all ${everything.length} that pass the other filters. Judge fit from each summary, or call check_funding_fit with the company's place, age and sector.`,
      };
    }
  }
  return {
    matches,
    relaxed,
    checkedAt: fundingCheckedAt(listOpenFunding(today, programs)),
    url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
    guidance: GUIDANCE,
  };
}

/** One search of the open list, for whoever asks. */
export async function answerFundingSearch(
  { limit, programId, amount, ...search }: SearchInput,
  today: string,
  programs?: readonly FundingProgram[],
) {
  if (programId !== undefined) {
    const program = getOpenFunding(
      programId.replace(/^.*\/funding\//u, ""),
      today,
      programs,
    );
    return {
      programs: [],
      total: 0,
      relaxed: null,
      checkedAt: program?.checkedAt ?? null,
      url: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
      guidance: GUIDANCE,
      program: program ? toAgentProgram(program) : null,
    };
  }
  const { matches, ...about } = await findFunding(search, today, programs);
  const split =
    amount === undefined ? null : splitByNeed(matches, amount, awardRange);
  const shown = split?.gives ?? matches;
  return {
    ...about,
    programs: shown.slice(0, limit).map(toAgentProgram),
    total: shown.length,
    ...(split && amount !== undefined
      ? {
          doesntSay: split.unsaid.map(toAgentProgram),
          guidance: `These programs' own pages state ${sayNeed(amount)} or more, smallest limit first; doesntSay lists the ones to ask, and ${split.another.length} state only less or start higher. It is not a promise of the full amount; loans are paid back and investment takes a share. ${GUIDANCE}`,
        }
      : {}),
  };
}
