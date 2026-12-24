import { z } from "zod";

/**
 * Funding open to people starting companies in Buffalo and Western
 * New York: grants, loans, investment, competitions, accelerators, incubators.
 * Every fact is a quote from the program's own page; `scripts/check-funding-sources.ts`
 * fetches each page and fails when a quote is no longer there.
 */
export const FUNDING_KINDS = [
  "grant",
  "loan",
  "investment",
  "competition",
  "accelerator",
  "incubator",
  "program",
] as const;
export type FundingKind = (typeof FUNDING_KINDS)[number];

/** How each kind reads in a sentence and a column. */
export const FUNDING_KIND_LABELS: Record<FundingKind, string> = {
  grant: "Grant",
  loan: "Loan",
  investment: "Investment",
  competition: "Competition",
  accelerator: "Accelerator",
  incubator: "Incubator",
  program: "Program",
};

export const FUNDING_FACT_FIELDS = [
  "award",
  "deadline",
  "eligibility",
  "equity",
  "location",
  "length",
  "cost",
  "format",
] as const;
export type FundingFactField = (typeof FUNDING_FACT_FIELDS)[number];

export const FUNDING_FACT_LABELS: Record<FundingFactField, string> = {
  award: "Award",
  deadline: "Deadline",
  eligibility: "Who can apply",
  equity: "Equity",
  location: "Where",
  length: "How long",
  cost: "Cost",
  format: "Format",
};

const httpsUrl = z
  .url()
  .max(2000)
  .refine(
    (value) => new URL(value).protocol === "https:",
    "Use an https link.",
  );

const isoDay = z.iso.date();

export const fundingFactSchema = z
  .object({
    field: z.enum(FUNDING_FACT_FIELDS),
    /** Our plain restatement; never says more than the quote. */
    text: z.string().trim().min(1).max(200),
    /** Copied verbatim from `sourceUrl`; the source check looks for it. */
    quote: z.string().trim().min(8).max(400),
  })
  .strict();

export const FUNDING_SECTORS = [
  "software",
  "cleantech",
  "manufacturing",
  "photonics",
  "food-agriculture",
  "retail-services",
  "other",
] as const;
export type FundingSector = (typeof FUNDING_SECTORS)[number];

/** Where a rule says a company must be: a WNY place, "upstate-ny" or "new-york". */
export const FUNDING_RULE_PLACES = [
  "buffalo-city",
  "erie",
  "niagara",
  "chautauqua",
  "cattaraugus",
  "allegany",
  "genesee",
  "orleans",
  "wyoming",
  "upstate-ny",
  "new-york",
] as const;

const ruleBase = {
  /** Said to the founder: "Only for Chautauqua County." */
  line: z.string().trim().min(1).max(160),
  /** One of the program's fact quotes: the rule says no more than it. */
  quote: z.string().trim().min(8).max(400),
};

/**
 * One eligibility rule the program's page states, in a shape a fit check can
 * decide. Anything the page says that can't be decided is a `note`.
 */
export const fundingRuleSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("place"),
      places: z.array(z.enum(FUNDING_RULE_PLACES)).min(1),
      ...ruleBase,
    })
    .strict(),
  z
    .object({
      kind: z.literal("max-age"),
      under: z.enum(["6m", "4y"]),
      ...ruleBase,
    })
    .strict(),
  z
    .object({
      kind: z.literal("max-team"),
      max: z.number().int().min(1),
      ...ruleBase,
    })
    .strict(),
  z
    .object({
      kind: z.literal("max-raised"),
      usd: z.literal(2_000_000),
      ...ruleBase,
    })
    .strict(),
  z
    .object({
      kind: z.literal("sector"),
      sectors: z.array(z.enum(FUNDING_SECTORS)).min(1),
      ...ruleBase,
    })
    .strict(),
  z.object({ kind: z.literal("mwbe"), ...ruleBase }).strict(),
  /** Already in business: only where the page itself asks for it. */
  z.object({ kind: z.literal("operating"), ...ruleBase }).strict(),
  z.object({ kind: z.literal("note"), ...ruleBase }).strict(),
]);
export type FundingRule = z.infer<typeof fundingRuleSchema>;

export const fundingProgramSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{1,80}$/u, "Use a lowercase-with-dashes id."),
    name: z.string().trim().min(1).max(160),
    organizer: z
      .object({ name: z.string().trim().min(1).max(160), url: httpsUrl })
      .strict(),
    kind: z.enum(FUNDING_KINDS),
    summary: z.string().trim().min(1).max(240),
    sourceUrl: httpsUrl,
    applyUrl: httpsUrl.nullable(),
    /**
     * `deadline`: one stated date. `rolling`: always open. `upcoming`: opens
     * later; with its closing date stated too, it opens and closes by date.
     */
    status: z.enum(["deadline", "rolling", "upcoming"]),
    deadline: isoDay.nullable(),
    opensAt: isoDay.nullable(),
    facts: z.array(fundingFactSchema).min(1).max(8),
    rules: z.array(fundingRuleSchema).max(8).default([]),
    /** The day a person or the source check last found every quote on the page. */
    checkedAt: isoDay,
  })
  .strict()
  .superRefine((program, context) => {
    if (program.status === "deadline" && !program.deadline) {
      context.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "A program with a deadline states the date.",
      });
    }
    if (program.status === "rolling" && program.deadline) {
      context.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "A rolling program has no deadline.",
      });
    }
    if (
      program.status === "upcoming" &&
      program.deadline &&
      (!program.opensAt || program.opensAt > program.deadline)
    ) {
      context.addIssue({
        code: "custom",
        path: ["opensAt"],
        message:
          "An upcoming program with a closing date states the day it opens, on or before that date.",
      });
    }
    if (program.status !== "upcoming" && program.opensAt) {
      context.addIssue({
        code: "custom",
        path: ["opensAt"],
        message: "Only an upcoming program carries an opening date.",
      });
    }
    program.rules.forEach((rule, index) => {
      if (!program.facts.some((fact) => fact.quote === rule.quote)) {
        context.addIssue({
          code: "custom",
          path: ["rules", index, "quote"],
          message: "A rule quotes one of the program's facts, word for word.",
        });
      }
    });
    if (!program.facts.some((fact) => fact.field === "eligibility")) {
      context.addIssue({
        code: "custom",
        path: ["facts"],
        message: "Every program says who can apply, quoted.",
      });
    }
  });
export type FundingProgram = z.infer<typeof fundingProgramSchema>;

export const fundingCatalogSchema = z
  .array(fundingProgramSchema)
  .superRefine((programs, context) => {
    const seen = new Set<string>();
    programs.forEach((program, index) => {
      if (seen.has(program.id)) {
        context.addIssue({
          code: "custom",
          path: [index, "id"],
          message: `Duplicate id ${program.id}.`,
        });
      }
      seen.add(program.id);
    });
  });
