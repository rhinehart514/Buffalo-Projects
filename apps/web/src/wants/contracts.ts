import { z } from "zod";

/**
 * What a person is after right now, and on what terms. One tap sets it and it
 * orders what the Record shows them first. It is the person's own word: it
 * holds until they change it, and fades like any other statement.
 *
 * Client-safe: the wire shape for `/api/builder/wants`.
 */

export const wantKindSchema = z.enum([
  "job",
  "internship",
  "clients",
  "users",
  "collaborator",
  "money",
  "skill",
]);
export type WantKind = z.infer<typeof wantKindSchema>;

/** The words for each want: the choice a person taps, and what it says of them. */
export const WANT_WORDS: Record<
  WantKind,
  { readonly choice: string; readonly says: string }
> = {
  job: { choice: "A job", says: "Looking for a job." },
  internship: { choice: "An internship", says: "Looking for an internship." },
  clients: { choice: "Clients", says: "Taking on clients." },
  users: { choice: "First users", says: "Looking for first users." },
  collaborator: {
    choice: "A collaborator",
    says: "Looking for a collaborator.",
  },
  money: { choice: "Money to start", says: "Looking for money to start." },
  skill: { choice: "A new skill", says: "Learning a new skill." },
};

const line = (max: number) => z.string().trim().max(max).optional();

export const termsSchema = z.object({
  /** In the person's words: "$90/hour", "$4,000 fixed for a small site". */
  rate: line(80),
  availability: line(120),
  location: line(120),
  /** Work they don't take. */
  notFor: line(200),
});
export type Terms = z.infer<typeof termsSchema>;

export const wantsInputSchema = z.object({
  /** Most wanted first. Each kind appears once. */
  wants: z
    .array(wantKindSchema)
    .max(wantKindSchema.options.length)
    .refine((list) => new Set(list).size === list.length, {
      message: "Each want appears once.",
    }),
  terms: termsSchema,
  /**
   * Whether the owner's public page says it. Off until they turn it on;
   * leaving it out keeps what they chose before.
   */
  shown: z.boolean().optional(),
});
export type WantsInput = z.infer<typeof wantsInputSchema>;

export const wantsSchema = wantsInputSchema.extend({
  /** Whether the owner's public page says it. Off until they turn it on. */
  shown: z.boolean().default(false),
  /** When the person last said this. Null until they have said anything. */
  saidAt: z.string().datetime().nullable(),
});
export type Wants = z.infer<typeof wantsSchema>;

export const NO_WANTS: Wants = {
  wants: [],
  terms: {},
  shown: false,
  saidAt: null,
};
