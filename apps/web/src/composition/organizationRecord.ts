import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  adoptOrganizationEventRecord,
  type OrganizationEventRecord,
} from "@/events/organizationRecord";
import {
  adoptOrganizationJobRecord,
  type OrganizationJobRecord,
} from "@/jobs/organizationRecord";
import { cachedPublicRead } from "@/lib/publicReadCache";
import {
  adjustmentSchema,
  type OrganizationAdjustment,
} from "@/organizations/adjustmentContracts";
import { offeringSchema } from "@/organizations/offeringContracts";
import { isPublicOrganization } from "@/organizations/policy";
import { postedJobs } from "@/organizations/postedJobs";
import {
  offeringDeadlinePassed,
  publishedOffering,
} from "@/organizations/publishedOfferings";
import { organizationFromSnapshot } from "@/organizations/repository";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { organizationIdentity } from "@/publicData/identity";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";

/**
 * Where what Organizations say about jobs and events meets the two indexes.
 *
 * Organizations owns Offerings and Adjustments; Jobs and Events own what they
 * list. They may not import each other's storage, so this is the one place
 * that reads Organizations and hands each index its own plain-input record
 * (ADR 0006: "Jobs and Events read Offerings and Adjustments by reference
 * from Organizations at read time; they never copy them into source
 * snapshots"). Every reader of either index (pages, the map, search, the
 * APIs, the exports and the MCP tools) then gets the same answer, because the
 * answer is applied where the index is read, not on each page.
 *
 * What it reads is the public part only: published, unexpired Offerings and
 * Adjustments of public Organizations. It goes through the public read cache
 * as one entry; saving an Offering or an Adjustment invalidates that entry.
 */

/** What one read of Organizations returns. Plain JSON, so the cache can hold it. */
export interface OrganizationRecordRead {
  readonly readAt: string;
  readonly organizations: readonly {
    readonly id: string;
    readonly name: string;
    readonly identityIds: readonly string[];
  }[];
  readonly offerings: readonly {
    readonly organizationId: string;
    readonly id: string;
    readonly kind: "job" | "event";
    readonly title: string;
    readonly description: string;
    readonly audience: string;
    /** Null for an older event hosted here, or a job applied to another way. */
    readonly url: string | null;
    readonly deadline: string | null;
    readonly pay: string | null;
    /** Where a job's applications go when it has no link. */
    readonly applyEmail: string | null;
    readonly applyPhone: string | null;
    readonly location: string | null;
    readonly startsAt: string | null;
    readonly endsAt: string | null;
    readonly venue: string | null;
    readonly publishedAt: string | null;
    readonly updatedAt: string;
    /** A job no longer open: its team said so, or never answered for it. */
    readonly off: {
      readonly at: string;
      readonly why: "filled" | "unanswered";
    } | null;
  }[];
  readonly adjustments: readonly OrganizationAdjustment[];
}

export const EMPTY_ORGANIZATION_RECORD_READ: OrganizationRecordRead = {
  readAt: "1970-01-01T00:00:00.000Z",
  organizations: [],
  offerings: [],
  adjustments: [],
};

/** `organizationsV2/{id}/{collection}/{doc}` gives the Organization's id. */
function ownerOf(path: string, collection: string): string | null {
  const [root, id, name, doc, ...rest] = path.split("/");
  return root === ORGANIZATIONS_COLLECTION &&
    id &&
    name === collection &&
    doc &&
    rest.length === 0
    ? id
    : null;
}

/**
 * Read every public Organization's published Offerings and Adjustments. The
 * Organization owning a document is taken from where it is stored, never from
 * a field in it.
 */
export async function readOrganizationRecord(
  db: Firestore,
  now: Date = new Date(),
): Promise<OrganizationRecordRead> {
  const [offeringDocs, adjustmentDocs] = await Promise.all([
    db.collectionGroup("offerings").get(),
    db.collectionGroup("adjustments").get(),
  ]);
  const adjustments = adjustmentDocs.docs.flatMap((doc) => {
    const owner = ownerOf(doc.ref.path, "adjustments");
    const parsed = adjustmentSchema.safeParse(doc.data());
    return owner && parsed.success && parsed.data.organizationId === owner
      ? [parsed.data]
      : [];
  });
  const offerings = offeringDocs.docs.flatMap((doc) => {
    const owner = ownerOf(doc.ref.path, "offerings");
    const parsed = offeringSchema.safeParse(doc.data());
    if (!owner || !parsed.success || parsed.data.organizationId !== owner) {
      return [];
    }
    const published = publishedOffering(parsed.data);
    if (
      !published ||
      (published.kind !== "job" && published.kind !== "event") ||
      offeringDeadlinePassed(published, now.getTime())
    ) {
      return [];
    }
    const standing = postedJobs(
      owner,
      [parsed.data],
      adjustments.filter((entry) => entry.organizationId === owner),
      now.getTime(),
    )[0]?.standing;
    const off =
      standing?.state === "filled"
        ? { at: standing.at, why: "filled" as const }
        : standing?.state === "down"
          ? { at: standing.at, why: "unanswered" as const }
          : null;
    return [{ owner, kind: published.kind, published, off }];
  });

  const owners = [
    ...new Set([
      ...offerings.map((entry) => entry.owner),
      ...adjustments.map((entry) => entry.organizationId),
    ]),
  ];
  const organizations = (
    await Promise.all(
      owners.map(async (id) => {
        try {
          return organizationFromSnapshot(
            await db.collection(ORGANIZATIONS_COLLECTION).doc(id).get(),
          );
        } catch {
          // One malformed Organization must not take the others' say with it.
          return null;
        }
      }),
    )
  ).flatMap((organization) =>
    organization && isPublicOrganization(organization) ? [organization] : [],
  );
  const publicIds = new Set(organizations.map(({ id }) => id));

  return {
    readAt: now.toISOString(),
    organizations: organizations.map((organization) => ({
      id: organization.id,
      name: organization.displayName,
      identityIds: [
        ...new Set(
          [organization.displayName, ...organization.aliases].map(
            (name) => organizationIdentity(name).id,
          ),
        ),
      ],
    })),
    offerings: offerings
      .filter(({ owner }) => publicIds.has(owner))
      .map(({ owner, kind, published, off }) => ({
        organizationId: owner,
        id: published.id,
        kind,
        title: published.title,
        description: published.description,
        audience: published.audience,
        url: published.url,
        deadline: published.deadline,
        pay: published.pay ?? null,
        applyEmail: published.applyEmail ?? null,
        applyPhone: published.applyPhone ?? null,
        location: published.location ?? null,
        startsAt: published.startsAt ?? null,
        endsAt: published.endsAt ?? null,
        venue: published.venue ?? null,
        publishedAt: published.publishedAt,
        updatedAt: published.updatedAt,
        off,
      })),
    adjustments: adjustments.filter(({ organizationId }) =>
      publicIds.has(organizationId),
    ),
  };
}

