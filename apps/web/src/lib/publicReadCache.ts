import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

import { createSharedLoads } from "./sharedLoad";

/**
 * Shared public read model for Organizations, Spaces, and published Cohort
 * sessions. Each entry caches committed source records only; publication
 * policy, deadlines, and time-dependent checks still run on every read.
 */
export const PUBLIC_READ_MODEL_TAGS = {
  organizations: "public-read-model:organizations",
  /** What Organizations say about jobs and events; read by the jobs and events indexes. */
  organizationRecord: "public-read-model:organization-record",
  spaces: "public-read-model:spaces",
  cohortSessions: "public-read-model:cohort-sessions",
} as const;

export type PublicReadModelPart = keyof typeof PUBLIC_READ_MODEL_TAGS;

/**
 * Safety net when a write path misses invalidation. Writes invalidate by tag,
 * so this only bounds a missed invalidation. Next gives a page the shortest
 * revalidate of anything it reads, so this must not undercut the pages that
 * read it: at 300s the hourly pages (/, /jobs, /events) regenerated every five
 * minutes. Every job page, cached for a day, reads the Organization directory
 * and what Organizations say about jobs, so both get a day. A write
 * invalidates them at once on the instance that saved it; other instances and
 * the CDN catch up within a day.
 */
const PUBLIC_READ_MODEL_REVALIDATE_SECONDS: Record<
  PublicReadModelPart,
  number
> = {
  organizations: 86_400,
  organizationRecord: 86_400,
  spaces: 3600,
  cohortSessions: 3600,
};

/** How long concurrent cold reads in one instance share a single load. */
const INFLIGHT_SHARE_MS = 10_000;

const sharedLoad = createSharedLoads<PublicReadModelPart>(INFLIGHT_SHARE_MS);

/** Next's data cache is absent outside a request (scripts, tests, build workers). */
export function isMissingCacheContext(error: Error): boolean {
  return /incrementalCache missing|static generation store missing/u.test(
    error.message,
  );
}

/** Connection drops seen on Firestore REST reads (EPIPE, resets, hang-ups). */
const TRANSIENT_NETWORK =
  /EPIPE|ECONNRESET|ETIMEDOUT|socket hang up|socket disconnected/u;

export function isTransientNetworkError(error: Error): boolean {
  const code = "code" in error ? String(error.code) : "";
  return TRANSIENT_NETWORK.test(code) || TRANSIENT_NETWORK.test(error.message);
}

/** One retry for a dropped connection; any other failure surfaces at once. */
export async function retryTransient<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof Error) || !isTransientNetworkError(error)) {
      throw error;
    }
    return load();
  }
}

/**
 * Read a JSON-serializable snapshot through Next's data cache. Outside a Next
 * runtime (unit tests, scripts) the loader runs directly.
 */
export async function cachedPublicRead<T>(
  part: PublicReadModelPart,
  load: () => Promise<T>,
): Promise<T> {
  const tag = PUBLIC_READ_MODEL_TAGS[part];
  // Concurrent cold reads in one instance share a single Firestore load.
  const read = sharedLoad(part, () =>
    unstable_cache(() => retryTransient(load), [tag, "v1"], {
      tags: [tag],
      revalidate: PUBLIC_READ_MODEL_REVALIDATE_SECONDS[part],
    })(),
  );
  try {
    return await read;
  } catch (error) {
    if (error instanceof Error && isMissingCacheContext(error)) {
      return retryTransient(load);
    }
    throw error;
  }
}

/** Best-effort invalidation after a committed write. */
export function invalidatePublicReadModel(
  ...parts: readonly PublicReadModelPart[]
): void {
  const selected = parts.length
    ? parts
    : (Object.keys(PUBLIC_READ_MODEL_TAGS) as PublicReadModelPart[]);
  for (const part of selected) {
    try {
      revalidateTag(PUBLIC_READ_MODEL_TAGS[part], { expire: 0 });
    } catch (error) {
      if (!(error instanceof Error) || !isMissingCacheContext(error)) {
        console.error(
          "[public-read-cache] invalidation failed",
          part,
          error instanceof Error ? error.name : "UnknownError",
        );
      }
    }
  }
}
