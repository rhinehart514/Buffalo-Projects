import { z } from "zod";

/**
 * What somebody can be after. "steps" is a permit, a licence or another thing
 * an office asks for; "elsewhere" is a plain request we hold nothing about.
 */
export const WANTS = [
  "job",
  "event",
  "funding",
  "sell",
  "organization",
  "records",
  "steps",
  "make",
  "meet",
  "hire",
  "elsewhere",
  "unclear",
] as const;
export const wantSchema = z.enum(WANTS);
export type Want = z.infer<typeof wantSchema>;

export const SHIFTS = ["day", "evening", "night", "weekend"] as const;
export const shiftSchema = z.enum(SHIFTS);
export type Shift = z.infer<typeof shiftSchema>;

export const MAKES = ["food", "farm", "crafts", "art"] as const;
export const PLACES = ["market", "shop", "kitchen", "studio"] as const;
export const MONEY = [
  "grant",
  "loan",
  "investment",
  "accelerator",
  "incubator",
  "competition",
] as const;

/** Every filter a request can set. One nobody said is left out, never guessed. */
export const filtersSchema = z.strictObject({
  work: z
    .string()
    .optional()
    .describe("The kind of work, by our name for it, such as warehouse"),
  employer: z.string().optional().describe("The employer they named"),
  remote: z.literal(true).optional(),
  town: z.string().optional().describe("A town near Buffalo they named"),
  away: z
    .string()
    .optional()
    .describe("A place outside Western New York they named"),
  least: z.number().optional().describe("The least pay, per `per`"),
  most: z.number().optional().describe("The most pay, per `per`"),
  per: z.enum(["hour", "year"]).optional(),
  shift: shiftSchema.optional(),
  without: z
    .array(shiftSchema)
    .optional()
    .describe("Shifts they said they won't work"),
  hours: z.enum(["full_time", "part_time"]).optional(),
  noDegree: z.literal(true).optional(),
  newToIt: z.literal(true).optional().describe("No experience yet"),
  from: z.string().optional().describe("The first day, YYYY-MM-DD"),
  to: z.string().optional().describe("The last day, YYYY-MM-DD"),
  when: z.string().optional().describe("Those days, in their words"),
  topic: z.string().optional().describe("An event topic, as /events has it"),
  free: z.literal(true).optional(),
  amount: z.number().optional().describe("Dollars they need"),
  money: z.enum(MONEY).optional(),
  about: z
    .string()
    .optional()
    .describe("What the money, permit, record or organization is for"),
  makes: z.enum(MAKES).optional(),
  place: z.enum(PLACES).optional(),
  taking: z.literal(true).optional().describe("Taking new makers now"),
});
export type Filters = z.infer<typeof filtersSchema>;

export const readingSchema = z.object({
  request: z.string(),
  want: wantSchema.describe("What they are after first"),
  also: z.array(wantSchema).describe("What else the same words ask for"),
  filters: filtersSchema,
  unused: z
    .array(z.string())
    .describe("Words that said something and were not used"),
});
export type Reading = z.infer<typeof readingSchema>;
