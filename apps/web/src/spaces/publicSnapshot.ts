import "server-only";

import type { SpaceGrantV1, SpaceRecordV1 } from "./contracts";
import {
  createSpaceRepository,
  SpaceRepositoryError,
  type SpaceRepository,
} from "./repository";

import { cachedPublicRead } from "@/lib/publicReadCache";

/**
 * Committed Space records (newest first, closed included) and the grants of
 * every open Space. Publication policy still runs per read.
 */
export interface SpacePublicSnapshot {
  readonly records: readonly SpaceRecordV1[];
  readonly grants: Readonly<Record<string, readonly SpaceGrantV1[]>>;
  readonly malformedGrantSpaceIds: readonly string[];
}

type PublicSpaceReads = Pick<
  SpaceRepository,
  "get" | "getBySlug" | "list" | "listGrants"
>;

export async function loadSpacePublicSnapshot(
  repository: Pick<
    SpaceRepository,
    "list" | "listGrants"
  > = createSpaceRepository(),
): Promise<SpacePublicSnapshot> {
  const records = await repository.list({ includeClosed: true });
  const grants: Record<string, readonly SpaceGrantV1[]> = {};
  const malformed: string[] = [];
  await Promise.all(
    records
      .filter((record) => record.lifecycle !== "closed")
      .map(async (record) => {
        try {
          grants[record.id] = await repository.listGrants(record.id);
        } catch (error) {
          if (
            !(error instanceof SpaceRepositoryError) ||
            error.code !== "invalid-child"
          ) {
            throw error;
          }
          malformed.push(record.id);
        }
      }),
  );
  return { records, grants, malformedGrantSpaceIds: malformed.sort() };
}

/** Repository-shaped result: synchronous failures become rejections. */
function inMemory<T>(read: () => T): Promise<T> {
  return Promise.resolve().then(read);
}

/** Serve Space reads from a snapshot; unknown grant sets use the direct read. */
export function spaceSnapshotReads(
  snapshot: SpacePublicSnapshot,
  direct: Pick<SpaceRepository, "listGrants">,
): PublicSpaceReads {
  const malformed = new Set(snapshot.malformedGrantSpaceIds);
  return {
    get: (spaceId) =>
      inMemory(
        () => snapshot.records.find((record) => record.id === spaceId) ?? null,
      ),
    getBySlug: (slug) =>
      inMemory(() => {
        const normalized = slug.trim();
        if (!normalized) {
          return null;
        }
        return (
          snapshot.records.find((record) => record.slug === normalized) ?? null
        );
      }),
    list: (options = {}) =>
      inMemory(() => {
        const open = snapshot.records.filter(
          (space) =>
            options.includeClosed === true || space.lifecycle !== "closed",
        );
        return options.limit === undefined
          ? open
          : open.slice(0, options.limit);
      }),
    listGrants: async (spaceId) => {
      if (malformed.has(spaceId)) {
        throw new SpaceRepositoryError(
          "invalid-child",
          `Space ${spaceId} has a malformed grant`,
        );
      }
      return snapshot.grants[spaceId] ?? (await direct.listGrants(spaceId));
    },
  };
}

/**
 * Default public Space repository: one cached snapshot shared across requests
 * and invalidated by Space writes. Falls back to Firestore when the snapshot
 * cannot be built.
 */
export function createPublicSpaceRepository(
  direct: SpaceRepository = createSpaceRepository(),
): PublicSpaceReads {
  let snapshotRead: Promise<PublicSpaceReads | null> | undefined;
  const reads = () =>
    (snapshotRead ??= cachedPublicRead("spaces", () =>
      loadSpacePublicSnapshot(direct),
    ).then(
      (snapshot) => spaceSnapshotReads(snapshot, direct),
      () => null,
    ));
  return {
    get: async (spaceId) => ((await reads()) ?? direct).get(spaceId),
    getBySlug: async (slug) => ((await reads()) ?? direct).getBySlug(slug),
    list: async (options) => ((await reads()) ?? direct).list(options),
    listGrants: async (spaceId) =>
      ((await reads()) ?? direct).listGrants(spaceId),
  };
}
