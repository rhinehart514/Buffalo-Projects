import "server-only";

import { cachedPublicRead } from "@/lib/publicReadCache";
import {
  freezeOrganizationRecord,
  type OrganizationIdentityResolutionV1,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
} from "@/organizationRecord/contracts";
import {
  createOrganizationRepository,
  OrganizationRepositoryError,
  type OrganizationRepository,
} from "@/organizationRecord/repository";
import { adminPublicReadDb } from "@/services/firebaseAdmin";

/**
 * Committed Organization records, identity resolutions, and source
 * connections. Public projection policy is not applied here: it runs on every
 * read against this snapshot so the result matches a direct Firestore read.
 */
export interface OrganizationPublicSnapshot {
  readonly records: readonly OrganizationRecordV1[];
  readonly resolutions: readonly OrganizationIdentityResolutionV1[];
  readonly sources: Readonly<
    Record<string, readonly OrganizationSourceConnectionV1[]>
  >;
  readonly malformedSourceOrganizationIds: readonly string[];
}

type SnapshotSource = Pick<
  OrganizationRepository,
  | "list"
  | "listIdentityResolutions"
  | "listSourceConnections"
  | "listAllSourceConnections"
>;

async function readSourceIndex(
  repository: SnapshotSource,
  records: readonly OrganizationRecordV1[],
) {
  if (repository.listAllSourceConnections) {
    return repository.listAllSourceConnections();
  }
  const sources: Record<string, readonly OrganizationSourceConnectionV1[]> = {};
  const malformedOrganizationIds: string[] = [];
  await Promise.all(
    records.map(async (record) => {
      try {
        sources[record.id] = await repository.listSourceConnections(record.id);
      } catch (error) {
        console.warn(
          "[organizations] source connections unavailable",
          record.id,
          error,
        );
        malformedOrganizationIds.push(record.id);
      }
    }),
  );
  return { sources, malformedOrganizationIds: malformedOrganizationIds.sort() };
}

/** Three Firestore queries regardless of Organization count. */
export async function loadOrganizationPublicSnapshot(
  repository: SnapshotSource = createOrganizationRepository(),
): Promise<OrganizationPublicSnapshot> {
  const [records, resolutions] = await Promise.all([
    repository.list(),
    repository.listIdentityResolutions(),
  ]);
  const index = await readSourceIndex(repository, records);
  return {
    records,
    resolutions,
    sources: index.sources,
    malformedSourceOrganizationIds: index.malformedOrganizationIds,
  };
}

type PublicOrganizationReads = Pick<
  OrganizationRepository,
  | "get"
  | "getBySlug"
  | "list"
  | "listSourceConnections"
  | "listIdentityResolutions"
>;

/** Repository-shaped result: synchronous failures become rejections. */
function inMemory<T>(read: () => T): Promise<T> {
  return Promise.resolve().then(read);
}

/** Serve the public read interface from an in-memory snapshot. */
export function organizationSnapshotReads(
  snapshot: OrganizationPublicSnapshot,
): PublicOrganizationReads {
  const malformed = new Set(snapshot.malformedSourceOrganizationIds);
  return {
    get: (id) =>
      inMemory(() => {
        const normalized = id.trim();
        const record = snapshot.records.find((item) => item.id === normalized);
        return record ? freezeOrganizationRecord(record) : null;
      }),
    getBySlug: (slug) =>
      inMemory(() => {
        const normalized = slug.trim();
        const matches = snapshot.records.filter(
          (item) => item.slug === normalized,
        );
        if (matches.length > 1) {
          throw new OrganizationRepositoryError(
            "duplicate_slug",
            `More than one Organization uses slug ${normalized}`,
            { slug: normalized },
          );
        }
        return matches[0] ? freezeOrganizationRecord(matches[0]) : null;
      }),
    list: () => inMemory(() => snapshot.records.map(freezeOrganizationRecord)),
    listSourceConnections: (organizationId) =>
      inMemory(() => {
        const normalized = organizationId.trim();
        if (malformed.has(normalized)) {
          throw new OrganizationRepositoryError(
            "invalid_source",
            `Organization ${normalized} has a malformed source connection`,
          );
        }
        return snapshot.sources[normalized] ?? [];
      }),
    listIdentityResolutions: () => inMemory(() => snapshot.resolutions),
  };
}

/**
 * Default public Organization repository: one cached snapshot shared across
 * requests and invalidated by Organization writes. If the snapshot cannot be
 * built, each read falls back to the direct Firestore repository.
 */
export function createPublicOrganizationRepository(
  direct: OrganizationRepository = createOrganizationRepository(
    adminPublicReadDb,
  ),
): PublicOrganizationReads {
  let snapshotRead: Promise<PublicOrganizationReads | null> | undefined;
  const snapshot = () =>
    (snapshotRead ??= cachedPublicRead("organizations", () =>
      loadOrganizationPublicSnapshot(direct),
    ).then(organizationSnapshotReads, () => null));

  return {
    get: async (id) => ((await snapshot()) ?? direct).get(id),
    getBySlug: async (slug) => ((await snapshot()) ?? direct).getBySlug(slug),
    list: async () => ((await snapshot()) ?? direct).list(),
    listSourceConnections: async (organizationId) =>
      ((await snapshot()) ?? direct).listSourceConnections(organizationId),
    listIdentityResolutions: async () =>
      ((await snapshot()) ?? direct).listIdentityResolutions(),
  };
}
