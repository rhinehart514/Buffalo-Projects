import { z } from "zod";

import {
  FUNDING_SECTORS,
  type FundingRule,
  type FundingSector,
} from "./contracts";

/**
 * What a founder says about their company to see which programs are open to
 * them. Every answer is optional; nothing here names a person. On the site it
 * stays in the browser; over MCP it is a request, never stored.
 */
export const FUNDING_PLACES = [
  "buffalo-city",
  "erie",
  "niagara",
  "chautauqua",
  "cattaraugus",
  "allegany",
  "genesee",
  "orleans",
  "wyoming",
  "other-ny",
  "outside-ny",
] as const;
export type FundingPlace = (typeof FUNDING_PLACES)[number];

export const FUNDING_PLACE_LABELS: Record<FundingPlace, string> = {
  "buffalo-city": "City of Buffalo",
  erie: "Erie County, outside Buffalo",
  niagara: "Niagara County",
  chautauqua: "Chautauqua County",
  cattaraugus: "Cattaraugus County",
  allegany: "Allegany County",
  genesee: "Genesee County",
  orleans: "Orleans County",
  wyoming: "Wyoming County",
  "other-ny": "Elsewhere in New York",
  "outside-ny": "Outside New York",
};

export const FUNDING_AGES = [
  "not-started",
  "under-6m",
  "under-4y",
  "4y-plus",
] as const;
export type FundingAge = (typeof FUNDING_AGES)[number];
export const FUNDING_AGE_LABELS: Record<FundingAge, string> = {
  "not-started": "Not operating yet",
  "under-6m": "Under 6 months",
  "under-4y": "6 months to 4 years",
  "4y-plus": "4 years or more",
};

export const FUNDING_TEAMS = ["up-to-5", "6-9", "10-100", "over-100"] as const;
const TEAM_RANGES: Record<
  (typeof FUNDING_TEAMS)[number],
  { low: number; high: number }
> = {
  "up-to-5": { low: 1, high: 5 },
  "6-9": { low: 6, high: 9 },
  "10-100": { low: 10, high: 100 },
  "over-100": { low: 101, high: Number.POSITIVE_INFINITY },
};

export const FUNDING_TEAM_LABELS: Record<
  (typeof FUNDING_TEAMS)[number],
  string
> = {
  "up-to-5": "5 or fewer",
  "6-9": "6 to 9",
  "10-100": "10 to 100",
  "over-100": "More than 100",
};

export const FUNDING_RAISED = ["none", "under-2m", "2m-plus"] as const;
export const FUNDING_RAISED_LABELS: Record<
  (typeof FUNDING_RAISED)[number],
  string
> = {
  none: "Nothing yet",
  "under-2m": "Under $2 million",
  "2m-plus": "$2 million or more",
};

export const FUNDING_SECTOR_LABELS: Record<FundingSector, string> = {
  software: "Software or AI",
  cleantech: "Clean energy",
  manufacturing: "Manufacturing",
  photonics: "Optics, photonics or imaging",
  "food-agriculture": "Food or agriculture",
  "retail-services": "Retail or services",
  other: "Something else",
};

export const fundingAnswersSchema = z
  .object({
    place: z
      .enum(FUNDING_PLACES)
      .optional()
      .describe(
        "Where the company is: the City of Buffalo, a WNY county, elsewhere in New York, or outside it.",
      ),
    age: z
      .enum(FUNDING_AGES)
      .optional()
      .describe("How long the company has operated."),
    team: z
      .enum(FUNDING_TEAMS)
      .optional()
      .describe("How many people work on it."),
    raised: z
      .enum(FUNDING_RAISED)
      .optional()
      .describe("Outside money raised so far."),
    sector: z
      .enum(FUNDING_SECTORS)
      .optional()
      .describe(
        "What the company does; hardware and devices fit manufacturing.",
      ),
    mwbeCertified: z
      .boolean()
      .optional()
      .describe(
        "Whether New York State certifies it as a minority- or women-owned business.",
      ),
  })
  .strict();
export type FundingAnswers = z.infer<typeof fundingAnswersSchema> & {
  /**
   * The ages a start year alone leaves possible, for a company already
   * operating, when they differ. `age`, once known, stands over it.
   */
  ageIn?: readonly FundingAge[];
};

export type FundingCheckState = "pass" | "fail" | "unknown";

export interface FundingCheck {
  readonly state: FundingCheckState;
  /** Said to the founder: "Only for Chautauqua County." */
  readonly line: string;
  readonly quote: string;
}

/**
 * `open`: every stated rule was decided and passed. `check`: every rule we
 * can decide passes, or none is stated, and the page says something only a
 * person can judge. `unknown`: a rule waits on an answer.
 */
export const FUNDING_FIT_STATES = [
  "open",
  "check",
  "unknown",
  "not-for-you",
] as const;
export type FundingFitState = (typeof FUNDING_FIT_STATES)[number];

export interface FundingFit {
  readonly state: FundingFitState;
  readonly checks: readonly FundingCheck[];
  /** What the page also says to read before applying; never decides fit. */
  readonly notes: readonly { readonly line: string; readonly quote: string }[];
}

const WNY: readonly FundingPlace[] = [
  "buffalo-city",
  "erie",
  "niagara",
  "chautauqua",
  "cattaraugus",
  "allegany",
  "genesee",
  "orleans",
  "wyoming",
];