/** The part of a read that Jobs applies. */
export function organizationJobRecord(
  read: OrganizationRecordRead,
): OrganizationJobRecord {
  return {
    readAt: read.readAt,
    organizations: read.organizations,
    postings: read.offerings.flatMap((offering) =>
      offering.kind === "job" &&
      (offering.url || offering.applyEmail || offering.applyPhone)
        ? [
            {
              organizationId: offering.organizationId,
              offeringId: offering.id,
              title: offering.title,
              description: offering.description,
              url: offering.url,
              deadline: offering.deadline,
              pay: offering.pay,
              applyEmail: offering.applyEmail,
              applyPhone: offering.applyPhone,
              location: offering.location,
              publishedAt: offering.publishedAt,
              updatedAt: offering.updatedAt,
              off: offering.off,
            },
          ]
        : [],
    ),
    adjustments: read.adjustments.flatMap((adjustment) =>
      adjustment.recordType === "jobs.opening"
        ? [
            {
              organizationId: adjustment.organizationId,
              recordId: adjustment.recordId,
              closed: adjustment.closed,
              pay: adjustment.pay,
              location: adjustment.location,
              note: adjustment.note,
              updatedAt: adjustment.updatedAt,
            },
          ]
        : [],
    ),
  };
}

/**
 * The part of a read that Events applies. An Adjustment's pay means nothing
 * for an event, so it is not carried.
 */
export function organizationEventRecord(
  read: OrganizationRecordRead,
): OrganizationEventRecord {
  return {
    readAt: read.readAt,
    organizations: read.organizations,
    postings: read.offerings.flatMap((offering) =>
      offering.kind === "event" && offering.startsAt
        ? [
            {
              organizationId: offering.organizationId,
              offeringId: offering.id,
              name: offering.title,
              description: offering.description,
              audience: offering.audience,
              url: offering.url,
              startsAt: offering.startsAt,
              endsAt: offering.endsAt,
              venue: offering.venue,
              updatedAt: offering.updatedAt,
            },
          ]
        : [],
    ),
    adjustments: read.adjustments.flatMap((adjustment) =>
      adjustment.recordType === "events.event"
        ? [
            {
              organizationId: adjustment.organizationId,
              recordId: adjustment.recordId,
              closed: adjustment.closed,
              location: adjustment.location,
              note: adjustment.note,
              updatedAt: adjustment.updatedAt,
            },
          ]
        : [],
    ),
  };
}

let adoptedReadAt: string | null = null;

/**
 * Hand one read to both indexes. A read already handed over is skipped, so an
 * unchanged cache entry costs the indexes nothing (they rebuild what they list
 * only when what Organizations said has changed).
 */
export function adoptOrganizationRecord(read: OrganizationRecordRead): void {
  if (read.readAt === adoptedReadAt) {
    return;
  }
  adoptedReadAt = read.readAt;
  adoptOrganizationJobRecord(organizationJobRecord(read));
  adoptOrganizationEventRecord(organizationEventRecord(read));
}

export function resetOrganizationRecordForTests(): void {
  adoptedReadAt = null;
}

/**
 * Load what Organizations say (through the public read cache) and hand it to
 * the jobs and events indexes. Without Firestore (local snapshots, tests) it
 * adopts nothing, so both indexes read exactly their sources.
 */
export async function loadOrganizationRecord(): Promise<void> {
  if (!isFirebaseAdminConfigured()) {
    adoptOrganizationRecord(EMPTY_ORGANIZATION_RECORD_READ);
    return;
  }
  adoptOrganizationRecord(
    await cachedPublicRead("organizationRecord", () =>
      readOrganizationRecord(adminDb),
    ),
  );
}
