import { z } from "zod";

import purchasesJson from "./purchases.json";

import { matchesWords } from "@/lib/wordMatch";

/**
 * What public authorities in Western New York spent $500 to $50,000 on, from
 * the yearly reports they file with the state: who bought, their own words for
 * what it was, how it was awarded and what was spent. It shows who has bought
 * a thing before, never that they want it again. Who was paid is left out,
 * and so is a row whose words name them. `pnpm records:purchases` reloads it,
 * by hand, when the state publishes a year.
 */
export const AWARDS = ["no-bid", "bid", "order"] as const;

/** How the authority said it was awarded, in the words shown. */
export const AWARD_WORDS: Record<(typeof AWARDS)[number], string> = {
  "no-bid": "Contract without competitive bids",
  bid: "Contract after competitive bids",
  order: "Purchase order, no contract",
};

export const purchaseSchema = z.object({
  buyer: z.string().min(1),
  what: z.string().min(1).max(200),
  /** The kind of purchase, as the report names it. */
  type: z.string(),
  year: z.number().int(),
  award: z.enum(AWARDS),
  /** The most spent on it in one row that year. */
  amountUsd: z.number().int(),
  /** The state dataset the row is in. */
  dataset: z.string().regex(/^[a-z0-9]{4}-[a-z0-9]{4}$/u),
});
export type Purchase = z.infer<typeof purchaseSchema>;

export const purchasesSchema = z.object({
  /** The day the reports were read. */
  readOn: z.iso.date(),
  purchases: z.array(purchaseSchema),
});

const { readOn, purchases } = purchasesSchema.parse(purchasesJson);

export const PURCHASES_READ_ON = readOn;

export const purchaseSourceUrl = ({ dataset }: Pick<Purchase, "dataset">) =>
  `https://data.ny.gov/d/${dataset}`;

/** Purchases that match any of the phrases, newest first, then largest. */
export function findPurchases(
  phrases: readonly string[],
  from: readonly Purchase[] = purchases,
): Purchase[] {
  return from
    .filter(({ what }) =>
      phrases.some((phrase) => matchesWords([what], phrase)),
    )
    .sort((a, b) => b.year - a.year || b.amountUsd - a.amountUsd);
}
