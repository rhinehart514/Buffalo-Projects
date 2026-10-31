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
  spaces: "public-read-model:spaces",
  cohortSessions: "public-read-model:cohort-sessions",
} as const;

export type PublicReadModelPart = keyof typeof PUBLIC_READ_MODEL_TAGS;

/** Safety net when a write path misses invalidation. */
const PUBLIC_READ_MODEL_REVALIDATE_SECONDS = 300;

/** How long concurrent cold reads in one instance share a single load. */
const INFLIGHT_SHARE_MS = 10_000;

const sharedLoad = createSharedLoads<PublicReadModelPart>(INFLIGHT_SHARE_MS);

function isMissingCacheContext(error: Error): boolean {
  return /incrementalCache missing|static generation store missing/u.test(
    error.message,
  );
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
    unstable_cache(load, [tag, "v1"], {
      tags: [tag],
      revalidate: PUBLIC_READ_MODEL_REVALIDATE_SECONDS,
    })(),
  );
  try {
    return await read;
  } catch (error) {
    if (error instanceof Error && isMissingCacheContext(error)) {
      return load();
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
      revalidateTag(PUBLIC_READ_MODEL_TAGS[part]);
    } catch {
      // Unit tests and scripts have no Next cache context.
    }
  }
}
