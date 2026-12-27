import { type OpeningKindReads, standing } from "../defineKind";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { markOf } from "@/lib/markOf";
import {
  AWARD_WORDS,
  findPurchases,
  type Purchase,
  PURCHASES_READ_ON,
  purchaseSourceUrl,
} from "@/publicRecords/purchases";

const opening = (purchase: Purchase) =>
  standing(
    {
      key: `buyer:${markOf(16, purchase.buyer, purchase.what.toLowerCase())}`,
      kind: "buyer",
      title: purchase.what,
      organization: purchase.buyer,
      url: null,
      sourceUrl: purchaseSourceUrl(purchase),
      facts: [
        `Spent $${purchase.amountUsd.toLocaleString("en-US")} in fiscal ${purchase.year}`,
        AWARD_WORDS[purchase.award],
        "A past purchase, not an open request",
      ],
      closesOn: null,
      checkedAt: PURCHASES_READ_ON,
    },
    String(purchase.year),
  );

/** Purchases already made: thousands, so they are only ever looked up by word. */
export const buyer: OpeningKindReads = {
  all: () => [],
  fitting: ({ goal, sources }) =>
    findPurchases(goal.words.buyer ?? [], sources.purchases)
      .filter((purchase) => !isEmployerNameOptedOut(purchase.buyer))
      .map(opening),
};
