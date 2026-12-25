import { z } from "zod";

import { SELLING_MAKES } from "@/selling/contracts";
import { dayNumber } from "@/time/buffaloDate";

/**
 * A project's scout: what its people asked us to watch Buffalo for, what fits
 * that today, and what came back from the ones they asked. Client-safe.
 */
export const SCOUT_KINDS = ["money", "place", "event", "buyer"] as const;
export type ScoutKind = (typeof SCOUT_KINDS)[number];

/** Each kind, in the words on screen. */
export const SCOUT_KIND_LABELS: Record<ScoutKind, string> = {
  money: "Grants and other funding",
  place: "Places to sell",
  event: "Events",
  buyer: "Public agencies that bought it before",
};

const phrases = z
  .array(z.string().trim().min(2).max(40))
  .max(8)
  .transform((list) => [
    ...new Map(list.map((phrase) => [phrase.toLowerCase(), phrase])).values(),
  ])
  .default([]);

/** What to look for. The person's own agent, or the person, turns plain words into this. */
export const scoutLookSchema = z
  .object({
    /** What they're making, in their words. Shown back, never matched. */
    making: z
      .string()
      .trim()
      .min(3, "Say what you’re making.")
      .max(200, "Keep it under 200 characters."),
    kinds: z
      .array(z.enum(SCOUT_KINDS))
      .min(1, "Pick at least one thing to look for."),
    /** For places to sell; null looks at every kind of goods. */
    goods: z.enum(SELLING_MAKES).nullable().default(null),
    /** An event matches a phrase when every word of it is on its listing. */
    eventWords: phrases,
    /** The same, for what a public agency said it bought. */
    buyerWords: phrases,
  })
  .strict()
  .superRefine(({ kinds, eventWords, buyerWords }, context) => {
    if (kinds.includes("event") && !eventWords.length) {
      context.addIssue({
        code: "custom",
        path: ["eventWords"],
        message: "Say what kind of events, such as craft fair.",
      });
    }
    if (kinds.includes("buyer") && !buyerWords.length) {
      context.addIssue({
        code: "custom",
        path: ["buyerWords"],
        message: "Say what they would be buying, such as mural or website.",
      });
    }
  });
export type ScoutLook = z.output<typeof scoutLookSchema>;
export type ScoutLookInput = z.input<typeof scoutLookSchema>;

const openingKey = z
  .string()
  .regex(/^(?:money|place|event|buyer):[A-Za-z0-9_-]{1,80}$/u);

/** One thing that fits, as its own source states it. */
export const scoutOpeningSchema = z.object({
  /** Names the thing itself, so an answer stays with it. */
  key: openingKey,
  kind: z.enum(SCOUT_KINDS),
  title: z.string(),
  organization: z.string(),
  url: z
    .string()
    .nullable()
    .describe("Its page on Buffalo Projects; null when it has none."),
  sourceUrl: z.string().nullable().describe("The page it was read from."),
  facts: z
    .array(z.string())
    .describe("What its source says, and how it fits what was asked for."),
  closesOn: z.iso.date().nullable(),
  checkedAt: z.string().nullable(),
});
export type ScoutOpening = z.infer<typeof scoutOpeningSchema>;

export const SCOUT_SAID = ["yes", "no"] as const;

/**
 * What came back from one they asked. `share` lets it count, with no name,
 * toward how long others wait; only the person says so.
 */
export const scoutAnswerInputSchema = z
  .object({
    key: openingKey,
    askedOn: z.iso.date(),
    said: z.enum(SCOUT_SAID).nullable().default(null),
    answeredOn: z.iso.date().nullable().default(null),
    share: z.boolean().optional(),
  })
  .strict()
  .refine(({ said, answeredOn }) => (said === null) === (answeredOn === null), {
    message: "Say what they answered and the day they did, or neither.",
  })
  .refine(({ askedOn, answeredOn }) => !answeredOn || answeredOn >= askedOn, {
    message: "The answer can’t be before the day you asked.",
  });
export type ScoutAnswerInput = z.input<typeof scoutAnswerInputSchema>;

export const scoutAnswerSchema = z.object({
  key: openingKey,
  kind: z.enum(SCOUT_KINDS),
  title: z.string(),
  organization: z.string(),
  askedOn: z.iso.date(),
  said: z.enum(SCOUT_SAID).nullable(),
  answeredOn: z.iso.date().nullable(),
  share: z.boolean(),
  /** Whether the reader is who wrote it, so may change it. */
  mine: z.boolean(),
});
export type ScoutAnswer = z.infer<typeof scoutAnswerSchema>;

/** What at least this many people let us count, or nothing is said. */
export const OTHERS_NEEDED = 5;

export const scoutOthersSchema = z.object({
  people: z.number().int(),
  yes: z.number().int(),
  /** Half heard back within this many days. */
  middleDays: z.number().int(),
});
export type ScoutOthers = z.infer<typeof scoutOthersSchema>;

export const scoutViewSchema = z.object({
  /** Null until someone says what to look for. */
  look: scoutLookSchema.nullable(),
  openings: z.array(scoutOpeningSchema),
  /** Matches past what is listed. */
  more: z.number().int(),
  answers: z.array(scoutAnswerSchema),
  /** By opening key, only where enough people shared. */
  others: z.record(z.string(), scoutOthersSchema),
  /** The reader's agents that are woken when something new fits. */
  listening: z.number().int(),
  canChange: z.boolean(),
});
export type ScoutView = z.infer<typeof scoutViewSchema>;

/** POST: keep what came back, or take it off. */
export const scoutMoveSchema = z.union([
  scoutAnswerInputSchema,
  z.object({ forget: openingKey }).strict(),
]);
export type ScoutMove = z.input<typeof scoutMoveSchema>;

/** Days between asking and hearing back; null while they wait. */
export const daysToAnswer = ({
  askedOn,
  answeredOn,
}: Pick<ScoutAnswer, "askedOn" | "answeredOn">): number | null =>
  answeredOn ? dayNumber(answeredOn) - dayNumber(askedOn) : null;
