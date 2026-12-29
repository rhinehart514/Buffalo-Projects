import { z } from "zod";

import { openingContactSchema, PRODUCTS } from "../contracts";
import { pageSourceSchema } from "../steps/contracts";

import { yearsNamed } from "@/selling/contracts";
import { formatBuffaloDate } from "@/time/buffaloDate";

/**
 * Free or cheap classes, and people who will talk a plan through, for someone
 * starting to sell. Everything we say about one is quoted from its own page;
 * `scripts/check-step-sources.ts` fails when a quote is no longer there.
 */
const saidSchema = z
  .object({
    /** Our plain restatement; never says more than the quote. */
    text: z.string().trim().min(1).max(200),
    source: pageSourceSchema,
  })
  .strict();

/** The ways a page writes a day: "January 4", "Jan 4". */
const dayNamed = (day: string, words: string) =>
  (["long", "short"] as const).some((month) =>
    new RegExp(
      `\\b${formatBuffaloDate(day, { month, year: undefined })}(?!\\d)`,
      "u",
    ).test(words),
  );

export const classSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/u),
    title: z.string().trim().min(3).max(80),
    organization: z.string().trim().min(2).max(120),
    /** `counselling` is one-to-one help, so it is for anyone. */
    kind: z.enum(["class", "counselling"]),
    /** Null is for anyone, whatever they sell. */
    products: z.array(z.enum(PRODUCTS)).min(1).nullable(),
    /** `later`: its page says one is coming, with no date yet. */
    status: z.enum(["open", "later"]),
    /** Every day someone can start; a course in several parts has only its first. */
    starts: z.array(z.iso.date()),
    /** With no dates, the last day its words about a season or year still count. */
    until: z.iso.date().nullable(),
    what: saidSchema,
    /** Who it is for, when that isn't everyone: shown, never judged. */
    who: saidSchema.nullable(),
    when: saidSchema.nullable(),
    /** Null when its page doesn't say. */
    cost: saidSchema.nullable(),
    applyUrl: z.url().startsWith("https:"),
    contacts: z.array(openingContactSchema).max(2),
  })
  .strict()
  .superRefine((item, context) => {
    const issue = (path: string, message: string) => {
      context.addIssue({ code: "custom", path: [path], message });
    };
    if (item.kind === "counselling" && item.products) {
      issue("products", "Counselling is for anyone, so leave this null.");
    }
    if (
      item.starts.some((day, index) => day <= (item.starts[index - 1] ?? ""))
    ) {
      issue("starts", "List each day once, soonest first.");
    }
    const quotes = [item.what, item.who, item.when, item.cost].flatMap(
      (said) => said?.source.quote ?? [],
    );
    const years = quotes.flatMap(yearsNamed);
    if (
      item.starts.some(
        (day) =>
          !dayNamed(day, item.when?.source.quote ?? "") ||
          !years.includes(Number(day.slice(0, 4))),
      )
    ) {
      issue("starts", "Quote the page naming each day, and the year.");
    }
    if (!item.starts.length && years.length && !item.until) {
      issue("until", "These words name a year: say when they stop counting.");
    }
    if (item.status === "later" && (item.starts.length || !item.until)) {
      issue("status", "Later is for one with no date yet; say until when.");
    }
  });
export type ClassListing = z.infer<typeof classSchema>;

export const classCatalogSchema = z
  .array(classSchema)
  .refine(
    (items) => new Set(items.map(({ id }) => id)).size === items.length,
    "Each class has its own id.",
  );
