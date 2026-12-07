/**
 * Fetches every funding program's own page and checks each quoted fact is
 * still there. `--write` stamps today as checkedAt on programs that pass.
 * Exits 1 naming each program whose page no longer says what we quote, or
 * whose deadline passed (it needs its next round or removing).
 *
 *   pnpm funding:check [--write] [--only <id>]
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { fundingCatalogSchema } from "../src/funding/contracts";
import { checkFundingQuotes } from "../src/funding/sourceCheck";
import { fetchTextWithStatus } from "../src/lib/http/collectionTransport";
import { todayIso } from "../src/time/buffaloDate";

const CATALOG = fileURLToPath(
  new URL("../src/funding/catalog.json", import.meta.url),
);
const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;

const programs = fundingCatalogSchema.parse(
  JSON.parse(await readFile(CATALOG, "utf8")),
);
const today = todayIso();
const failures: string[] = [];
const passed = new Set<string>();

for (const program of programs) {
  if (only && program.id !== only) continue;
  try {
    const page = await fetchTextWithStatus(program.sourceUrl, {
      userAgent:
        "BuffaloProjectsFundingCheck/1.0 (+https://buffaloprojects.com/funding)",
      // Each program's own page, and nothing it redirects to elsewhere.
      allowedHosts: [new URL(program.sourceUrl).hostname],
      allowedHostRelation: "exact",
    });
    const result = checkFundingQuotes(program, page.text, today);
    if (result.closed) {
      failures.push(
        `${program.id}: deadline ${program.deadline} passed; add its next round or remove it`,
      );
    }
    if (result.missing.length) {
      failures.push(
        `${program.id}: ${program.sourceUrl} no longer says:\n${result.missing.map((quote) => `    "${quote}"`).join("\n")}`,
      );
    } else {
      passed.add(program.id);
      console.log(`ok  ${program.id}`);
    }
  } catch (error) {
    failures.push(
      `${program.id}: could not read ${program.sourceUrl} (${error instanceof Error ? error.message : String(error)})`,
    );
  }
}

if (write && passed.size) {
  const stamped = programs.map((program) =>
    passed.has(program.id) ? { ...program, checkedAt: today } : program,
  );
  await writeFile(CATALOG, `${JSON.stringify(stamped, null, 2)}\n`);
  console.log(`stamped ${passed.size} program(s) checked ${today}`);
}

if (failures.length) {
  console.error(
    `\n${failures.length} problem(s):\n${failures.map((line) => `- ${line}`).join("\n")}`,
  );
  process.exit(1);
}
