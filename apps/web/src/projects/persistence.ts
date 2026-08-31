import {
  projectCategorySchema,
  projectCurationSchema,
  projectPrivacySchema,
  projectRoleSchema,
  projectStageSchema,
} from "@buffalo/schema";
import { z } from "zod";

import type { Project } from "@/types/domain";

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

const stringArraySchema = z.array(z.string());
const collaboratorArraySchema = z.array(
  z.object({
    builderId: z.string().min(1),
    role: projectRoleSchema,
    joinedAt: z.unknown().transform((value, ctx) => {
      try {
        return requirePersistedDate(value, "project collaborator", "joinedAt");
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          message: error instanceof Error ? error.message : "invalid timestamp",
        });
        return z.NEVER;
      }
    }),
    invitedBy: z.string().min(1),
  }),
);
const openRolesSchema = z.array(projectRoleSchema);

function optionalString(value: PersistedValue): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optionalNumber(value: PersistedValue): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function optionalRecord<T>(value: PersistedValue): T | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as T)
    : undefined;
}

function optionalParsed<T>(
  schema: z.ZodType<T>,
  value: PersistedValue,
): T | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function readStringArray(value: PersistedValue): string[] {
  const parsed = stringArraySchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

function canonicalEvidenceBindings(
  value: PersistedValue,
): Project["evidenceBindings"] {
  const stored = optionalRecord<Record<string, PersistedValue>>(value);
  if (!stored) {
    return undefined;
  }

  const githubRepo = optionalString(stored["githubRepo"]);
  const customUrls = Array.isArray(stored["customUrls"])
    ? stored["customUrls"].flatMap((candidate) => {
        if (typeof candidate !== "string") {
          return [];
        }
        try {
          const url = new URL(candidate);
          return url.protocol === "http:" || url.protocol === "https:"
            ? [candidate]
            : [];
        } catch {
          return [];
        }
      })
    : undefined;

  // Deliberately project only the two live bindings. Retired Square,
  // Instagram, and Substack keys may remain on legacy documents but never
  // re-enter the canonical Project model.
  return {
    ...(githubRepo !== undefined ? { githubRepo } : {}),
    ...(customUrls !== undefined ? { customUrls } : {}),
  };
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

  const title = data["title"];
  if (typeof title !== "string" || !title.trim()) {
    return invalid(record, "title", "expected a non-empty string");
  }

  const privacyResult = projectPrivacySchema.safeParse(
    data["privacy"] ?? "private",
  );
  if (!privacyResult.success) {
    return invalid(record, "privacy", "expected a supported privacy value");
  }
  const privacy = privacyResult.data;

  let description = optionalString(data["description"]) ?? "";
  if (privacy === "encrypted" && description && input.decryptDescription) {
    try {
      description = input.decryptDescription(description, builderId);
    } catch {
      description = "[encrypted — unable to decrypt]";
    }
  }

  const coOwnerIds = readStringArray(data["coOwnerIds"]);
  const ownerPageVisible = readStringArray(data["ownerPageVisible"]);
  const ownerPageHidden = readStringArray(data["ownerPageHidden"]);
  const collaborators = optionalParsed(
    collaboratorArraySchema,
    data["collaborators"],
  );

  return {
    id,
    builderId,
    slug: optionalString(data["slug"]),
    title,
    description,
    privacy,
    shareToken: optionalString(data["shareToken"]),
    stage: optionalParsed(projectStageSchema, data["stage"]),
    builderRole: optionalString(data["builderRole"]),
    category: optionalParsed(projectCategorySchema, data["category"]),
    primarySkills: optionalParsed(stringArraySchema, data["primarySkills"]),
    currentAsk: optionalString(data["currentAsk"]),
    proofStatements: optionalParsed(stringArraySchema, data["proofStatements"]),
    skillEvidence: Array.isArray(data["skillEvidence"])
      ? (data["skillEvidence"] as Project["skillEvidence"])
      : undefined,
    projectUrl: optionalString(data["projectUrl"]),
    githubRepoUrl: optionalString(data["githubRepoUrl"]),
    projectUrlStatus: optionalParsed(
      z.enum(["live", "down", "unknown"]),
      data["projectUrlStatus"],
    ),
    coverImageUrl: optionalString(data["coverImageUrl"]),
    metricLabel: optionalString(data["metricLabel"]),
    metricValue: optionalString(data["metricValue"]),
    order: optionalNumber(data["order"]) ?? 0,
    evidenceBindings: canonicalEvidenceBindings(data["evidenceBindings"]),
    pageConfig: optionalRecord<Project["pageConfig"]>(data["pageConfig"]),
    collaborators: collaborators ?? [],
    collaboratorIds: readStringArray(data["collaboratorIds"]),
    coOwnerIds,
    ownerContributions: optionalRecord<Project["ownerContributions"]>(
      data["ownerContributions"],
    ),
    ownerPageHidden: Array.from(
      new Set([
        ...ownerPageHidden,
        ...coOwnerIds.filter((uid) => !ownerPageVisible.includes(uid)),
      ]),
    ),
    ownerPageVisible,
    curation: optionalParsed(projectCurationSchema, data["curation"]),
    openRoles: optionalParsed(openRolesSchema, data["openRoles"]) ?? [],
    createdAt: requirePersistedDate(data["createdAt"], record, "createdAt"),
    lastActiveAt: requirePersistedDate(
      data["lastActiveAt"],
      record,
      "lastActiveAt",
    ),
  };
}
