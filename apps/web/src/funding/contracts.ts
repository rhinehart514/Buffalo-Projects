import { z } from "zod";

/**
 * Money and programs open to people starting companies in Buffalo and Western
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
export type FundingFact = z.infer<typeof fundingFactSchema>;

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
    /** `deadline`: one stated date. `rolling`: always open. `upcoming`: opens later. */
    status: z.enum(["deadline", "rolling", "upcoming"]),
    deadline: isoDay.nullable(),
    opensAt: isoDay.nullable(),
    facts: z.array(fundingFactSchema).min(1).max(8),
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
    if (program.status !== "deadline" && program.deadline) {
      context.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "Only status deadline carries a deadline.",
      });
    }
    if (program.status !== "upcoming" && program.opensAt) {
      context.addIssue({
        code: "custom",
        path: ["opensAt"],
        message: "Only an upcoming program carries an opening date.",
      });
    }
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
