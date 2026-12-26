#!/usr/bin/env tsx
/**
 * Counts the employer list for the public and writes the queue of employers
 * that post jobs we do not read, each with its reason:
 *
 *   pnpm jobs:frame:report
 *
 * Reads what `pnpm jobs:frame`, `pnpm jobs:frame:check` and `pnpm jobs:gate`
 * left in artifacts/. Writes src/data/employer-frame.json (counts, shown at
 * /data/jobs#coverage) and src/data/unread-employers.json (the queue). The
 * reason for every other employer stays in artifacts/employer-frame. Run it
 * again after registering sources. Runbook: docs/operations.md#the-employer-list.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { isEmployerNameOptedOut } from "../src/jobs/employerOptOuts";
import { registeredSources } from "../src/jobs/finder/registered";
import { FrameCheckSchema } from "../src/jobs/frame/check";
import type { FrameEmployer } from "../src/jobs/frame/link";
import { employerIdentityKey } from "../src/publicData/employerNames";
import {
  deadLetters,
  frameOutcomes,
  frameReport,
} from "../src/reports/employerFrame";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = join(appRoot, "artifacts");
const folder = join(artifacts, "employer-frame");

// This repository's own output, written by `pnpm jobs:frame`.
const frame: { builtAt: string; employers: FrameEmployer[] } = JSON.parse(
  readFileSync(join(folder, "frame.json"), "utf8"),
);
const checks = new Map(
  readFileSync(join(folder, "checks.ndjson"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => FrameCheckSchema.parse(JSON.parse(line)))
    .map((visit) => [visit.site, visit]),
);
const GateSchema = z.record(
  z.string(),
  z.object({
    result: z.object({
      outcome: z.enum(["pass", "review", "fail"]),
      reasons: z.array(z.string()),
      collected: z.number(),
      wnyPostings: z.number(),
    }),
  }),
);
const verdicts = join(artifacts, "source-gate.json");
const gate = new Map(
  Object.entries(
    existsSync(verdicts)
      ? GateSchema.parse(JSON.parse(readFileSync(verdicts, "utf8")))
      : {},
  ).map(([id, { result }]) => [id, result]),
);

const employers = frame.employers.filter(
  (employer) => !employer.names.some((name) => isEmployerNameOptedOut(name)),
);
const outcomes = frameOutcomes(
  employers,
  checks,
  registeredSources(employerIdentityKey),
  gate,
);
const report = frameReport(outcomes, frame.builtAt);
const queue = deadLetters(outcomes);
atomicJsonWrite(join(appRoot, "src", "data", "employer-frame.json"), report);
atomicJsonWrite(join(appRoot, "src", "data", "unread-employers.json"), queue);
atomicJsonWrite(
  join(folder, "dead-letters.json"),
  outcomes.flatMap(({ employer, source, reason, detail, check }) =>
    source === null
      ? [
          {
            id: employer.id,
            name: employer.name,
            site: employer.site,
            people: employer.people,
            reason,
            detail: detail ?? check?.notes[0] ?? null,
            system: check?.system ?? null,
          },
        ]
      : [],
  ),
);
console.log(JSON.stringify(report, null, 1));
console.log(`${queue.length} employers that post jobs we do not read`);
