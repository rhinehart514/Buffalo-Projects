import { z } from "zod";

import { openingContactSchema, PRODUCTS } from "../contracts";

/**
 * Something a rule here asks for before a person can sell: a registration, a
 * licence, a recipe review. Everything we say about one is quoted from the
 * office's own page. We say what the rule is and how long the office says it
 * takes, never that someone meets it. `scripts/check-step-sources.ts` fails
 * when a quote is no longer on its page.
 */
export const pageSourceSchema = z
  .object({
    /** Copied word for word from `url`. */
    quote: z.string().trim().min(8).max(400),
    url: z.url().max(2000).startsWith("https:"),
    checkedAt: z.iso.date(),
  })
  .strict();

const said = {
  /** Our plain restatement; never says more than the quote. */
  text: z.string().trim().min(1).max(200),
  source: pageSourceSchema,
};

/** Two ways to make food here; `any` is needed whichever way it is made. */
export const MAKING_WAYS = ["any", "home", "kitchen"] as const;
export type MakingWay = (typeof MAKING_WAYS)[number];

export const stepRuleSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/u),
    /** What the person does, as a move: "Register for sales tax". */
    title: z.string().trim().min(3).max(80),
    organization: z.string().trim().min(2).max(120),
    products: z.array(z.enum(PRODUCTS)).min(1),
    way: z.enum(MAKING_WAYS),
    /** `bars`: the source says these products can't be made this way. */
    effect: z.enum(["do", "bars"]),
    /** Only where its source limits it to one place; null is all of WNY. */
    place: z.enum(["buffalo", "erie", "niagara"]).nullable(),
    /** Steps that have to be finished first, by id, where a source says so. */
    after: z.array(z.string()).max(4).default([]),
    /** Who has to do it, when that isn't everyone: shown, never judged. */
    who: z.object(said).strict().nullable(),
    cost: z.object(said).strict().nullable(),
    /**
     * How long its office says to allow. `before` is a rule that it is sent at
     * least that many days ahead; the plan counts both the same way.
     */
    wait: z
      .object({
        days: z.int().min(1).max(400),
        means: z.enum(["up-to", "about", "before"]),
        ...said,
      })
      .strict()
      .nullable(),
    /** What it is and why it is asked for. */
    what: z.object(said).strict(),
    applyUrl: z.url().startsWith("https:").nullable(),
    contacts: z.array(openingContactSchema).max(2),
  })
  .strict();
export type StepRule = z.infer<typeof stepRuleSchema>;

export const stepRulesSchema = z
  .array(stepRuleSchema)
  .superRefine((rules, context) => {
    const ids = new Set(rules.map(({ id }) => id));
    if (ids.size !== rules.length) {
      context.addIssue({
        code: "custom",
        message: "Each step has its own id.",
      });
    }
    for (const [index, { after }] of rules.entries()) {
      if (after.some((id) => !ids.has(id))) {
        context.addIssue({
          code: "custom",
          path: [index, "after"],
          message: "A step comes after one that is listed.",
        });
      }
    }
  });
