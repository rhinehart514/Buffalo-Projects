/**
 * Fetches every page the first-sale steps and the classes quote and checks
 * each quote, phone and email is still on it. `--write` stamps today as
 * checkedAt on everything read from a page that passes. Names what a person
 * has to open instead: the PDFs, which nothing installed here can read. Exits
 * 1 naming each quote its page no longer says.
 *
 *   pnpm exec tsx scripts/check-step-sources.ts [--write] [--only <id>]
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { fetchTextWithStatus } from "../src/lib/http/collectionTransport";
import { classesOn, CLASSES } from "../src/openings/classes/catalog";
import type { ClassListing } from "../src/openings/classes/contracts";
import { STEP_ORDER, STEP_RULES } from "../src/openings/steps/catalog";
import type { StepRule } from "../src/openings/steps/contracts";
import {
  isPdf,
  missingContacts,
  missingQuotes,
  type PageSource,
  quotedIn,
  stampSources,
} from "../src/openings/steps/sourceCheck";
import { todayIso } from "../src/time/buffaloDate";

const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const today = todayIso();

type Item = StepRule | ClassListing | (typeof STEP_ORDER)[number];
const nameOf = (item: Item) =>
  "id" in item ? item.id : `${item.step} after ${item.after}`;

const lists: ReadonlyArray<{ file: string; items: readonly Item[] }> = [
  { file: "steps/catalog.json", items: STEP_RULES },
  { file: "steps/order.json", items: STEP_ORDER },
  { file: "classes/catalog.json", items: CLASSES },
];

/** One read a page, however many quote it: its text, or why it couldn't be read. */
const pages = new Map<string, Promise<{ text: string } | { error: string }>>();
async function fetchPage(url: string) {
  try {
    const { text } = await fetchTextWithStatus(url, {
      userAgent: "BuffaloProjectsStepCheck/1.0 (+https://buffaloprojects.com)",
      // The office's own page, and nothing it redirects to elsewhere.
      allowedHosts: [new URL(url).hostname],
      allowedHostRelation: "exact",
    });
    return { text };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
const read = (url: string) => {
  const page = pages.get(url) ?? fetchPage(url);
  pages.set(url, page);
  return page;
};

const failures: string[] = [];
const byHand = new Map<string, PageSource[]>();

async function check(item: Item): Promise<Set<string>> {
  const name = nameOf(item);
  const passed = new Set<string>();
  const sources = quotedIn(item);
  const texts: string[] = [];
  const before = failures.length;
  let pdfs = 0;
  for (const url of new Set(sources.map((source) => source.url))) {
    const page = await read(url);
    const quoted = sources.filter((source) => source.url === url);
    if ("error" in page) {
      failures.push(`${name}: could not read ${url} (${page.error})`);
    } else if (isPdf(page.text)) {
      pdfs += 1;
      byHand.set(url, [...(byHand.get(url) ?? []), ...quoted]);
    } else {
      texts.push(page.text);
      const missing = missingQuotes(quoted, page.text);
      if (missing.length) {
        failures.push(
          `${name}: ${url} no longer says:\n${missing.map((words) => `    "${words}"`).join("\n")}`,
        );
      } else {
        passed.add(url);
      }
    }
  }
  // A contact on none of its web pages may be on its PDF, or where it applies.
  if (failures.length === before && "contacts" in item && item.applyUrl) {
    const apply = await read(item.applyUrl);
    if ("text" in apply && !isPdf(apply.text)) texts.push(apply.text);
    const gone = missingContacts(item.contacts, texts);
    if (gone.length && pdfs) {
      console.log(`look ${name}: is ${gone.join(", ")} still on its PDF?`);
    } else if (gone.length) {
      failures.push(`${name}: no page gives ${gone.join(", ")}`);
    }
  }
  if (failures.length === before) console.log(`ok  ${name}`);
  return passed;
}

for (const { file, items } of lists) {
  const checked: Item[] = [];
  for (const item of items) {
    checked.push(
      only && nameOf(item) !== only
        ? item
        : stampSources(item, await check(item), today),
    );
  }
  if (write) {
    await writeFile(
      fileURLToPath(new URL(`../src/openings/${file}`, import.meta.url)),
      `${JSON.stringify(checked, null, 2)}\n`,
    );
  }
}
if (write) console.log(`stamped what passed as checked ${today}`);

const standing = new Set(classesOn(today).map(({ id }) => id));
const over = CLASSES.filter(({ id }) => !standing.has(id));
if (over.length) {
  console.log(
    `\nLook for new dates:\n${over.map(({ id, applyUrl }) => `- ${id}: ${applyUrl}`).join("\n")}`,
  );
}
if (byHand.size) {
  console.log(
    `\nPDFs to open and read yourself, then set checkedAt:\n${[...byHand]
      .map(
        ([url, sources]) =>
          `- ${url}\n${sources.map(({ quote, checkedAt }) => `    ${checkedAt} "${quote}"`).join("\n")}`,
      )
      .join("\n")}`,
  );
}
if (failures.length) {
  console.error(
    `\n${failures.length} problem(s):\n${failures.map((line) => `- ${line}`).join("\n")}`,
  );
  process.exit(1);
}
