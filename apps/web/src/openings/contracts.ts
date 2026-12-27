import { z } from "zod";

import type { SellingMake } from "@/selling/contracts";

/**
 * Anything open in Buffalo, whatever kind it is, answers the same questions:
 * what it is, who says so and when, what about it can change, who it could
 * matter to, what someone can do about it, and what came back. Matching,
 * saving, alerts, plans and agents read those answers, never the kind, so a
 * new kind is one line here and one file in `kinds/`. Client-safe.
 */
export const OPENING_KINDS = [
  "step",
  "class",
  "place",
  "money",
  "event",
  "bid",
  "buyer",
] as const;
export type OpeningKind = (typeof OPENING_KINDS)[number];

/** Each kind, in the words on screen. */
export const OPENING_KIND_LABELS: Record<OpeningKind, string> = {
  step: "Before you can sell",
  class: "Classes and free help",
  place: "Places to sell",
  money: "Grants and other funding",
  event: "Events",
  bid: "Public work open now",
  buyer: "Public agencies that bought it before",
};

/** What a person sells, split only where a rule here treats it differently. */
export const PRODUCTS = [
  "crafts",
  "art",
  "home-food",
  "sauce",
  "other-food",
  "farm",
  "service",
] as const;
export type Product = (typeof PRODUCTS)[number];

export const PRODUCT_LABELS: Record<Product, string> = {
  crafts: "Crafts",
  art: "Art",
  "home-food": "Bread, cookies, candy or dry mixes",
  sauce: "Sauce, salsa or pickles",
  "other-food": "Other food",
  farm: "Farm goods",
  service: "A service",
};

/** How a place to sell names the same thing; null when no place lists it. */
export const PRODUCT_GOODS: Record<Product, SellingMake | null> = {
  crafts: "crafts",
  art: "art",
  "home-food": "food",
  sauce: "food",
  "other-food": "food",
  farm: "farm",
  service: null,
};

export const openingKeySchema = z
  .string()
  .regex(
    new RegExp(`^(?:${OPENING_KINDS.join("|")}):[A-Za-z0-9_-]{1,80}$`, "u"),
  );

/** ask: its own page doesn't say, so asking is the next move. */
export const OPENING_STATUSES = ["open", "later", "ask"] as const;

export const openingContactSchema = z.object({
  kind: z.enum(["phone", "email"]),
  value: z.string(),
});

/** One opening, as its own source states it. */
export const openingSchema = z.object({
  /** Names the thing itself, so an answer or a save stays with it. */
  key: openingKeySchema,
  kind: z.enum(OPENING_KINDS),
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
  /** Absent reads as open. */
  status: z.enum(OPENING_STATUSES).optional(),
  opensOn: z.iso.date().nullable().optional(),
  /** Published business lines only, never one person's. */
  contacts: z.array(openingContactSchema).optional(),
});
export type Opening = z.infer<typeof openingSchema>;

/** An opening, with what tells this opening of it from the last one. */
export interface Standing extends Opening {
  /** Changes when it opens again: a new deadline, season or year. */
  readonly mark: string;
}

/** What someone is trying to do, as far as any kind can be matched to it. */
export interface Goal {
  readonly product: Product | null;
  readonly goods: SellingMake | null;
  /** Short phrases a listing would really use, by the kind they're for. */
  readonly words: Partial<Record<OpeningKind, readonly string[]>>;
}
