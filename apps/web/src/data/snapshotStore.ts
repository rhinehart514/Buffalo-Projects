/**
 * Where the five published data snapshots live, and how they move.
 *
 * Two sources, chosen by SNAPSHOT_SOURCE:
 *
 *   bundled (default)  The JSON files in src/data are the published data. The
 *                      refresh commits them and the push deploys them. This
 *                      is how the site has always worked; nothing here runs.
 *   storage            The files live in Cloud Storage under a versioned key
 *                      per refresh run, with `current.json` naming the live
 *                      version. The refresh publishes there instead of
 *                      committing, and the build hydrates src/data from the
 *                      current version before `next build`.
 *
 * Every page, route and MCP service keeps its static import of src/data/*.json
 * through the five owning modules (jobs/publishedSnapshot,
 * jobs/publishedDescriptions, changes/firstSeenLedger,
 * changes/jobHistoryLedger, data/buffalo-events), so the bundled build is
 * byte-for-byte what it was, and client bundles gain nothing. The one reader
 * at request time is events/syncLiveEvents: in storage mode it adopts a newer
 * published events file, so events go live without a deploy. Jobs (7-8 MB,
 * over the data cache's 2 MB item limit) still ship with the build.
 *
 * This module is Node-only (scripts and the build). The storage backend is
 * injected, so tests run against a directory.
 */
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import { z } from "zod";

import { FirstSeenLedgerSchema } from "@/changes/firstSeen";
import { JobHistorySchema } from "@/changes/jobHistory";
import { EventsArtifactSchema } from "@/events/schema";
import { JobDescriptionsSchema } from "@/jobs/descriptionsSchema";
import { PublishedJobsSnapshotSchema } from "@/jobs/schema";

/** The published snapshots, by name, with the file each one is bundled as. */
export const SNAPSHOT_FILES = {
  jobs: { file: "jobs-snapshot.json", schema: PublishedJobsSnapshotSchema },
  descriptions: {
    file: "job-descriptions.json",
    schema: JobDescriptionsSchema,
  },
  events: { file: "buffalo-events.json", schema: EventsArtifactSchema },
  firstSeen: { file: "first-seen.json", schema: FirstSeenLedgerSchema },
  jobHistory: { file: "job-history.json", schema: JobHistorySchema },
} as const satisfies Record<string, { file: string; schema: z.ZodType }>;

export type SnapshotName = keyof typeof SNAPSHOT_FILES;
export const SNAPSHOT_NAMES = Object.keys(SNAPSHOT_FILES) as SnapshotName[];

/** Keys below the store prefix. */
export const CURRENT_KEY = "current.json";
const VERSIONS_PREFIX = "versions/";
export const DEFAULT_STORE_PREFIX = "public-data/snapshots/";
/** Versions kept for rollback and comparison; about a month of daily runs. */
export const DEFAULT_KEEP_VERSIONS = 30;

const StoredFileSchema = z.strictObject({
  key: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  bytes: z.number().int().nonnegative(),
});

/** `current.json`: the live version and a checksum for every file in it. */
export const SnapshotPointerSchema = z.strictObject({
  schemaVersion: z.literal(1),
  version: z.string().min(1),
  runId: z.string().min(1),
  publishedAt: z.iso.datetime(),
  jobsGeneratedAt: z.iso.datetime(),
  eventsGeneratedAt: z.iso.datetime(),
  previousVersion: z.string().nullable(),
  files: z.strictObject({
    jobs: StoredFileSchema,
    descriptions: StoredFileSchema,
    events: StoredFileSchema,
    firstSeen: StoredFileSchema,
    jobHistory: StoredFileSchema,
  }),
});
export type SnapshotPointer = z.infer<typeof SnapshotPointerSchema>;

/** The few object operations the store needs; keys are below the prefix. */
export interface SnapshotBackend {
  /** The object's bytes, or null when it does not exist. */
  read(key: string): Promise<Buffer | null>;
  write(key: string, body: Buffer, contentType: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  remove(key: string): Promise<void>;
}

export type SnapshotSource =
  | { kind: "bundled" }
  | { kind: "storage"; bucket: string; prefix: string; credentials: string };

/**
 * The configured source. Asking for storage without a bucket or credentials
 * is an error rather than a silent fall back to bundled data: a build that
 * meant to serve fresh data must not quietly ship the committed copy.
 */
export function snapshotSource(
  env: Readonly<Record<string, string | undefined>> = process.env,
): SnapshotSource {
  const requested = env["SNAPSHOT_SOURCE"]?.trim() || "bundled";
  if (requested === "bundled") {
    return { kind: "bundled" };
  }
  if (requested !== "storage") {
    throw new Error(
      `SNAPSHOT_SOURCE must be "bundled" or "storage", not "${requested}"`,
    );
  }
  const bucket =
    env["SNAPSHOT_BUCKET"]?.trim() ||
    env["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"]?.trim();
  const credentials = env["FIREBASE_SERVICE_ACCOUNT_BASE64"]?.trim();
  const missing = [
    bucket ? null : "SNAPSHOT_BUCKET or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    credentials ? null : "FIREBASE_SERVICE_ACCOUNT_BASE64",
  ].filter(Boolean);
  if (!bucket || !credentials) {
    throw new Error(`SNAPSHOT_SOURCE=storage needs ${missing.join(" and ")}`);
  }
  const prefix = env["SNAPSHOT_PREFIX"]?.trim() || DEFAULT_STORE_PREFIX;
  return {
    kind: "storage",
    bucket,
    prefix: prefix.endsWith("/") ? prefix : `${prefix}/`,
    credentials,
  };
}

function sha256(body: Buffer): string {
  return createHash("sha256").update(body).digest("hex");
}

function writeFileAtomically(path: string, body: Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, body);
  renameSync(temporary, path);
}

