/**
 * Publish and hydrate the five snapshots listed in SNAPSHOT_FILES.
 *
 * SNAPSHOT_SOURCE=bundled reads checked-in apps/web/src/data files. Storage
 * mode publishes versioned Cloud Storage objects and writes current.json last;
 * the build hydrates the selected version before Next.js bundles the data.
 *
 * Jobs ships with the build because its 7-8 MB snapshot exceeds the data cache's
 * 2 MB item limit. events/syncLiveEvents can adopt a newer published Events
 * snapshot at request time, so Events can go live without a deployment.
 *
 * This module is Node-only. The injected storage backend lets tests use a
 * local directory without Cloud Storage credentials.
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
import snapshotFiles from "@/data/snapshotFiles.json";
import {
  CURRENT_KEY,
  readPointer,
  SnapshotPointerSchema,
  type SnapshotBackend,
  type SnapshotPointer,
} from "@/data/snapshotPointer";
import { EventsArtifactSchema } from "@/events/schema";
import { JobDescriptionsSchema } from "@/jobs/descriptionsSchema";
import { JobHistorySchema } from "@/jobs/history/jobHistory";
import { PublishedJobsSnapshotSchema } from "@/jobs/schema";
import { PublicRecordsSnapshotSchema } from "@/publicRecords/schema";

/** The published snapshots, by name, with the file each one is bundled as. */
export const SNAPSHOT_FILES = {
  jobs: { file: snapshotFiles.jobs, schema: PublishedJobsSnapshotSchema },
  descriptions: {
    file: snapshotFiles.descriptions,
    schema: JobDescriptionsSchema,
  },
  events: { file: snapshotFiles.events, schema: EventsArtifactSchema },
  firstSeen: { file: snapshotFiles.firstSeen, schema: FirstSeenLedgerSchema },
  jobHistory: { file: snapshotFiles.jobHistory, schema: JobHistorySchema },
} as const satisfies Record<string, { file: string; schema: z.ZodType }>;

export type SnapshotName = keyof typeof SNAPSHOT_FILES;
export const SNAPSHOT_NAMES = Object.keys(SNAPSHOT_FILES) as SnapshotName[];

