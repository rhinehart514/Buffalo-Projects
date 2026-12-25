#!/usr/bin/env tsx
/**
 * A new source proves itself before it goes live.
 *
 *   pnpm jobs:gate                       gate every candidate in
 *                                        artifacts/source-candidates.json
 *   pnpm jobs:gate --file=<path>         another candidates file
 *   pnpm jobs:gate --only=<id>[,<id>]    only these sources
 *   pnpm jobs:gate --registered=<id>[,<id>]
 *                                        re-gate registered sources, as a
 *                                        check on the gate itself
 *   pnpm jobs:gate --review-page[=path]  write the page of sources waiting for
 *                                        a person (artifacts/source-review.html)
 *   pnpm jobs:gate --register [--approve=<id>,<id>]
 *                                        add every passing source, and the
 *                                        named ones a person approved
 *
 * Verdicts are kept in artifacts/source-gate.json and reused for a day while
 * a definition is unchanged; --fresh reads everything again. Only --register
 * changes a file git tracks. Runbook: docs/operations.md#adding-a-job-source.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { format } from "prettier";
import { z } from "zod";

import {
  gateCandidate,
  type GateResult,
  type SourceDefinition,
} from "../src/jobs/finder/gate";
import { liveReads } from "../src/jobs/finder/live";
import { registerSources } from "../src/jobs/finder/register";
import { renderReviewPage } from "../src/jobs/finder/reviewPage";
import { SourceDefinitionSchema } from "../src/jobs/sourceDefinition";
import definitions from "../src/jobs/sourceDefinitions.json";
import { todayIso } from "../src/time/buffaloDate";

import { atomicJsonWrite, atomicWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = join(appRoot, "artifacts");
const verdictsPath = join(artifacts, "source-gate.json");
const jobsDir = join(appRoot, "src", "jobs");
const paths = {
  definitions: join(jobsDir, "sourceDefinitions.json"),
  log: join(jobsDir, "coverageLog.ts"),
  logTest: join(jobsDir, "coverageLog.test.ts"),
};
const REUSE_MS = 24 * 60 * 60 * 1000;

const DefinitionSchema = SourceDefinitionSchema.extend({
  collector: z.looseObject({ adapter: z.string() }),
});

const CandidatesSchema = z.looseObject({
  employers: z.array(
    z.looseObject({
      status: z.string(),
      candidate: DefinitionSchema.nullable().optional(),
    }),
  ),
});

interface Kept {
  hash: string;
  result: GateResult;
}

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return (
    process.argv
      .find((entry) => entry.startsWith(prefix))
      ?.slice(prefix.length) ?? null
  );
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function list(name: string): string[] {
  return (option(name) ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function hash(definition: SourceDefinition): string {
  return createHash("sha256").update(JSON.stringify(definition)).digest("hex");
}

function candidates(): SourceDefinition[] {
  const path = resolve(
    option("file") ?? join(artifacts, "source-candidates.json"),
  );
  if (!existsSync(path)) {
    throw new Error(`No candidates file at ${path}. Run the finder first.`);
  }
  const parsed = CandidatesSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  return parsed.employers.flatMap((entry) =>
    entry.status === "candidate" && entry.candidate ? [entry.candidate] : [],
  );
}

async function main(): Promise<void> {
  const now = new Date();
  const registry = z.array(SourceDefinitionSchema).parse(definitions);
  const again = list("registered");
  const only = list("only");
  const approve = list("approve");
  const pool =
    again.length > 0
      ? registry.filter((entry) => again.includes(entry.source.sourceId))
      : candidates();
  const chosen = only.length
    ? pool.filter((entry) => only.includes(entry.source.sourceId))
    : pool;
  const known = new Set(chosen.map((entry) => entry.source.sourceId));
  const registeredIds = new Set(registry.map((entry) => entry.source.sourceId));
  const unknown = approve.filter(
    (id) => !known.has(id) && !registeredIds.has(id),
  );
  if (unknown.length > 0) {
    throw new Error(`--approve names no candidate: ${unknown.join(", ")}`);
  }
  const kept: Record<string, Kept> = existsSync(verdictsPath)
    ? JSON.parse(readFileSync(verdictsPath, "utf8"))
    : {};
  const reads = liveReads();
  const batch: SourceDefinition[] = [];
  const entries: { definition: SourceDefinition; result: GateResult }[] = [];
  // One source at a time: polite, and each is checked against the ones before.
  for (const definition of chosen) {
    const id = definition.source.sourceId;
    // A candidate registered by an earlier run is done, not a duplicate.
    if (again.length === 0 && registeredIds.has(id)) {
      console.log(`skip   ${id} (already registered)`);
      continue;
    }
    const old = kept[id];
    const fresh =
      !flag("fresh") &&
      old?.hash === hash(definition) &&
      now.getTime() - Date.parse(old.result.checkedAt) < REUSE_MS;
    const result =
      fresh && old
        ? old.result
        : await gateCandidate(definition, {
            ...reads,
            registered: [...registry, ...batch],
            now: new Date(),
            replaces: again.length > 0 ? id : undefined,
          });
    kept[id] = { hash: hash(definition), result };
    atomicJsonWrite(verdictsPath, kept);
    entries.push({ definition, result });
    if (
      result.outcome === "pass" ||
      (result.outcome === "review" && approve.includes(id))
    ) {
      batch.push(definition);
    }
    console.log(
      `${result.outcome.padEnd(6)} ${definition.source.organization} (${id}): ${result.collected} read, ${result.wnyPostings} listable, ${result.verified}/${result.sampled} verified`,
    );
    for (const reason of result.reasons) {
      console.log(`         ${reason}`);
    }
  }
  const count = (outcome: string) =>
    entries.filter((entry) => entry.result.outcome === outcome).length;
  console.log(
    `\n${entries.length} checked: ${count("pass")} pass, ${count("review")} review, ${count("fail")} fail.`,
  );

  if (flag("review-page") || option("review-page")) {
    const page = resolve(
      option("review-page") ?? join(artifacts, "source-review.html"),
    );
    atomicWrite(
      page,
      renderReviewPage(
        entries.filter(
          (entry) => !approve.includes(entry.definition.source.sourceId),
        ),
        now.toISOString(),
      ),
    );
    console.log(`Review page: ${page}`);
  }

  if (!flag("register")) {
    return;
  }
  if (again.length > 0) {
    throw new Error("--registered only checks; it cannot --register.");
  }
  const { files, added } = registerSources(
    {
      definitions: readFileSync(paths.definitions, "utf8"),
      log: readFileSync(paths.log, "utf8"),
      logTest: readFileSync(paths.logTest, "utf8"),
    },
    batch,
    todayIso(now),
  );
  if (added.length === 0) {
    console.log("Nothing new to register.");
    return;
  }
  atomicWrite(
    paths.definitions,
    await format(files.definitions, { parser: "json" }),
  );
  atomicWrite(paths.log, await format(files.log, { parser: "typescript" }));
  atomicWrite(
    paths.logTest,
    await format(files.logTest, { parser: "typescript" }),
  );
  console.log(
    `Registered ${added.length}: ${added.map((entry) => entry.source.organization).join(", ")}.\nShip the three changed files under src/jobs; jobs appear after the next refresh.`,
  );
}

await main();
