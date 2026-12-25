import { z } from "zod";

import type { BundledSnapshot } from "./bundledSnapshots";

/** Keys below the store prefix. */
export const CURRENT_KEY = "current.json";
const DEFAULT_STORE_PREFIX = "public-data/snapshots/";

const StoredFileSchema = z.strictObject({
  key: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  bytes: z.number().int().nonnegative(),
});

/**
 * The snapshots published together as one version. The others in
 * `snapshotFiles.json` are built from these or have a pointer of their own.
 */
const VERSIONED_SNAPSHOTS = [
  "jobs",
  "descriptions",
  "events",
  "firstSeen",
  "jobHistory",
] as const satisfies readonly BundledSnapshot[];

/** `current.json`: the live version and a checksum for every file in it. */
export const SnapshotPointerSchema = z.strictObject({
  schemaVersion: z.literal(1),
  version: z.string().min(1),
  runId: z.string().min(1),
  publishedAt: z.iso.datetime(),
  jobsGeneratedAt: z.iso.datetime(),
  eventsGeneratedAt: z.iso.datetime(),
  previousVersion: z.string().nullable(),
  files: z.record(z.enum(VERSIONED_SNAPSHOTS), StoredFileSchema),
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
  | {
      kind: "storage";
      bucket: string;
      prefix: string;
      credentials: string | null;
    };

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
  // Null means the runtime's own service account (FIREBASE_ADMIN_ADC=1).
  const runtimeIdentity = env["FIREBASE_ADMIN_ADC"] === "1";
  const credentials = env["FIREBASE_SERVICE_ACCOUNT_BASE64"]?.trim() || null;
  const missing = [
    bucket ? null : "SNAPSHOT_BUCKET or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    credentials || runtimeIdentity ? null : "FIREBASE_SERVICE_ACCOUNT_BASE64",
  ].filter(Boolean);
  if (!bucket || missing.length > 0) {
    throw new Error(`SNAPSHOT_SOURCE=storage needs ${missing.join(" and ")}`);
  }
  const prefix = env["SNAPSHOT_PREFIX"]?.trim() || DEFAULT_STORE_PREFIX;
  return {
    kind: "storage",
    bucket,
    prefix: prefix.endsWith("/") ? prefix : `${prefix}/`,
    credentials: runtimeIdentity ? null : credentials,
  };
}

export async function readPointer(
  backend: SnapshotBackend,
): Promise<SnapshotPointer | null> {
  const body = await backend.read(CURRENT_KEY);
  return body
    ? SnapshotPointerSchema.parse(JSON.parse(body.toString("utf8")))
    : null;
}
