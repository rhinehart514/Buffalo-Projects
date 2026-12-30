#!/usr/bin/env tsx
/**
 * What only the server refresh needs (scripts/refresh-data.sh --runner=cloud).
 *
 *   pnpm refresh:cloud pull-cache     restore apps/web/.cache from the state
 *                                     bucket; none yet is fine
 *   pnpm refresh:cloud push-cache     save it for the next run
 *   pnpm refresh:cloud compare --run-id=<id> --base-dir=<published snapshots>
 *                                     shadow mode: compare what this run read
 *                                     with what was published, save the report
 *                                     and email it to ADMIN_EMAILS
 *   pnpm refresh:cloud alert --run-id=<id> --summary=<text> --log=<file>
 *                                     email a failure that has no run record
 *
 * The extraction cache holds Jev's decisions; a server keeps no disk, so
 * without this every run would pay for all of them again. The state bucket is
 * REFRESH_STATE_BUCKET; --store-dir=<path> uses a folder instead.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { directoryBackend } from "../src/composition/publicReadsSnapshots";
import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import type { SnapshotBackend } from "../src/data/snapshotPointer";
import { firebaseSnapshotBackend } from "../src/data/snapshotStoreFirebase";
import { alertAdmins } from "../src/ops/alerts";
import { tail } from "../src/ops/refreshRunner";
import {
  compareSources,
  shadowReportText,
  type SourceSighting,
} from "../src/ops/refreshShadow";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = join(appRoot, ".cache");
const CACHE_KEY = "extraction-cache.tar.gz";
/** What survives between runs; .cache/snapshot-base does not. */
const CACHED = [
  "extractions",
  "event-source-pages.json",
  // Without it every Rochester posting is read again, a second each.
  "outside-postings.json",
];

function flag(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv
    .find((arg) => arg.startsWith(prefix))
    ?.slice(prefix.length);
}

function required(name: string): string {
  const value = flag(name);
  if (!value) throw new Error(`--${name} is required`);
  return value;
}

async function stateStore(): Promise<SnapshotBackend> {
  const folder = flag("store-dir");
  if (folder) return directoryBackend(resolve(folder));
  const bucket = process.env["REFRESH_STATE_BUCKET"]?.trim();
  if (!bucket) throw new Error("REFRESH_STATE_BUCKET is not set");
  return firebaseSnapshotBackend({
    kind: "storage",
    bucket,
    prefix: "",
    credentials: process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"] || null,
  });
}

/** An archive made on a Mac warns once per file, past what a buffer holds. */
const tar = (args: string[]) =>
  execFileSync("tar", args, { stdio: ["ignore", "ignore", "ignore"] });