const VERSIONS_PREFIX = "versions/";
/** Versions kept for rollback and comparison; about a month of daily runs. */
export const DEFAULT_KEEP_VERSIONS = 30;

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
  const files = {} as Record<
    SnapshotName,
    SnapshotPointer["files"][SnapshotName]
  >;
  await Promise.all(
    SNAPSHOT_NAMES.map(async (name) => {
      const body = bodies.get(name)!;
      const key = `${VERSIONS_PREFIX}${version}/${SNAPSHOT_FILES[name].file}`;
      await backend.write(key, body, "application/json");
      files[name] = { key, sha256: sha256(body), bytes: body.length };
    }),
  );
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
  const doomedSet = new Set(doomed);
  for (const key of keys) {
    const version = key.slice(VERSIONS_PREFIX.length).split("/")[0]!;
    if (doomedSet.has(version)) {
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
  const downloads = await Promise.all(
    SNAPSHOT_NAMES.map((name) => backend.read(pointer.files[name].key)),
  );
  const bodies = new Map<SnapshotName, Buffer>();
  for (const [index, name] of SNAPSHOT_NAMES.entries()) {
    const stored = pointer.files[name];
    const body = downloads[index];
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

/**
 * Optional snapshots: files a build can ship without, published beside the
 * five under their own pointer (`optional/<name>/current.json`), so the live
 * `current.json` and its strict schema never change and an older build never
 * meets a key it does not know. Each keeps the same guarantees: schema and
 * checksum on publish and pull, the pointer written last, unchanged data
 * publishes nothing. The bundled copy in src/data stays when the store has
 * none.
 */
export const OPTIONAL_SNAPSHOT_FILES = {
  publicRecords: {
    file: snapshotFiles.publicRecords,
    schema: PublicRecordsSnapshotSchema,
  },
} as const satisfies Record<string, { file: string; schema: z.ZodType }>;

export type OptionalSnapshotName = keyof typeof OPTIONAL_SNAPSHOT_FILES;

export function isOptionalSnapshotName(
  name: string,
): name is OptionalSnapshotName {
  return Object.hasOwn(OPTIONAL_SNAPSHOT_FILES, name);
}

const OptionalPointerSchema = z.strictObject({
  schemaVersion: z.literal(1),
  name: z.string().min(1),
  version: z.string().min(1),
  runId: z.string().min(1),
  publishedAt: z.iso.datetime(),
  generatedAt: z.iso.datetime(),
  previousVersion: z.string().nullable(),
  file: z.strictObject({
    key: z.string().min(1),
    sha256: z.string().regex(/^[a-f0-9]{64}$/u),
    bytes: z.number().int().nonnegative(),
  }),
});
export type OptionalSnapshotPointer = z.infer<typeof OptionalPointerSchema>;

function optionalPrefix(name: OptionalSnapshotName): string {
  return `optional/${name}/`;
}

export async function readOptionalPointer(
  backend: SnapshotBackend,
  name: OptionalSnapshotName,
): Promise<OptionalSnapshotPointer | null> {
  const body = await backend.read(`${optionalPrefix(name)}${CURRENT_KEY}`);
  return body
    ? OptionalPointerSchema.parse(JSON.parse(body.toString("utf8")))
    : null;
}

function validateOptional(name: OptionalSnapshotName, body: Buffer): string {
  const { file, schema } = OPTIONAL_SNAPSHOT_FILES[name];
  const parsed = schema.safeParse(JSON.parse(body.toString("utf8")));
  if (!parsed.success) {
    throw new Error(
      `${file} fails its schema: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")} ${issue.message}`)
        .join("; ")}`,
    );
  }
  return GeneratedAtSchema.parse(parsed.data).generatedAt;
}

/**
 * Publishes one optional snapshot from `dataDir` as a new version under its
 * own pointer. Refuses a file older than the live one, like the five.
 */
export async function publishOptionalSnapshot(options: {
  backend: SnapshotBackend;
  dataDir: string;
  name: OptionalSnapshotName;
  runId: string;
  now?: Date;
  keepVersions?: number;
}): Promise<{ pointer: OptionalSnapshotPointer; changed: boolean }> {
  const { backend, dataDir, name, runId } = options;
  const { file } = OPTIONAL_SNAPSHOT_FILES[name];
  const path = join(dataDir, file);
  if (!existsSync(path)) {
    throw new Error(`Cannot publish: ${path} is missing`);
  }
  const body = readFileSync(path);
  const generatedAt = validateOptional(name, body);
  const live = await readOptionalPointer(backend, name);
  if (live) {
    if (Date.parse(generatedAt) < Date.parse(live.generatedAt)) {
      throw new Error(
        `Refusing to publish ${file} generated ${generatedAt}: the live version (${live.version}) has ${live.generatedAt}`,
      );
    }
    if (live.file.sha256 === sha256(body)) {
      return { pointer: live, changed: false };
    }
  }
  const prefix = optionalPrefix(name);
  const version = `${generatedAt.replace(/[^0-9TZ]/gu, "")}-${runId.replace(/[^A-Za-z0-9-]/gu, "_")}`;
  const key = `${prefix}${VERSIONS_PREFIX}${version}/${file}`;
  await backend.write(key, body, "application/json");
  const pointer = OptionalPointerSchema.parse({
    schemaVersion: 1,
    name,
    version,
    runId,
    publishedAt: (options.now ?? new Date()).toISOString(),
    generatedAt,
    previousVersion: live?.version ?? null,
    file: { key, sha256: sha256(body), bytes: body.length },
  });
  await backend.write(
    `${prefix}${CURRENT_KEY}`,
    Buffer.from(`${JSON.stringify(pointer, null, 2)}\n`),
    "application/json",
  );
  const keep = options.keepVersions ?? DEFAULT_KEEP_VERSIONS;
  const keys = await backend.list(`${prefix}${VERSIONS_PREFIX}`);
  const versionOf = (stored: string) =>
    stored.slice(`${prefix}${VERSIONS_PREFIX}`.length).split("/")[0]!;
  const versions = [...new Set(keys.map(versionOf))].sort();
  const doomed = new Set(
    versions
      .slice(0, Math.max(0, versions.length - keep))
      .filter(
        (old) => old !== pointer.version && old !== pointer.previousVersion,
      ),
  );
  for (const stored of keys) {
    if (doomed.has(versionOf(stored))) {
      await backend.remove(stored);
    }
  }
  return { pointer, changed: true };
}

/**
 * Writes the live version of one optional snapshot into `dataDir` (and
 * `baseDir`), checked by checksum and schema first. Returns null, touching
 * nothing, when the store has never had one.
 */
export async function pullOptionalSnapshot(options: {
  backend: SnapshotBackend;
  dataDir: string;
  name: OptionalSnapshotName;
  baseDir?: string | undefined;
}): Promise<OptionalSnapshotPointer | null> {
  const { backend, dataDir, name, baseDir } = options;
  const pointer = await readOptionalPointer(backend, name);
  if (!pointer) {
    return null;
  }
  const body = await backend.read(pointer.file.key);
  if (!body) {
    throw new Error(`Snapshot store is missing ${pointer.file.key}`);
  }
  if (sha256(body) !== pointer.file.sha256) {
    throw new Error(`Checksum mismatch for ${pointer.file.key}`);
  }
  validateOptional(name, body);
  const { file } = OPTIONAL_SNAPSHOT_FILES[name];
  writeFileAtomically(join(dataDir, file), body);
  if (baseDir) {
    writeFileAtomically(join(baseDir, file), body);
  }
  return pointer;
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
