import { z } from "zod";

import { awardRange } from "./amount";
import { FUNDING_PATH } from "./catalog";
import { FUNDING_KINDS } from "./contracts";
import { sayNeed, splitByNeed } from "./need";
import {
  agentProgramSchema,
  answerFundingSearch,
  findFunding,
  searchFundingMcpInputSchema,
  searchFundingMcpOutputSchema,
  toAgentProgram,
} from "./search";

import { defineCapability } from "@/kernel/contract";
import { means } from "@/kernel/shape";

const programSchema = agentProgramSchema.extend({
  gives: z
    .object({
      least: means("money", z.number()),
      most: means("money", z.number()),
      andLarger: z.boolean(),
    })
    .nullable()
    .describe(
      "Dollars its award quote states; least is 0 when it states one amount or a limit, andLarger when it also gives more without saying how much. Null: it states no amount.",
    ),
});

/** search_funding, plus how much someone needs. */
export const searchFundingByNeed = defineCapability({
  name: "search_funding",
  title: "Find funding for builders in Buffalo and WNY",
  about:
    "Search grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York. Pass amount, the dollars the person needs, to get only programs whose own page states they give that much, closest limit first; amount.doesntSay lists the ones to ask. Each result quotes the organizer's own page and links to where to apply. Without amount, soonest deadline first. Pass programId (an id from a result, or a buffaloprojects.com/funding/{id} URL) to load one open program with every fact quoted from its source; program is null once its deadline has passed.",
  by: "Buffalo Projects",
  effect: "reads",
  path: FUNDING_PATH,
  input: searchFundingMcpInputSchema.extend({
    amount: means("money", z.number().min(1).max(1_000_000_000))
      .optional()
      .describe("Dollars the person needs, such as 5000."),
  }),
  output: searchFundingMcpOutputSchema.extend({
    programs: z.array(programSchema),
    program: programSchema.nullable().optional(),
    amount: z
      .object({
        asked: z.number(),
        doesntSay: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            kind: z.enum(FUNDING_KINDS),
            url: z.url(),
          }),
        ),
        statesAnother: z.number().int(),
        note: z.string(),
      })
      .nullable()
      .describe(
        "Set when amount was passed: programs whose page states no amount to compare, and how many state only a larger minimum or a smaller limit.",
      ),
  }),
  async run({ amount, ...input }, { today }) {
    if (input.programId !== undefined || amount === undefined) {
      return { ...(await answerFundingSearch(input, today)), amount: null };
    }
    const { matches, ...about } = await findFunding(input, today);
    const { gives, another, unsaid } = splitByNeed(matches, amount, awardRange);
    return {
      ...about,
      programs: gives.slice(0, input.limit).map(toAgentProgram),
      total: gives.length,
      amount: {
        asked: amount,
        doesntSay: unsaid.map(toAgentProgram),
        statesAnother: another.length,
        note: `These programs' own pages state they give ${sayNeed(amount)} or more. That is not a promise of the full amount, and says nothing about who qualifies; loans are paid back and investment takes a share.`,
      },
    };
  },
});
