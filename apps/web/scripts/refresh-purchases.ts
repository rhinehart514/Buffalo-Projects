#!/usr/bin/env tsx
/**
 * Reloads what Western New York's public authorities spent small amounts on:
 *
 *   pnpm --filter @buffalo/web records:purchases
 *
 * Reads the two newest fiscal years of the four procurement reports the state
 * Authorities Budget Office publishes. No key. Writes
 * src/publicRecords/purchases.json. Who was paid is read only to drop a row
 * whose words name them; it is never written.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { atomicWrite } from "./atomic-write";

import { purchasesSchema, type Purchase } from "../src/publicRecords/purchases";
import { socrataClient } from "../src/publicRecords/socrata";
import { todayIso } from "../src/time/buffaloDate";

const OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/publicRecords/purchases.json",
);
/** Local authorities, state authorities, local development corporations, IDAs. */
const DATASETS = ["8w5p-k45m", "ehig-g5x3", "d84c-dk28", "p3p6-xqr5"];
const YEARS = 2;
const SMALLEST = 500;
const LARGEST = 50_000;

/** Authorities whose name says they serve one of the eight counties. */
const LOCAL =
  /\b(?:buffalo|erie county|niagara|amherst|lackawanna|tonawanda|cheektowaga|roswell park|chautauqua|cattaraugus|allegany|genesee county|orleans county|wyoming county|lockport|dunkirk|jamestown|olean|clarence|hamburg|lancaster|concord)\b/iu;

const AWARDED: ReadonlyMap<string, Purchase["award"]> = new Map([
  ["Authority Contract - Non-Competitive Bid", "no-bid"],
  ["Authority Contract - Competitive Bid", "bid"],
  ["Non Contract Procurement/Purchase Order", "order"],
]);

const rowSchema = z.object({
  authority_name: z.string(),
  fiscal_year_end_date: z.string(),
  vendor_name: z.string().optional(),
  procurement_description: z.string().optional(),
  type_of_procurement: z.string().optional(),
  award_process: z.string().optional(),
  amount_expended_for_fiscal_year: z.string().optional(),
});
type Row = z.infer<typeof rowSchema> & { readonly dataset: string };

const words = (text: string) => text.toLowerCase().match(/[a-z]{3,}/gu) ?? [];
/** In a company's name and in what was bought alike, so they name nobody. */
const COMMON = new Set(
  "inc llc ltd corp company and the for services service supply group of new york buffalo".split(
    " ",
  ),
);

const years = Array.from(
  { length: 4 },
  (_, back) => Number(todayIso().slice(0, 4)) - back,
);
const client = socrataClient(fetch, { timeoutMs: 120_000 });
const read: Row[] = (
  await Promise.all(
    DATASETS.flatMap((dataset) =>
      years.map(async (year) =>
        (
          await client.select(
            dataset,
            {
              select: Object.keys(rowSchema.shape),
              where: `fiscal_year_end_date between '${year}-01-01T00:00:00' and '${year}-12-31T23:59:59'`,
              order: ":id",
              limit: 200_000,
            },
            rowSchema,
          )
        ).map((row) => ({ ...row, dataset })),
      ),
    ),
  )
)
  .flat()
  .filter(({ authority_name }) => LOCAL.test(authority_name));

const yearOf = (row: Row) => Number(row.fiscal_year_end_date.slice(0, 4));
const kept = [...new Set(read.map(yearOf))]
  .sort((a, b) => b - a)
  .slice(0, YEARS);

/** Every vendor's name as pairs of words: "john smith" in a description is one. */
const namePairs = new Set(
  read.flatMap(({ vendor_name }) => {
    const parts = words(vendor_name ?? "").filter((word) => !COMMON.has(word));
    return parts.slice(1).map((word, index) => `${parts[index]} ${word}`);
  }),
);

const found = new Map<string, Purchase>();
for (const row of read) {
  const award = AWARDED.get(row.award_process ?? "");
  const amountUsd = Math.round(
    Number(
      (row.amount_expended_for_fiscal_year ?? "").replaceAll(/[$,]/gu, ""),
    ),
  );
  const what = (row.procurement_description ?? "")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .slice(0, 200);
  const said = words(what);
  const vendor = new Set(
    words(row.vendor_name ?? "").filter((word) => !COMMON.has(word)),
  );
  if (
    !award ||
    !kept.includes(yearOf(row)) ||
    !(amountUsd >= SMALLEST && amountUsd <= LARGEST) ||
    !said.length ||
    // A trading name follows, and it can be anyone's.
    /\bd\s*\/?\s*b\s*\/?\s*a\b/iu.test(what) ||
    said.some((word) => vendor.has(word)) ||
    said.slice(1).some((word, index) => namePairs.has(`${said[index]} ${word}`))
  ) {
    continue;
  }
  const key = `${row.authority_name}|${what.toLowerCase()}`;
  const purchase: Purchase = {
    buyer: row.authority_name,
    what,
    type: row.type_of_procurement ?? "Other",
    year: yearOf(row),
    award,
    amountUsd,
    dataset: row.dataset,
  };
  const held = found.get(key);
  if (
    !held ||
    purchase.year > held.year ||
    (purchase.year === held.year && amountUsd > held.amountUsd)
  ) {
    found.set(key, purchase);
  }
}
const purchases = [...found.values()].sort(
  (a, b) => a.buyer.localeCompare(b.buyer) || a.what.localeCompare(b.what),
);
const output = purchasesSchema.parse({ readOn: todayIso(), purchases });
atomicWrite(
  OUTPUT,
  `{"readOn":"${output.readOn}","purchases":[\n${output.purchases
    .map((each) => JSON.stringify(each))
    .join(",\n")}\n]}\n`,
);
console.log(
  `${purchases.length} purchases by ${new Set(purchases.map((p) => p.buyer)).size} authorities, ${kept.join(" and ")}`,
);
