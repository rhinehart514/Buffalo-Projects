#!/usr/bin/env tsx
/**
 * Visits the website of every employer in the frame and records where it posts
 * its jobs, or why we can't tell:
 *
 *   pnpm jobs:frame:check              every site not visited yet
 *   pnpm jobs:frame:check --limit=500  the next 500, largest employers first
 *   pnpm jobs:frame:check --only=<id or site>[,...]  these, visited again
 *   pnpm jobs:frame:check --retry=site-unreachable,careerplug
 *                                      again where the last visit ended in one
 *                                      of these statuses or hiring systems
 *                                      (--before=<ISO time>: visited before)
 *   pnpm jobs:frame:check --learn --retry=no-openings-listed
 *                                      has Jev read the careers pages our own
 *                                      rules saw no openings on, at employers
 *                                      with 10 or more people
 *
 * Robots.txt is asked first and each host gets one request at a time. Results
 * are appended to artifacts/employer-frame/checks.ndjson as they arrive, so a
 * stopped run resumes. Nothing is registered: `pnpm jobs:gate` judges what it
 * found. Runbook: docs/operations.md#the-employer-list.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isEmployerNameOptedOut } from "../src/jobs/employerOptOuts";
import { detectEmployer } from "../src/jobs/finder/detect";
import { liveJudge } from "../src/jobs/finder/live";
import { liveFinderDeps } from "../src/jobs/finder/liveFinder";
import {
  FrameCheckSchema,
  frameTarget,
  type FrameCheck,
} from "../src/jobs/frame/check";
import type { FrameEmployer } from "../src/jobs/frame/link";
import { throttleGroup, WORKDAY_GROUP } from "../src/lib/http/hostThrottle";
import { employerIdentityKey } from "../src/publicData/employerNames";

const folder = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "artifacts",
  "employer-frame",
);
const OUTPUT = join(folder, "checks.ndjson");
/** Reading a page with Jev costs a little, so the smallest are left out. */
const LEARN_FROM = 10;
const argument = (name: string) =>
  process.argv
    .find((value) => value.startsWith(`--${name}=`))
    ?.slice(name.length + 3);

// The frame is this repository's own output, written by `pnpm jobs:frame`.
const { employers }: { employers: FrameEmployer[] } = JSON.parse(
  readFileSync(join(folder, "frame.json"), "utf8"),
);
/** The last visit to each site; a later line replaces an earlier one. */
const visits = new Map<string, FrameCheck>(
  (existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8") : "")
    .split("\n")
    .filter(Boolean)
    .map((line) => FrameCheckSchema.parse(JSON.parse(line)))
    .map((visit) => [visit.site, visit]),
);
const retry = new Set((argument("retry") ?? "").split(",").filter(Boolean));
/** Leaves out the ones a stopped retry already went back to. */
const before = argument("before") ?? "9999";
const wanted = (site: string) => {
  const last = visits.get(site)?.check;
  return retry.size > 0
    ? last !== undefined &&
        last.checkedAt < before &&
        (retry.has(last.status) || retry.has(last.system ?? ""))
    : last === undefined;
};
const only = argument("only")?.split(",");
const learn = process.argv.includes("--learn");
const judge = learn
  ? liveJudge(join(folder, "..", "..", ".cache", "extractions"))
  : undefined;
if (learn && !judge?.run) {
  throw new Error("--learn needs TYPESAFE_API_KEY");
}
const live = liveFinderDeps(employerIdentityKey);
const deps = {
  ...live,
  web: {
    ...live.web,
    // Thousands of sites lead to one Workday, which answers a crowd with a bot
    // check. The gate asks its robots.txt before anything there is read.
    allowed: (url: string) =>
      throttleGroup(new URL(url).hostname) === WORKDAY_GROUP
        ? Promise.resolve({ allowed: true as const, rule: null })
        : live.web.allowed(url),
  },
  judge: judge ?? undefined,
};
const targets = employers
  .filter((employer) => employer.site !== null)
  .filter((employer) =>
    only
      ? only.includes(employer.id) || only.includes(employer.site!)
      : wanted(employer.site!),
  )
  .filter(
    (employer) => !employer.names.some((name) => isEmployerNameOptedOut(name)),
  )
  .filter((employer) => !learn || (employer.people ?? 0) >= LEARN_FROM)
  .slice(0, Number(argument("limit") ?? Infinity));

const concurrency = Number(argument("concurrency") ?? 160);
console.log(`${targets.length} sites to visit`);
const started = Date.now();
const counts = new Map<string, number>();
let next = 0;
let finished = 0;
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < targets.length) {
      const employer = targets[next++]!;
      try {
        const check = await detectEmployer(frameTarget(employer), deps);
        appendFileSync(
          OUTPUT,
          `${JSON.stringify({ id: employer.id, site: employer.site, check })}\n`,
        );
        counts.set(check.status, (counts.get(check.status) ?? 0) + 1);
      } catch (error) {
        // Left out, so the next run tries it again.
        console.error(`${employer.id}: ${String(error)}`);
      }
      finished += 1;
      if (finished % 250 === 0) {
        console.log(
          `${finished}/${targets.length} in ${Math.round((Date.now() - started) / 1000)}s ${JSON.stringify(Object.fromEntries(counts))}`,
        );
      }
    }
  }),
);
console.log(
  `${finished} visited in ${Math.round((Date.now() - started) / 1000)}s`,
);
console.log(Object.fromEntries(counts));
// Open sockets from slow hosts would hold the process.
process.exit(0);
