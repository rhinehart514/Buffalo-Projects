import "server-only";

import type {
  Firestore,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";

import { managedResourceHref } from "@/lib/managedResourceRoutes";
import {
  parseOrganizationGrant,
  parseOrganizationRecord,
  type OrganizationGrantV1,
} from "@/organizations/contracts";
import {
  authorizeOrganizationOperation,
  isOrganizationGrantActive,
  type OrganizationOperation,
} from "@/organizations/policy";
import { adminDb } from "@/services/firebaseAdmin";
import {
  isPersonManagedGrant,
  type NetworkManagedResourceType,
} from "@/services/networkManagementPolicy";
import { parseSpaceRecord } from "@/spaces/contracts";

export type ManagedResourceType = NetworkManagedResourceType;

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

interface GrantCandidate {
  readonly type: ManagedResourceType;
  readonly id: string;
  readonly grantId: string;
  readonly role: string;
  readonly status: string;
  readonly effectiveAt: string | null;
  readonly expiresAt: string | null;
  readonly organizationGrant?: OrganizationGrantV1;
}

const RESOURCE_COLLECTIONS: Readonly<Record<string, ManagedResourceType>> = {
  organizationsV2: "organization",
  spacesV2: "space",
  cohortsV2: "cohort",
};

const ORGANIZATION_DISCOVERY_OPERATIONS: readonly OrganizationOperation[] = [
  "read",
  "edit-authored-fields",
  "connect-source",
  "publish",
  "manage-grants",
  "withdraw",
  "export",
];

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
    viewer: ["read"],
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
  if (candidate.organizationGrant) {
    return isOrganizationGrantActive(
      candidate.organizationGrant,
      new Date(now),
    );
  }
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
  if (
    !isPersonManagedGrant(type, {
      subjectKind: stringValue(data["subjectKind"]),
      subjectType: stringValue(data["subjectType"]),
    })
  ) {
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
  let organizationGrant: OrganizationGrantV1 | undefined;
  if (type === "organization") {
    try {
      organizationGrant = parseOrganizationGrant({ ...data, id: snapshot.id });
    } catch {
      return null;
    }
  }
  return {
    type,
    id,
    grantId: snapshot.id,
    role,
    status,
    effectiveAt: dateValue(data["effectiveAt"]),
    expiresAt: dateValue(data["expiresAt"]),
    organizationGrant,
  };
}

async function grantCandidates(
  subjectId: string,
  db: Firestore,
): Promise<GrantCandidate[]> {
  const snapshot = await db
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
    if (previous?.organizationGrant && candidate.organizationGrant) {
      // Historic claim/invitation duplicates use the same authority as commands.
      const decision = authorizeOrganizationOperation({
        actor: { subjectId, kind: "person" },
        organizationId: candidate.id,
        grants: [previous.organizationGrant, candidate.organizationGrant],
        operation: "read",
        now: new Date(now),
      });
      if (decision.allowed && decision.grant?.id === candidate.grantId) {
        byResource.set(key, candidate);
      }
    } else if (!previous || candidate.grantId < previous.grantId) {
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
  const grant = candidate.organizationGrant;
  const organizationAllows = (operation: OrganizationOperation) =>
    grant
      ? authorizeOrganizationOperation({
          actor: { subjectId: grant.subjectId, kind: "person" },
          organizationId: candidate.id,
          grants: [grant],
          operation,
        }).allowed
      : false;
  const permissions = grant
    ? ORGANIZATION_DISCOVERY_OPERATIONS.filter(organizationAllows)
    : (ROLE_PERMISSIONS[candidate.type][candidate.role] ?? []);
  return {
    type: candidate.type,
    id: candidate.id,
    slug,
    name,
    role: candidate.role,
    lifecycle,
    href: managedResourceHref(candidate.type, candidate.id),
    permissions,
    canManage: grant
      ? organizationAllows("edit-authored-fields")
      : canManage(candidate.type, candidate.role),
  };
}

async function recordForCandidate(
  candidate: GrantCandidate,
  db: Firestore,
): Promise<Record<string, unknown> | null> {
  const collection = Object.entries(RESOURCE_COLLECTIONS).find(
    ([, type]) => type === candidate.type,
  )?.[0];
  if (!collection) {
    return null;
  }
  const snapshot = await db.collection(collection).doc(candidate.id).get();
  if (!snapshot.exists) {
    return null;
  }
  const data = snapshot.data();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  return { ...data, id: snapshot.id };
}

async function operatorConfirmationSummaries(
  candidates: readonly GrantCandidate[],
  current: readonly ManagedResourceSummary[],
  db: Firestore,
): Promise<readonly ManagedResourceSummary[]> {
  const operatorOrganizationIds = new Set<string>();
  const organizationCandidates = candidates.filter(
    (candidate) =>
      candidate.type === "organization" &&
      (candidate.role === "owner" || candidate.role === "steward"),
  );
  for (const candidate of organizationCandidates) {
    const raw = await recordForCandidate(candidate, db);
    if (!raw) {
      continue;
    }
    try {
      const organization = parseOrganizationRecord(raw);
      if (
        organization.lifecycle === "active" &&
        organization.identityState !== "contested" &&
        organization.stewardship === "stewarded"
      ) {
        operatorOrganizationIds.add(organization.id);
      }
    } catch {
      // Malformed Organization records never bootstrap Space authority.
    }
  }
  if (operatorOrganizationIds.size === 0) {
    return [];
  }

  const existingSpaceIds = new Set(
    current
      .filter((resource) => resource.type === "space")
      .map((resource) => resource.id),
  );
  const snapshot = await db.collection("spacesV2").get();
  return snapshot.docs.flatMap((document) => {
    if (existingSpaceIds.has(document.id)) {
      return [];
    }
    try {
      const space = parseSpaceRecord({ ...document.data(), id: document.id });
      if (space.lifecycle !== "draft") {
        return [];
      }
      const operatorOrganizationId = space.operatorOrganizationIds.find(
        (organizationId) => operatorOrganizationIds.has(organizationId),
      );
      const alreadyAccepted = (space.operatorAcceptances ?? []).some(
        (acceptance) => acceptance.organizationId === operatorOrganizationId,
      );
      if (!operatorOrganizationId || alreadyAccepted) {
        return [];
      }
      return [
        {
          type: "space" as const,
          id: space.id,
          slug: space.slug,
          name: space.displayName,
          role: "operator steward",
          lifecycle: space.lifecycle,
          href: managedResourceHref("space", space.id),
          permissions: ["read-proposed", "confirm-operator"],
          canManage: true,
        },
      ];
    } catch {
      return [];
    }
  });
}

export async function listManagedResources(
  subjectId: string,
  dependencies: { readonly db?: Firestore } = {},
): Promise<readonly ManagedResourceSummary[]> {
  const normalizedSubjectId = subjectId.trim();
  if (!normalizedSubjectId) {
    return [];
  }
  const db = dependencies.db ?? adminDb;
  const candidates = await grantCandidates(normalizedSubjectId, db);
  const summaries = await Promise.all(
    candidates.map(async (candidate) => {
      const record = await recordForCandidate(candidate, db);
      return record ? summaryFromRecord(candidate, record) : null;
    }),
  );
  const direct = summaries.filter(
    (summary): summary is ManagedResourceSummary => summary !== null,
  );
  const confirmations = await operatorConfirmationSummaries(
    candidates,
    direct,
    db,
  );
  return [...direct, ...confirmations].sort((left, right) => {
    if (left.canManage !== right.canManage) {
      return left.canManage ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });
}