/** Runs tar against a temporary file, which is removed either way. */
async function withArchive(run: (file: string) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), "refresh-cache-"));
  try {
    await run(join(dir, CACHE_KEY));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function pullCache(): Promise<void> {
  const body = await (await stateStore()).read(CACHE_KEY);
  if (!body) {
    console.log("No saved extraction cache yet; this run pays for every read.");
    return;
  }
  await withArchive(async (file) => {
    writeFileSync(file, body);
    mkdirSync(cacheDir, { recursive: true });
    tar(["-xzf", file, "-C", cacheDir]);
  });
  console.log(`Restored the extraction cache (${body.length} bytes).`);
}

async function pushCache(): Promise<void> {
  const present = CACHED.filter((name) => existsSync(join(cacheDir, name)));
  if (present.length === 0) return;
  const store = await stateStore();
  await withArchive(async (file) => {
    tar(["-czf", file, "-C", cacheDir, ...present]);
    const body = readFileSync(file);
    await store.write(CACHE_KEY, body, "application/gzip");
    console.log(`Saved the extraction cache (${body.length} bytes).`);
  });
}

const readJson = <T>(path: string): T =>
  // SAFETY: files this run or the publisher wrote and already validated.
  JSON.parse(readFileSync(path, "utf8")) as T;

interface JobRuns {
  generatedAt: string;
  sourceRuns: (Omit<SourceSighting, "id"> & { sourceId: string })[];
}

const jobSightings = (runs: JobRuns["sourceRuns"]): SourceSighting[] =>
  runs.map(({ sourceId, status, observed, reason }) => ({
    id: sourceId,
    status,
    observed,
    reason: reason ?? null,
  }));

/** The published events carry no run record; count what each feed has listed. */
function publishedEventSightings(
  records: readonly { feedId?: string | null }[],
  server: readonly SourceSighting[],
): SourceSighting[] {
  const counts = new Map<string, number>();
  for (const { feedId } of records) {
    if (feedId) counts.set(feedId, (counts.get(feedId) ?? 0) + 1);
  }
  return server.map(({ id }) => ({
    id,
    status: "healthy",
    observed: counts.get(id) ?? 0,
  }));
}

async function compare(): Promise<void> {
  const runId = required("run-id");
  const baseDir = required("base-dir");
  const published = readJson<JobRuns>(
    join(baseDir, bundledSnapshotFile("jobs").split("/").at(-1)!),
  );
  const jobs = readJson<JobRuns>(
    join(appRoot, "artifacts", "jobs-refresh-report.json"),
  );
  const events = readJson<{
    feedRuns: {
      feedId: string;
      status: string;
      published: number;
      reason?: string | null;
    }[];
  }>(join(appRoot, "artifacts", "events-refresh-report.json"));
  const serverEvents = events.feedRuns.map(
    ({ feedId, status, published: observed, reason }) => ({
      id: feedId,
      status,
      observed,
      reason: reason ?? null,
    }),
  );
  const baseEvents = readJson<{ records: { feedId?: string | null }[] }>(
    join(baseDir, bundledSnapshotFile("events").split("/").at(-1)!),
  );
  // A shadow run of a few sources is judged on those alone.
  const only = (process.env["REFRESH_SHADOW_SOURCES"] ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const chosen = (sources: SourceSighting[]) =>
    only.length ? sources.filter(({ id }) => only.includes(id)) : sources;
  const report = {
    runId,
    publishedAt: published.generatedAt,
    jobs: compareSources(
      chosen(jobSightings(published.sourceRuns)),
      chosen(jobSightings(jobs.sourceRuns)),
    ),
    events: compareSources(
      publishedEventSightings(baseEvents.records, serverEvents),
      serverEvents,
    ),
  };
  const text = shadowReportText(report);
  console.log(text);
  await (
    await stateStore()
  ).write(
    `shadow/${runId}.json`,
    Buffer.from(JSON.stringify(report, null, 2)),
    "application/json",
  );
  const worse = [
    ...report.jobs.differences,
    ...report.events.differences,
  ].filter((difference) => difference.verdict === "worse").length;
  if (flag("store-dir")) return;
  await alertAdmins(
    `Shadow refresh ${runId}`,
    {
      subject: `Buffalo Projects shadow refresh: ${worse} sources read worse on the server`,
      text,
    },
    process.env,
  );
}

async function alert(): Promise<void> {
  const runId = required("run-id");
  const log = flag("log");
  await alertAdmins(
    `Refresh ${runId}`,
    {
      subject: "Buffalo Projects refresh failure (cloud)",
      text: [
        `The server refresh ${runId} failed: ${required("summary")}.`,
        "Production keeps serving the last published snapshots.",
        log && existsSync(log) ? tail(readFileSync(log, "utf8"), 4_000) : "",
      ].join("\n\n"),
    },
    process.env,
  );
}

const command = process.argv[2];
const run =
  command === "pull-cache"
    ? pullCache
    : command === "push-cache"
      ? pushCache
      : command === "compare"
        ? compare
        : command === "alert"
          ? alert
          : null;
if (!run) {
  console.error("Usage: refresh-cloud.ts pull-cache|push-cache|compare|alert");
  process.exit(2);
}
try {
  await run();
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