/** Parses one snapshot file against its schema; throws naming the file. */
export function validateSnapshot(name: SnapshotName, body: Buffer): void {
  const { file, schema } = SNAPSHOT_FILES[name];
  let json: unknown;
  try {
    json = JSON.parse(body.toString("utf8"));
  } catch (error) {
    throw new Error(`${file} is not JSON: ${String(error)}`, { cause: error });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new Error(
      `${file} fails its schema: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")} ${issue.message}`)
        .join("; ")}`,
    );
  }
}

const GeneratedAtSchema = z.object({ generatedAt: z.iso.datetime() });

export async function readPointer(
  backend: SnapshotBackend,
): Promise<SnapshotPointer | null> {
  const body = await backend.read(CURRENT_KEY);
  return body
    ? SnapshotPointerSchema.parse(JSON.parse(body.toString("utf8")))
    : null;
}

export interface PublishOptions {
  backend: SnapshotBackend;
  /** The directory holding the five validated files (src/data). */
  dataDir: string;
  runId: string;
  now?: Date;
  keepVersions?: number;
}

export interface PublishResult {
  pointer: SnapshotPointer;
  /** False when every file matched the live version; nothing was written. */
  changed: boolean;
  pruned: string[];
}

/**
 * Uploads the five files as a new version, then points `current.json` at it.
 *
 * Gates, before anything is written: every file parses against the schema
 * the app parses it with at build time, and neither snapshot is older than
 * the live one (a stale checkout must never roll production back). The
 * refresh's own gates (drop limits, evals, typecheck) ran before this.
 *
 * The pointer is written last, so a run that dies mid-upload leaves the live
 * version untouched. Unchanged data publishes nothing.
 */
export async function publishSnapshots(
  options: PublishOptions,
): Promise<PublishResult> {
  const { backend, dataDir, runId } = options;
  const now = options.now ?? new Date();
  const bodies = new Map<SnapshotName, Buffer>();
  for (const name of SNAPSHOT_NAMES) {
    const path = join(dataDir, SNAPSHOT_FILES[name].file);
    if (!existsSync(path)) {
      throw new Error(`Cannot publish: ${path} is missing`);
    }
    const body = readFileSync(path);
    validateSnapshot(name, body);
    bodies.set(name, body);
  }
  const generatedAt = (name: "jobs" | "events") =>
    GeneratedAtSchema.parse(JSON.parse(bodies.get(name)!.toString("utf8")))
      .generatedAt;
  const jobsGeneratedAt = generatedAt("jobs");
  const eventsGeneratedAt = generatedAt("events");

  const live = await readPointer(backend);
  if (live) {
    for (const [label, next, current] of [
      ["jobs", jobsGeneratedAt, live.jobsGeneratedAt],
      ["events", eventsGeneratedAt, live.eventsGeneratedAt],
    ] as const) {
      if (Date.parse(next) < Date.parse(current)) {
        throw new Error(
          `Refusing to publish ${label} generated ${next}: the live version (${live.version}) has ${current}`,
        );
      }
    }
    const unchanged = SNAPSHOT_NAMES.every(
      (name) => live.files[name].sha256 === sha256(bodies.get(name)!),
    );
    if (unchanged) {
      return { pointer: live, changed: false, pruned: [] };
    }
  }

  const version = `${jobsGeneratedAt.replace(/[^0-9TZ]/gu, "")}-${runId.replace(/[^A-Za-z0-9-]/gu, "_")}`;
  const files = {} as Record<SnapshotName, z.infer<typeof StoredFileSchema>>;
  for (const name of SNAPSHOT_NAMES) {
    const body = bodies.get(name)!;
    const key = `${VERSIONS_PREFIX}${version}/${SNAPSHOT_FILES[name].file}`;
    await backend.write(key, body, "application/json");
    files[name] = { key, sha256: sha256(body), bytes: body.length };
  }
  const pointer = SnapshotPointerSchema.parse({
    schemaVersion: 1,
    version,
    runId,
    publishedAt: now.toISOString(),
    jobsGeneratedAt,
    eventsGeneratedAt,
    previousVersion: live?.version ?? null,
    files,
  });
  await backend.write(
    CURRENT_KEY,
    Buffer.from(`${JSON.stringify(pointer, null, 2)}\n`),
    "application/json",
  );
  const pruned = await pruneVersions(
    backend,
    pointer,
    options.keepVersions ?? DEFAULT_KEEP_VERSIONS,
  );
  return { pointer, changed: true, pruned };
}

/** Deletes the oldest versions beyond `keep`; never the live or previous one. */
async function pruneVersions(
  backend: SnapshotBackend,
  pointer: SnapshotPointer,
  keep: number,
): Promise<string[]> {
  const keys = await backend.list(VERSIONS_PREFIX);
  const versions = [
    ...new Set(
      keys.map((key) => key.slice(VERSIONS_PREFIX.length).split("/")[0]!),
    ),
  ].sort();
  const protectedVersions = new Set([
    pointer.version,
    pointer.previousVersion ?? "",
  ]);
  const doomed = versions
    .slice(0, Math.max(0, versions.length - keep))
    .filter((version) => !protectedVersions.has(version));
  for (const key of keys) {
    const version = key.slice(VERSIONS_PREFIX.length).split("/")[0]!;
    if (doomed.includes(version)) {
      await backend.remove(key);
    }
  }
  return doomed;
}

export interface PullOptions {
  backend: SnapshotBackend;
  /** Where the five files are written (src/data). */
  dataDir: string;
  /** Also keep an untouched copy here: the "before" state for diffs. */
  baseDir?: string | undefined;
}

/**
 * Downloads the live version into `dataDir`, checking every file's checksum
 * and schema before replacing anything on disk. The refresh pulls first, so
 * the first-seen ledger and job history it advances are the published ones,
 * and the build pulls so `next build` bundles them.
 */
export async function pullSnapshots(
  options: PullOptions,
): Promise<SnapshotPointer> {
  const { backend, dataDir, baseDir } = options;
  const pointer = await readPointer(backend);
  if (!pointer) {
    throw new Error(
      `No ${CURRENT_KEY} in the snapshot store; run the backfill (pnpm snapshots publish) first`,
    );
  }
  const bodies = new Map<SnapshotName, Buffer>();
  for (const name of SNAPSHOT_NAMES) {
    const stored = pointer.files[name];
    const body = await backend.read(stored.key);
    if (!body) {
      throw new Error(`Snapshot store is missing ${stored.key}`);
    }
    if (sha256(body) !== stored.sha256) {
      throw new Error(`Checksum mismatch for ${stored.key}`);
    }
    validateSnapshot(name, body);
    bodies.set(name, body);
  }
  for (const [name, body] of bodies) {
    const file = SNAPSHOT_FILES[name].file;
    writeFileAtomically(join(dataDir, file), body);
    if (baseDir) {
      writeFileAtomically(join(baseDir, file), body);
    }
  }
  return pointer;
}

export interface EnsureOptions {
  dataDir: string;
  /** Committed copies used when a file is absent (after the cutover). */
  seedDir: string;
}

/**
 * Bundled mode: make sure the five files exist without touching the network.
 * Files already present are left byte-for-byte alone; missing ones are copied
 * from the seed directory when it has them. Returns the files it copied.
 */
export function ensureBundledSnapshots(options: EnsureOptions): string[] {
  const copied: string[] = [];
  const missing: string[] = [];
  for (const name of SNAPSHOT_NAMES) {
    const { file } = SNAPSHOT_FILES[name];
    const target = join(options.dataDir, file);
    if (existsSync(target)) {
      continue;
    }
    const seed = join(options.seedDir, file);
    if (existsSync(seed)) {
      mkdirSync(options.dataDir, { recursive: true });
      copyFileSync(seed, target);
      copied.push(file);
    } else {
      missing.push(file);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing snapshot files with no seed copy: ${missing.join(", ")}`,
    );
  }
  return copied;
}

/** A store in a local directory: tests, dry runs and offline backfills. */
export function directoryBackend(root: string): SnapshotBackend {
  const walk = (dir: string, prefix: string): string[] =>
    existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
          entry.isDirectory()
            ? walk(join(dir, entry.name), `${prefix}${entry.name}/`)
            : [`${prefix}${entry.name}`],
        )
      : [];
  return {
    read: (key) => {
      const path = join(root, key);
      return Promise.resolve(existsSync(path) ? readFileSync(path) : null);
    },
    write: (key, body) => {
      writeFileAtomically(join(root, key), body);
      return Promise.resolve();
    },
    list: (prefix) =>
      Promise.resolve(
        walk(root, "")
          .filter((key) => key.startsWith(prefix))
          .sort(),
      ),
    remove: (key) => {
      rmSync(join(root, key), { force: true });
      return Promise.resolve();
    },
  };
}
