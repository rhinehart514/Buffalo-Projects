import { FUNDING_PATH } from "./catalog";
import type { FundingProgram } from "./contracts";
import {
  answerFundingFit,
  checkFundingFitMcpInputSchema,
  checkFundingFitMcpOutputSchema,
} from "./fitAnswer";
import {
  answerFundingSearch,
  searchFundingMcpInputSchema,
  searchFundingMcpOutputSchema,
} from "./search";

import { defineCapability } from "@/kernel/contract";

/** Funding over these programs; a test hands in its own. */
export function fundingCapabilities(programs?: readonly FundingProgram[]) {
  const search = defineCapability({
    name: "search_funding",
    title: "Find funding for builders in Buffalo and WNY",
    about:
      "Search grants, loans, investment, pitch competitions, accelerators and incubators open to people starting companies in Buffalo and Western New York. Each result quotes the organizer's own page and links to where to apply. Soonest deadline first. Pass programId (an id from a result, or a buffaloprojects.com/funding/{id} URL) to load one open program with every fact quoted from its source; program is null once its deadline has passed.",
    by: "Buffalo Projects",
    effect: "reads",
    path: FUNDING_PATH,
    input: searchFundingMcpInputSchema,
    output: searchFundingMcpOutputSchema,
    run: (input, { today }) => answerFundingSearch(input, today, programs),
  });
  const fit = defineCapability({
    name: "check_funding_fit",
    title: "Which Buffalo funding and programs fit this company",
    about:
      "Check a company against every open program's stated eligibility (where it is, how long it has operated, team size, money raised, sector, New York MWBE certification). Every answer is optional and nothing identifies a person. Returns programs whose stated rules it meets first, then ones to check on their own page, each rule and condition with the quote it comes from.",
    by: "Buffalo Projects",
    effect: "reads",
    path: FUNDING_PATH,
    input: checkFundingFitMcpInputSchema,
    output: checkFundingFitMcpOutputSchema,
    run: (input, { today }) => answerFundingFit(input, today, programs),
  });
  return { search, fit };
}

export const { search: searchFunding, fit: checkFundingFit } =
  fundingCapabilities();
