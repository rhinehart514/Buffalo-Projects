import { z } from "zod";

import { yearsNamed } from "@/selling/contracts";

/**
 * Programs in Buffalo and Western New York that train a person for a trade:
 * classes, paid training and apprenticeships. Everything we say about one is
 * quoted from the provider's own page or, for an apprenticeship, the state's
 * notice that it is taking applications. `scripts/check-training-sources.ts`
 * fetches each page and fails when a quote is no longer there.
 */
export const TRAINING_FACT_FIELDS = [
  "length",
  "cost",
  "starts",
  "who",
  "pays",
  "leads-to",
] as const;
export type TrainingFactField = (typeof TRAINING_FACT_FIELDS)[number];

export const TRAINING_FACT_LABELS: Record<TrainingFactField, string> = {
  length: "How long",
  cost: "Cost",
  starts: "Starts",
  who: "Who can apply",
  pays: "Pay",
  "leads-to": "You finish with",
};

const httpsUrl = z
  .url()
  .max(2000)
  .refine(
    (value) => new URL(value).protocol === "https:",
    "Use an https link.",
  );

const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,80}$/u, "Use a lowercase-with-dashes id.");

export const trainingFactSchema = z
  .object({
    field: z.enum(TRAINING_FACT_FIELDS),
    /** Our plain restatement; never says more than the quote. */
    text: z.string().trim().min(1).max(160),
    /** The last day these words count; words that name a year must have one. */
    until: z.iso.date().nullable().default(null),
    /** Copied word for word from `url`; the source check looks for it. */
    quote: z.string().trim().min(6).max(400),
    url: httpsUrl,
    /** The day a person or the source check last found the quote on the page. */
    checkedAt: z.iso.date(),
  })
  .strict()
  .superRefine((fact, context) => {
    const years = yearsNamed(`${fact.text} ${fact.quote}`);
    if (years.length === 0) {
      return;
    }
    const last = Math.max(...years);
    if (!fact.until || Number(fact.until.slice(0, 4)) > last) {
      context.addIssue({
        code: "custom",
        path: ["until"],
        message: `These words are about ${last}: give the last day they count, in ${last} or before.`,
      });
    }
  });
export type TrainingFact = z.infer<typeof trainingFactSchema>;

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** One stretch of days a program takes applications, as its notice states it. */
export const applicationWindowSchema = z
  .object({
    opens: z.iso.date(),
    closes: z.iso.date(),
    /** "15 plumbers", as the notice counts them; null when it doesn't say. */
    places: z.string().trim().min(3).max(120).nullable(),
    /** How to apply, restated plainly; never more than the quotes say. */
    how: z.string().trim().min(8).max(200),
    /** Copied word for word from `url`. Both dates are in them, written out. */
    quotes: z.array(z.string().trim().min(8).max(400)).min(1).max(8),
    url: httpsUrl,
    checkedAt: z.iso.date(),
  })
  .strict()
  .superRefine((window, context) => {
    const words = window.quotes.join(" ");
    for (const field of ["opens", "closes"] as const) {
      const written = LONG_DATE.format(new Date(`${window[field]}T00:00:00Z`));
      if (!words.includes(written)) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: `Quote the words that say "${written}".`,
        });
      }
    }
    if (window.opens > window.closes) {
      context.addIssue({
        code: "custom",
        path: ["opens"],
        message: "It opens on or before the day it closes.",
      });
    }
  });
export type ApplicationWindow = z.infer<typeof applicationWindowSchema>;

export const trainingProgramSchema = z
  .object({
    id: slug,
    provider: z.string().trim().min(2).max(120),
    name: z.string().trim().min(2).max(120),
    /** The occupations it trains for, as role pages spell them ("registered-nurses"). */
    trades: z.array(slug).min(1).max(4),
    /** Where it is taught, as its page says; empty when the page doesn't. */
    towns: z.array(z.string().trim().min(2).max(60)).max(6),
    /** The provider's page about this program, one we quote. */
    url: httpsUrl,
    /** When it takes applications, oldest first; only an apprenticeship's. */
    windows: z.array(applicationWindowSchema).max(4).default([]),
    facts: z.array(trainingFactSchema).min(1).max(6),
  })
  .strict()
  .superRefine((program, context) => {
    const issue = (path: string, message: string) => {
      context.addIssue({ code: "custom", path: [path], message });
    };
    if (
      ![...program.facts, ...program.windows].some(
        (said) => said.url === program.url,
      )
    ) {
      issue("url", "Send people to a page we quote.");
    }
    const once = (path: string, values: readonly string[]) => {
      if (new Set(values).size !== values.length) {
        issue(path, "List each one once.");
      }
    };
    once("trades", program.trades);
    once("towns", program.towns);
    once(
      "facts",
      program.facts.map((fact) => fact.field),
    );
  });
export type TrainingProgram = z.infer<typeof trainingProgramSchema>;

export const trainingCatalogSchema = z
  .array(trainingProgramSchema)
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
