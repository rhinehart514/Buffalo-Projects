/**
 * Fetches every page the places-to-sell list quotes and checks each quote,
 * phone and email is still on it. `--write` stamps today as checkedAt on
 * everything read from a page that passes. Names what lapsed, so someone can
 * look for the place's next season. Exits 1 naming each place whose page no
 * longer says what we quote.
 *
 *   pnpm selling:check [--write] [--only <id>]
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { fetchTextWithStatus } from "../src/lib/http/collectionTransport";
import { placeAsOf } from "../src/selling/catalog";
import {
  sellingCatalogSchema,
  type SellingPlace,
} from "../src/selling/contracts";
import {
  missingFromPage,
  sellingPages,
  stampChecked,
} from "../src/selling/sourceCheck";
import { todayIso } from "../src/time/buffaloDate";

const CATALOG = fileURLToPath(
  new URL("../src/selling/catalog.json", import.meta.url),
);
const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;

const places = sellingCatalogSchema.parse(
  JSON.parse(await readFile(CATALOG, "utf8")),
);
const today = todayIso();
const failures: string[] = [];
const lapsed: string[] = [];
const checked: SellingPlace[] = [];

for (const place of places) {
  if (only && place.id !== only) {
    checked.push(place);
    continue;
  }
  const passed = new Set<string>();
  let sound = true;
  for (const page of sellingPages(place)) {
    try {
      const { text } = await fetchTextWithStatus(page.url, {
        userAgent:
          "BuffaloProjectsSellingCheck/1.0 (+https://buffaloprojects.com/places-to-sell)",
        // The place's own page, and nothing it redirects to elsewhere.
        allowedHosts: [new URL(page.url).hostname],
        allowedHostRelation: "exact",
      });
      const missing = missingFromPage(page, text);
      if (missing.length === 0) {
        passed.add(page.url);
        continue;
      }
      sound = false;
      failures.push(
        `${place.id}: ${page.url} no longer says:\n${missing.map((words) => `    "${words}"`).join("\n")}`,
      );
    } catch (error) {
      sound = false;
      failures.push(
        `${place.id}: could not read ${page.url} (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }
  if (sound) console.log(`ok  ${place.id}`);
  const past = placeAsOf(place, today).earlier.length;
  if (past > 0) {
    lapsed.push(
      `${place.id}: ${past} thing(s) it said are about a past season`,
    );
  }
  checked.push(stampChecked(place, passed, today));
}

if (write) {
  await writeFile(CATALOG, `${JSON.stringify(checked, null, 2)}\n`);
  console.log(`stamped what passed as checked ${today}`);
}
if (lapsed.length) {
  console.log(
    `\nLook for the next season:\n${lapsed.map((line) => `- ${line}`).join("\n")}`,
  );
}
if (failures.length) {
  console.error(
    `\n${failures.length} problem(s):\n${failures.map((line) => `- ${line}`).join("\n")}`,
  );
  process.exit(1);
}
