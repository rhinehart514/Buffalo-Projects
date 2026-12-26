#!/usr/bin/env tsx
/**
 * Finds where each filed WNY employer we do not read posts its openings:
 *
 *   pnpm jobs:find                     every unread employer not checked yet
 *   pnpm jobs:find --limit=50          the next 50, largest plan first
 *   pnpm jobs:find --only="MOOG"       one employer (filed name, any case)
 *   pnpm jobs:find --force             check again what was checked
 *   pnpm jobs:find --hints=hints.json  [{name, website?, careersUrl?}] to prove
 *
 * Results go to artifacts/source-candidates.json as they arrive, so a stopped
 * run resumes. Nothing is registered. See src/jobs/finder/.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { z } from "zod";

import { isEmployerNameOptedOut } from "../src/jobs/employerOptOuts";
import {
  employerIdentityKey,
  filedOrganizationName,
} from "../src/publicData/employerNames";
import { liveFinderDeps } from "../src/jobs/finder/liveFinder";
import {
  needsCheck,
  runFinder,
  settleDuplicates,
} from "../src/jobs/finder/run";
import {
  FinderResultsSchema,
  HintsSchema,
  type EmployerCheck,
  type EmployerTarget,
} from "../src/jobs/finder/types";
import { readEmployerNames } from "../src/jobs/sourceRegistry";
import { EmployerFilingsSchema } from "../src/organizations/employerFilings";
import { employerCoverage } from "../src/reports/employerCoverage";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(appRoot, "artifacts", "source-candidates.json");
const CONCURRENCY = 32;

const argument = (name: string) =>
  process.argv
    .find((value) => value.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
const readJson = <S extends z.ZodType>(path: string, schema: S): z.output<S> =>
  schema.parse(JSON.parse(readFileSync(path, "utf8")));

const filings = readJson(
  join(appRoot, "src", "data", "employer-filings.json"),
  EmployerFilingsSchema,
);
const hintsPath = argument("hints");
const hints = new Map(
  (hintsPath ? readJson(hintsPath, HintsSchema) : []).map((hint) => [
    hint.name.toUpperCase(),
    hint,
  ]),
);
const results = new Map<string, EmployerCheck>(
  (existsSync(OUTPUT)
    ? readJson(OUTPUT, FinderResultsSchema).employers
    : []
  ).map((check) => [check.name, check]),
);

const only = argument("only")?.toLowerCase();
const unread = employerCoverage(filings, readEmployerNames()).unread.filter(
  (filing) => !isEmployerNameOptedOut(filedOrganizationName(filing.name)),
);
const targets: EmployerTarget[] = unread
  .filter((filing) => !only || filing.name.toLowerCase().includes(only))
  .map((filing) => {
    const hint = hints.get(filing.name.toUpperCase());
    return {
      name: filing.name,
      city: filing.city,
      businessCode: filing.businessCode,
      zip: filing.zip,
      tradeName: hint?.tradeName ?? undefined,
      evidence: hint?.evidence ?? undefined,
      activeParticipants: filing.activeParticipants,
      website: hint?.website ?? undefined,
      careersUrl: hint?.careersUrl ?? undefined,
    };
  })
  .filter((target) =>
    needsCheck(
      target,
      results.get(target.name),
      process.argv.includes("--force"),
    ),
  )
  .slice(0, Number(argument("limit") ?? Infinity));

const rank = new Map(unread.map((filing, index) => [filing.name, index]));
const save = () => {
  const employers = settleDuplicates(
    [...results.values()]
      .filter(
        (check) =>
          rank.has(check.name) &&
          // A trade name can be the one that asked not to be listed.
          !isEmployerNameOptedOut(check.candidate?.source.organization),
      )
      .sort((a, b) => rank.get(a.name)! - rank.get(b.name)!),
  );
  mkdirSync(dirname(OUTPUT), { recursive: true });
  atomicJsonWrite(OUTPUT, {
    generatedAt: new Date().toISOString(),
    employers,
  });
  return employers;
};

console.log(`${targets.length} of ${unread.length} unread employers to check`);
const started = Date.now();
await runFinder(targets, liveFinderDeps(employerIdentityKey), {
  concurrency: CONCURRENCY,
  onChecked: (check, done) => {
    results.set(check.name, check);
    console.log(
      `${done}/${targets.length} ${check.status.padEnd(18)} ${check.system ?? ""} ${check.name} ${check.website?.url ?? ""}`,
    );
    if (done % 10 === 0) {
      save();
    }
  },
});
const counts = new Map<string, number>();
for (const check of save()) {
  counts.set(check.status, (counts.get(check.status) ?? 0) + 1);
}
console.log(Object.fromEntries(counts));
console.log(`${Math.round((Date.now() - started) / 1000)}s; ${OUTPUT}`);
// Open sockets from slow hosts would hold the process.
process.exit(0);