function placeState(
  allowed: readonly string[],
  place: FundingPlace | undefined,
): FundingCheckState {
  if (!place) {
    return "unknown";
  }
  const covers = (value: string) =>
    value === place ||
    (value === "erie" && place === "buffalo-city") ||
    (value === "new-york" && place !== "outside-ny") ||
    (value === "upstate-ny" && WNY.includes(place));
  if (allowed.some(covers)) {
    return "pass";
  }
  // Upstate covers more than WNY; elsewhere in New York may or may not be in it.
  return allowed.includes("upstate-ny") && place === "other-ny"
    ? "unknown"
    : "fail";
}

/** Whether an age rule holds: decided only when every age still possible agrees. */
function ageState(
  answers: FundingAnswers,
  holds: (age: FundingAge) => boolean,
): FundingCheckState {
  const ages = answers.age ? [answers.age] : (answers.ageIn ?? []);
  if (!ages.length) {
    return "unknown";
  }
  return ages.every(holds) ? "pass" : ages.some(holds) ? "unknown" : "fail";
}

/** Whether one stated rule holds for these answers. */
export function checkFundingRule(
  rule: FundingRule,
  answers: FundingAnswers,
): FundingCheckState {
  switch (rule.kind) {
    case "place":
      return placeState(rule.places, answers.place);
    case "max-age":
      return ageState(
        answers,
        (age) =>
          age !== "4y-plus" && !(rule.under === "6m" && age === "under-4y"),
      );
    case "max-team": {
      if (!answers.team) {
        return "unknown";
      }
      const { low, high } = TEAM_RANGES[answers.team];
      return high <= rule.max ? "pass" : low > rule.max ? "fail" : "unknown";
    }
    case "max-raised":
      if (!answers.raised) {
        return "unknown";
      }
      return answers.raised === "2m-plus" ? "fail" : "pass";
    case "sector":
      if (!answers.sector) {
        return "unknown";
      }
      return rule.sectors.includes(answers.sector) ? "pass" : "fail";
    case "mwbe":
      if (answers.mwbeCertified === undefined) {
        return "unknown";
      }
      return answers.mwbeCertified ? "pass" : "fail";
    case "operating":
      return ageState(answers, (age) => age !== "not-started");
    case "note":
      return "unknown";
  }
}

/**
 * Which of a program's stated rules these answers meet. A failed rule rules
 * it out, then an unanswered one waits on its answer. A note is shown, never
 * decided, so a program with one left over, or with no rule to decide, is for
 * the founder to check on its page and never reads as met.
 */
export function fundingFit(
  program: { readonly rules: readonly FundingRule[] },
  answers: FundingAnswers,
): FundingFit {
  const checks = program.rules
    .filter((rule) => rule.kind !== "note")
    .map((rule) => ({
      state: checkFundingRule(rule, answers),
      line: rule.line,
      quote: rule.quote,
    }));
  const notes = program.rules
    .filter((rule) => rule.kind === "note")
    .map((rule) => ({ line: rule.line, quote: rule.quote }));
  return {
    state: checks.some((check) => check.state === "fail")
      ? "not-for-you"
      : checks.some((check) => check.state === "unknown")
        ? "unknown"
        : notes.length || !checks.length
          ? "check"
          : "open",
    checks,
    notes,
  };
}

/** The one set of words for the answer, on every screen and to every agent. */
export const FUNDING_FIT_LABELS: Record<FundingFitState, string> = {
  open: "Stated rules fit",
  check: "Check their page first",
  unknown: "Needs one answer",
  "not-for-you": "Doesn't meet a stated rule",
};

/** Whether any answer is given at all. */
export function hasFundingAnswers(answers: FundingAnswers): boolean {
  return Object.values(answers).some((value) => value !== undefined);
}

/** The answer said to a person; nothing until they have given a fact to go on. */
export function fundingFitLabel(
  fit: FundingFitState,
  answers: FundingAnswers,
): string | null {
  return hasFundingAnswers(answers) ? FUNDING_FIT_LABELS[fit] : null;
}

/** What they should look at first, before what needs an answer, before the rest. */
export const FUNDING_FIT_ORDER: Record<FundingFitState, number> = {
  open: 0,
  check: 1,
  unknown: 2,
  "not-for-you": 3,
};

/**
 * Programs in the order a founder should look at them: rules met first, then
 * a page to check, then those needing fewest answers, then the rest; each group keeps the
 * list's soonest-deadline order. Orders programs for one founder, never people.
 */
export function sortFundingByFit<
  T extends { readonly rules: readonly FundingRule[] },
>(
  programs: readonly T[],
  answers: FundingAnswers,
): { program: T; fit: FundingFit }[] {
  return programs
    .map((program, index) => ({
      program,
      fit: fundingFit(program, answers),
      index,
    }))
    .sort(
      (left, right) =>
        FUNDING_FIT_ORDER[left.fit.state] -
          FUNDING_FIT_ORDER[right.fit.state] ||
        left.fit.checks.filter((check) => check.state === "unknown").length -
          right.fit.checks.filter((check) => check.state === "unknown")
            .length ||
        left.index - right.index,
    )
    .map(({ program, fit }) => ({ program, fit }));
}
