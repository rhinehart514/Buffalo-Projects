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
      "Search grants, loans, investment, competitions, accelerators and incubators open to people starting companies in WNY, soonest deadline first, each quoted from the organizer's page with where to apply. Only what is open: a program whose deadline passed is left out, and null by programId.",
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
      "Check a company against every open program's stated rules. Programs whose rules it meets come first, then ones to check on their own page, each rule quoted. Every answer is optional; nothing identifies a person.",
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
