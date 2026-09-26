import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { organizationIdentity } from "@/publicData/identity";

export const JOB_ORGANIZATION_CATALOG_VERSION = 1 as const;

export interface JobOrganizationRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  firstSeenAt: string;
  lastSeenAt: string;
  activeOpeningCount: number;
  sourceIds: readonly string[];
  observedLocations: readonly string[];
}

export interface JobOrganizationCatalog {
  schemaVersion: typeof JOB_ORGANIZATION_CATALOG_VERSION;
  generatedAt: string;
  organizations: readonly JobOrganizationRecord[];
}

export function jobOrganizationId(name: string, sourceId: string): string {
  return organizationIdentity(name, { sourceId }).id;
}

function employerName(job: PublishedJob): string | null {
  return job.employer?.trim() || null;
}

function observedLocation(job: PublishedJob): string | null {
  return (job.location.display ?? job.location.original)?.trim() || null;
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

/**
 * Upserts the durable organization catalog from replaceable opening records.
 * Organizations remain known when their current opening count returns to zero.
 */
export function buildJobOrganizationCatalog(
  previous: JobOrganizationCatalog | null,
  jobs: readonly PublishedJob[],
  generatedAt: string,
): JobOrganizationCatalog {
  const records = new Map(
    (previous?.organizations ?? []).map((organization) => [
      organization.id,
      { ...organization, activeOpeningCount: 0 },
    ]),
  );
  const activeById = new Map<string, PublishedJob[]>();
  // The durable catalog may predate the current source-scoped ID format.
  // Preserve a uniquely established name/source identity; never join names
  // across sources or choose between conflicting prior identities.
  const previousIdentities = new Map<string, string | null>();
  const identityKey = (name: string, sourceId: string) =>
    JSON.stringify([sourceId, name.trim().toLocaleLowerCase()]);
  for (const record of previous?.organizations ?? []) {
    for (const sourceId of record.sourceIds) {
      for (const name of [record.name, ...record.aliases]) {
        const key = identityKey(name, sourceId);
        const existing = previousIdentities.get(key);
        previousIdentities.set(
          key,
          existing === undefined || existing === record.id ? record.id : null,
        );
      }
    }
  }

  for (const job of jobs) {
    const name = employerName(job);
    if (!name) {
      throw new Error(
        `Job ${job.id ?? job.externalId ?? "unknown"} does not identify a hiring organization`,
      );
    }
    const id =
      previousIdentities.get(identityKey(name, job.sourceId)) ??
      jobOrganizationId(name, job.sourceId);
    const active = activeById.get(id);
    if (active) {
      active.push(job);
    } else {
      activeById.set(id, [job]);
    }
  }

  for (const [id, openings] of activeById) {
    const names = uniqueSorted(
      openings
        .map(employerName)
        .filter((name): name is string => Boolean(name)),
    );
    const existing = records.get(id);
    const name = existing?.name ?? names[0]!;
    records.set(id, {
      id,
      name,
      aliases: uniqueSorted(
        [...(existing?.aliases ?? []), ...names].filter(
          (alias) => alias !== name,
        ),
      ),
      firstSeenAt: existing?.firstSeenAt ?? generatedAt,
      lastSeenAt: generatedAt,
      activeOpeningCount: openings.length,
      sourceIds: uniqueSorted([
        ...(existing?.sourceIds ?? []),
        ...openings.map((job) => job.sourceId),
      ]),
      observedLocations: uniqueSorted([
        ...(existing?.observedLocations ?? []),
        ...openings
          .map(observedLocation)
          .filter((location): location is string => Boolean(location)),
      ]).slice(0, 40),
    });
  }

  return {
    schemaVersion: JOB_ORGANIZATION_CATALOG_VERSION,
    generatedAt,
    organizations: [...records.values()].sort((left, right) =>
      left.name.localeCompare(right.name),
    ),
  };
}
