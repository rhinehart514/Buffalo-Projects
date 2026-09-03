import "server-only";

import type { QueryDocumentSnapshot } from "firebase-admin/firestore";

import { managedResourceHref } from "@/lib/managedResourceRoutes";
import { adminDb } from "@/services/firebaseAdmin";

export type ManagedResourceType = "organization" | "space" | "cohort";

export interface ManagedResourceSummary {
  readonly type: ManagedResourceType;
  readonly id: string;
  readonly slug: string | null;
  readonly name: string;
  readonly role: string;
  readonly lifecycle: string;
  readonly href: string;
  readonly permissions: readonly string[];
  readonly canManage: boolean;
}

export interface ManagedResourceDetail {
  readonly summary: ManagedResourceSummary;
  readonly resource: Readonly<Record<string, unknown>>;
}

interface GrantCandidate {
  readonly type: ManagedResourceType;
  readonly id: string;
  readonly grantId: string;
  readonly role: string;
  readonly status: string;
  readonly effectiveAt: string | null;
  readonly expiresAt: string | null;
}

const RESOURCE_COLLECTIONS: Readonly<Record<string, ManagedResourceType>> = {
  organizationsV2: "organization",
  spacesV2: "space",
  cohortsV2: "cohort",
};

const ROLE_PERMISSIONS: Readonly<
  Record<ManagedResourceType, Readonly<Record<string, readonly string[]>>>
> = {
  organization: {
    owner: [
      "read",
      "edit-authored-fields",
      "connect-source",
      "publish",
      "manage-grants",
      "withdraw",
      "export",
    ],
    steward: ["read", "edit-authored-fields", "connect-source", "publish"],
  },
  space: {
    owner: [
      "read",
      "edit",
      "publish",
      "manage-grants",
      "manage-requests",
      "export",
      "withdraw",
    ],
    manager: ["read", "edit", "publish", "manage-requests", "export"],
    service: ["read"],
  },
  cohort: {
    convener: [
      "read-private",
      "manage-participants",
      "manage-invitations",
      "manage-meetings",
      "request-space",
      "cancel-space-request",
      "close",
      "export-own",
      "export-full",
    ],
    facilitator: ["read-private", "manage-meetings", "export-own"],
    participant: [
      "read-private",
      "manage-own-participation",
      "leave",
      "export-own",
    ],
  },
};

function canManage(type: ManagedResourceType, role: string): boolean {
  return type === "organization"
    ? role === "owner" || role === "steward"
    : type === "space"
      ? role === "owner" || role === "manager"
      : role === "convener" || role === "facilitator";
}

function stringValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return null;
}

function dateValue(value: unknown): string | null {
  const string = stringValue(value);
  if (string) {
    return string;
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    const date = (value as { toDate: () => Date }).toDate();
    return date instanceof Date && Number.isFinite(date.getTime())
      ? date.toISOString()
      : null;
  }
  return null;
}

function isActiveGrant(candidate: GrantCandidate, now = Date.now()): boolean {
  if (candidate.status !== "active") {
    return false;
  }
  if (candidate.effectiveAt && Date.parse(candidate.effectiveAt) > now) {
    return false;
  }
  return !candidate.expiresAt || Date.parse(candidate.expiresAt) > now;
}

function grantFromSnapshot(
  snapshot: QueryDocumentSnapshot,
  subjectId: string,
): GrantCandidate | null {
  const segments = snapshot.ref.path.split("/");
  const type = RESOURCE_COLLECTIONS[segments[0] ?? ""];
  const id = segments[1];
  if (!type || !id || segments[2] !== "grants") {
    return null;
  }
  const data = snapshot.data() as Record<string, unknown>;
  if (data["subjectId"] !== subjectId) {
    return null;
  }
  const storedId =
    type === "organization"
      ? data["organizationId"]
      : type === "space"
        ? data["spaceId"]
        : data["resourceId"];
  const role = stringValue(data["role"]);
  const status = stringValue(data["status"]);
  if (storedId !== id || !role || !status) {
    return null;
  }
  return {
    type,
    id,
    grantId: snapshot.id,
    role,
    status,
    effectiveAt: dateValue(data["effectiveAt"]),
    expiresAt: dateValue(data["expiresAt"]),
  };
}

