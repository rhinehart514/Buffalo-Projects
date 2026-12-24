import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  adjustmentSchema,
  type OrganizationAdjustment,
} from "./adjustmentContracts";
import { offeringSchema } from "./offeringContracts";
import { isPublicOrganization } from "./policy";
import { postedJobs } from "./postedJobs";
import {
  offeringDeadlinePassed,
  publishedOffering,
} from "./publishedOfferings";
import { organizationFromSnapshot } from "./repository";
import { ORGANIZATIONS_COLLECTION } from "./storagePaths";

import { cachedPublicRead } from "@/lib/publicReadCache";
import { organizationIdentity } from "@/publicData/identity";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";

/**
 * What Organizations say about jobs and events: the public part of their
 * record (published, unexpired Offerings and the Adjustments they made), read
 * once and held for this instance. Jobs and Events apply it where their own
 * index is read (ADR 0006), so pages, the map, search, the APIs, the exports
 * and the MCP tools all give the same answer.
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

/** How long this instance keeps what it loaded before asking the cache again. */
export const ORGANIZATION_RECORD_WINDOW_MS = 60_000;
/** After a failed load, try again soon; the previous record keeps serving. */
const RETRY_AFTER_FAILURE_MS = 10_000;

let current: OrganizationRecordRead = EMPTY_ORGANIZATION_RECORD_READ;
let freshUntil = 0;
let inflight: Promise<void> | null = null;

/** What Organizations say, as this instance last loaded it. */
export function currentOrganizationRecord(): OrganizationRecordRead {
  return current;
}

/**
 * Serve `next` from now on. The same read again changes nothing, so the jobs
 * and events indexes rebuild only when what Organizations said has changed.
 */
export function adoptOrganizationRecord(next: OrganizationRecordRead): void {
  if (next.readAt !== current.readAt) {
    current = next;
  }
}

/** Without Firestore (local snapshots, tests) nothing is said. */
async function loadOrganizationRecord(): Promise<void> {
  adoptOrganizationRecord(
    isFirebaseAdminConfigured()
      ? await cachedPublicRead("organizationRecord", () =>
          readOrganizationRecord(adminDb),
        )
      : EMPTY_ORGANIZATION_RECORD_READ,
  );
}

/**
 * Loads what Organizations say when the window has passed, and returns at
 * once inside it. Saving an Offering or an Adjustment invalidates the public
 * read cache this goes through, so a quiet site costs one cached read a
 * minute per instance.
 */
export async function ensureOrganizationRecord(
  now: number = Date.now(),
  load: () => Promise<void> = loadOrganizationRecord,
): Promise<void> {
  if (now < freshUntil) {
    return;
  }
  inflight ??= (async () => {
    try {
      await load();
      freshUntil = Date.now() + ORGANIZATION_RECORD_WINDOW_MS;
    } catch (error) {
      freshUntil = Date.now() + RETRY_AFTER_FAILURE_MS;
      console.error(
        "[organization-record] load failed; serving the last record",
        error instanceof Error ? error.name : "UnknownError",
      );
    } finally {
      inflight = null;
    }
  })();
  await inflight;
}

/**
 * The instance that saved an Offering or an Adjustment reads it on its next
 * request instead of at the end of the window, so the team that posted an
 * event can open its page at once. Other instances catch up within the window.
 */
export function expireOrganizationRecordWindow(): void {
  freshUntil = 0;
}

export function resetOrganizationRecordForTests(): void {
  current = EMPTY_ORGANIZATION_RECORD_READ;
  freshUntil = 0;
  inflight = null;
}
