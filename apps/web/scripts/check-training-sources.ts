/**
 * Fetches every page the training list quotes and checks each quote is still
 * on it. `--write` stamps today as checkedAt on each fact whose page passes.
 * Exits 1 naming each program whose page no longer says what we quote.
 *
 *   pnpm training:check [--write] [--file <catalog.json>]
 */
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { comparable, pageText } from "../src/funding/sourceCheck";
import { fetchTextWithStatus } from "../src/lib/http/collectionTransport";
import { todayIso } from "../src/time/buffaloDate";
import { trainingCatalogSchema } from "../src/training/contracts";

const args = process.argv.slice(2);
const write = args.includes("--write");
const file = args.includes("--file")
  ? resolve(args[args.indexOf("--file") + 1]!)
  : fileURLToPath(new URL("../src/training/catalog.json", import.meta.url));

const programs = trainingCatalogSchema.parse(
  JSON.parse(await readFile(file, "utf8")),
);
const today = todayIso();
const failures: string[] = [];
const lapsed: string[] = [];
const pages = new Map<string, Promise<string>>();

/** The last read asked of each site, so the next one waits its turn. */
const queues = new Map<string, Promise<unknown>>();

/**
 * Each page is read once, however many programs quote it. Different sites are
 * read at the same time; one site is asked for one page at a time.
 */
function readPage(url: string): Promise<string> {
  const held = pages.get(url);
  if (held) {
    return held;
  }
  const { hostname } = new URL(url);
  const read = (queues.get(hostname) ?? Promise.resolve())
    .then(() =>
      fetchTextWithStatus(url, {
        userAgent:
          "BuffaloProjectsTrainingCheck/1.0 (+https://buffaloprojects.com/jobs/role)",
        // The provider's own page, and nothing it redirects to elsewhere.
        allowedHosts: [hostname],
        allowedHostRelation: "exact",
      }),
    )
    .then(({ text }) => pageText(text));
  pages.set(url, read);
  // A page that can't be read is reported by the program that quotes it.
  queues.set(
    hostname,
    read.catch(() => undefined),
  );
  return read;
}

/** Whether a page still says every quote; names each one it doesn't. */
async function stillSays(
  id: string,
  url: string,
  quotes: readonly string[],
): Promise<boolean> {
  try {
    const text = await readPage(url);
    const missing = quotes.filter((quote) => !text.includes(comparable(quote)));
    failures.push(
      ...missing.map((quote) => `${id}: ${url} no longer says "${quote}"`),
    );
    return missing.length === 0;
  } catch (error) {
    failures.push(
      `${id}: could not read ${url} (${error instanceof Error ? error.message : String(error)})`,
    );
    return false;
  }
}

const stamp = <T extends { checkedAt: string }>(said: T, passed: boolean): T =>
  passed ? { ...said, checkedAt: today } : said;

for (const { windows, facts } of programs) {
  for (const { url } of [...windows, ...facts]) {
    readPage(url);
  }
}

const checked = [];
for (const program of programs) {
  const windows = [];
  for (const window of program.windows) {
    windows.push(
      stamp(window, await stillSays(program.id, window.url, window.quotes)),
    );
  }
  const facts = [];
  for (const fact of program.facts) {
    facts.push(
      stamp(fact, await stillSays(program.id, fact.url, [fact.quote])),
    );
  }
  const last = windows.at(-1)?.closes;
  if (last && last < today) {
    lapsed.push(`${program.id}: its last notice closed ${last}`);
  }
  checked.push({ ...program, windows, facts });
}

if (write) {
  await writeFile(file, `${JSON.stringify(checked, null, 2)}\n`);
}
console.log(`${programs.length} programs, ${pages.size} pages read`);
if (lapsed.length) {
  console.log(
    `\nLook for the next notice:\n${lapsed.map((line) => `- ${line}`).join("\n")}`,
  );
}
if (failures.length) {
  console.error(
    `\n${failures.length} problem(s):\n${failures.map((line) => `- ${line}`).join("\n")}`,
  );
  process.exit(1);
}
