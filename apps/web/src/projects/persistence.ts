import { projectSchema } from "@buffalo/schema";

import type { Project } from "@/domain/projectContract";

type PersistedValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined
  | { toDate?: () => Date }
  | PersistedValue[]
  | { [key: string]: PersistedValue };

/**
 * A persisted record failed its storage contract. This is deliberately
 * different from a missing record: callers may return null for absence, but
 * corrupt data must not be made to look current or valid.
 */
export class PersistedRecordError extends Error {
  constructor(
    readonly record: string,
    readonly field: string,
    message: string,
  ) {
    super(`Invalid persisted ${record}.${field}: ${message}`);
    this.name = "PersistedRecordError";
  }
}

function invalid(record: string, field: string, message: string): never {
  throw new PersistedRecordError(record, field, message);
}

/** Convert a real stored timestamp without inventing a replacement value. */
export function requirePersistedDate<T>(
  value: T,
  record: string,
  field: string,
): Date {
  const persisted = value as PersistedValue;
  let date: Date | undefined;

  if (persisted instanceof Date) {
    date = persisted;
  } else if (
    persisted &&
    typeof persisted === "object" &&
    "toDate" in persisted
  ) {
    try {
      // SAFETY: the branch established a non-null object with a `toDate`
      // member; invoking it remains guarded because malformed values are
      // converted into a persisted-record error below.
      const timestampLike = persisted as { toDate?: () => Date };
      const converted = timestampLike.toDate?.();
      if (converted instanceof Date) {
        date = converted;
      }
    } catch {
      return invalid(record, field, "timestamp conversion failed");
    }
  } else if (typeof persisted === "string" || typeof persisted === "number") {
    date = new Date(persisted);
  }

  if (!date || Number.isNaN(date.getTime())) {
    return invalid(record, field, "expected a valid stored timestamp");
  }
  return date;
}

function canonicalEvidenceBindings(value: PersistedValue): PersistedValue {
  if (value === undefined || value === null) {
    return value;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const stored = value as Record<string, PersistedValue>;

  // Deliberately project only the two live bindings. Retired Square,
  // Instagram, and Substack keys may remain on legacy documents but never
  // re-enter the canonical Project model. The shared schema validates the
  // retained values instead of silently repairing malformed live data.
  return {
    ...(stored["githubRepo"] !== undefined
      ? { githubRepo: stored["githubRepo"] }
      : {}),
    ...(stored["customUrls"] !== undefined
      ? { customUrls: stored["customUrls"] }
      : {}),
  };
}

function normalizeNestedDate(
  value: PersistedValue,
  record: string,
  field: string,
  nestedField: string,
): PersistedValue {
  if (!Array.isArray(value)) {
    return value;
  }

  return value.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return item;
    }
    const normalized = { ...item } as Record<string, PersistedValue>;
    const nested = normalized[nestedField];
    if (nested !== undefined && nested !== null) {
      normalized[nestedField] = requirePersistedDate(
        nested,
        record,
        `${field}.${index}.${nestedField}`,
      );
    }
    return normalized;
  });
}

export interface HydrateProjectInput {
  /** Document id derived from the Firestore path. */
  id: string;
  /** Storage-home builder id derived from the Firestore path. */
  builderId: string;
  data: Record<string, PersistedValue>;
  decryptDescription?: (ciphertext: string, builderId: string) => string;
}

/**
 * Hydrate the inherited Project document at one storage boundary.
 *
 * Path identity always wins over document fields. Required dates are strict:
 * replacing a missing timestamp with `new Date()` would fabricate activity and
 * change ordering, so corruption is surfaced to the caller instead.
 */
export function hydrateProject(input: HydrateProjectInput): Project {
  const { id, builderId, data } = input;
  const record = `Project ${builderId}/${id}`;
  if (!id) {
    return invalid(record, "id", "document path has no id");
  }
  if (!builderId) {
    return invalid(record, "builderId", "document path has no storage owner");
  }

  let description = data["description"];
  if (
    data["privacy"] === "encrypted" &&
    typeof description === "string" &&
    description &&
    input.decryptDescription
  ) {
    try {
      description = input.decryptDescription(description, builderId);
    } catch {
      return invalid(
        record,
        "description",
        "encrypted value could not be decrypted",
      );
    }
  }

  const candidate = {
    id,
    builderId,
    slug: data["slug"],
    title: data["title"],
    description,
    templateType: data["templateType"],
    privacy: data["privacy"],
    stage: data["stage"],
    builderRole: data["builderRole"],
    category: data["category"],
    primarySkills: data["primarySkills"],
    currentAsk: data["currentAsk"],
    proofStatements: data["proofStatements"],
    skillEvidence: data["skillEvidence"],
    projectUrl: data["projectUrl"],
    githubRepoUrl: data["githubRepoUrl"],
    projectUrlStatus: data["projectUrlStatus"],
    coverImageUrl: data["coverImageUrl"],
    metricLabel: data["metricLabel"],
    metricValue: data["metricValue"],
    order: data["order"],
    evidence: normalizeNestedDate(
      data["evidence"],
      record,
      "evidence",
      "createdAt",
    ),
    milestones: data["milestones"],
    evidenceBindings: canonicalEvidenceBindings(data["evidenceBindings"]),
    pageConfig: data["pageConfig"],
    collaborators: normalizeNestedDate(
      data["collaborators"],
      record,
      "collaborators",
      "joinedAt",
    ),
    collaboratorIds: data["collaboratorIds"],
    coOwnerIds: data["coOwnerIds"],
    ownerContributions: data["ownerContributions"],
    ownerPageHidden: data["ownerPageHidden"],
    ownerPageVisible: data["ownerPageVisible"],
    curation: data["curation"],
    openRoles: data["openRoles"],
    createdAt: requirePersistedDate(data["createdAt"], record, "createdAt"),
    lastActiveAt: requirePersistedDate(
      data["lastActiveAt"],
      record,
      "lastActiveAt",
    ),
  };

  const parsed = projectSchema.safeParse(candidate);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return invalid(
      record,
      issue?.path.join(".") || "record",
      issue?.message ?? "failed canonical Project validation",
    );
  }

  const coOwnerIds = parsed.data.coOwnerIds ?? [];
  const ownerPageVisible = parsed.data.ownerPageVisible ?? [];
  const ownerPageHidden = parsed.data.ownerPageHidden ?? [];
  return {
    ...parsed.data,
    ...(typeof data["shareToken"] === "string"
      ? { shareToken: data["shareToken"] }
      : {}),
    collaborators: parsed.data.collaborators ?? [],
    collaboratorIds: parsed.data.collaboratorIds ?? [],
    coOwnerIds,
    ownerPageHidden: Array.from(
      new Set([
        ...ownerPageHidden,
        ...coOwnerIds.filter((uid) => !ownerPageVisible.includes(uid)),
      ]),
    ),
    ownerPageVisible,
    openRoles: parsed.data.openRoles ?? [],
  };
}