async function grantCandidates(subjectId: string): Promise<GrantCandidate[]> {
  const snapshot = await adminDb
    .collectionGroup("grants")
    .where("subjectId", "==", subjectId)
    .get();
  const now = Date.now();
  const byResource = new Map<string, GrantCandidate>();
  for (const document of snapshot.docs) {
    const candidate = grantFromSnapshot(document, subjectId);
    if (!candidate || !isActiveGrant(candidate, now)) {
      continue;
    }
    const key = `${candidate.type}:${candidate.id}`;
    const previous = byResource.get(key);
    // Multiple active grants for one resource are invalid but possible while
    // migrating. Keep the first deterministic document and never broaden
    // access by merging roles.
    if (!previous || candidate.grantId < previous.grantId) {
      byResource.set(key, candidate);
    }
  }
  return [...byResource.values()].sort((left, right) =>
    `${left.type}:${left.id}`.localeCompare(`${right.type}:${right.id}`),
  );
}

function summaryFromRecord(
  candidate: GrantCandidate,
  record: Record<string, unknown>,
): ManagedResourceSummary | null {
  const name = stringValue(record["displayName"] ?? record["name"]);
  if (!name) {
    return null;
  }
  const lifecycle = stringValue(record["lifecycle"]);
  if (!lifecycle) {
    return null;
  }
  const slug = stringValue(record["slug"]);
  const permissions = ROLE_PERMISSIONS[candidate.type][candidate.role] ?? [];
  return {
    type: candidate.type,
    id: candidate.id,
    slug,
    name,
    role: candidate.role,
    lifecycle,
    href: managedResourceHref(candidate.type, candidate.id),
    permissions,
    canManage: canManage(candidate.type, candidate.role),
  };
}

async function recordForCandidate(
  candidate: GrantCandidate,
): Promise<Record<string, unknown> | null> {
  const collection = Object.entries(RESOURCE_COLLECTIONS).find(
    ([, type]) => type === candidate.type,
  )?.[0];
  if (!collection) {
    return null;
  }
  const snapshot = await adminDb.collection(collection).doc(candidate.id).get();
  if (!snapshot.exists) {
    return null;
  }
  const data = snapshot.data();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  return { ...data, id: snapshot.id };
}

function publicManagementRecord(
  record: Record<string, unknown>,
): Readonly<Record<string, unknown>> {
  // Management can see the resource's authored fields, but the grant itself
  // is represented by the role summary. Never echo subject ids, token hashes,
  // invitation addresses, or revision/audit child records from this route.
  const privateKeys = new Set([
    "subjectId",
    "issuerId",
    "issuerSubjectId",
    "tokenHash",
    "invitedAddress",
    "acceptedSubjectId",
  ]);
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !privateKeys.has(key)),
  );
}

export async function listManagedResources(
  subjectId: string,
): Promise<readonly ManagedResourceSummary[]> {
  const normalizedSubjectId = subjectId.trim();
  if (!normalizedSubjectId) {
    return [];
  }
  const candidates = await grantCandidates(normalizedSubjectId);
  const summaries = await Promise.all(
    candidates.map(async (candidate) => {
      const record = await recordForCandidate(candidate);
      return record ? summaryFromRecord(candidate, record) : null;
    }),
  );
  return summaries
    .filter((summary): summary is ManagedResourceSummary => summary !== null)
    .sort((left, right) => {
      if (left.canManage !== right.canManage) {
        return left.canManage ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });
}

export async function getManagedResource(
  subjectId: string,
  type: ManagedResourceType,
  id: string,
): Promise<ManagedResourceDetail | null> {
  const candidate = (await grantCandidates(subjectId)).find(
    (item) => item.type === type && item.id === id.trim(),
  );
  if (!candidate) {
    return null;
  }
  const record = await recordForCandidate(candidate);
  if (!record) {
    return null;
  }
  const summary = summaryFromRecord(candidate, record);
  if (!summary) {
    return null;
  }
  return {
    summary,
    resource: publicManagementRecord(record),
  };
}
