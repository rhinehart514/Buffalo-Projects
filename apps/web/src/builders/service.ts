// Legacy Builder compatibility and deliberate read-model projections.

import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type QuerySnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import { createBuilderWithReservedHandle } from "@/builders/identity";
import { CLIENT_SAFE_BUILDER_KEYS } from "@/domain/builderContract";
import type {
  AITool,
  Availability,
  Builder,
  BuilderReadModel,
  BuilderMode,
  ClientSafeBuilder,
  BuffaloSchool,
  Track,
  BuilderRole,
} from "@/domain/builderContract";
import {
  BuilderHydrationError,
  hydrateBuilderDocument,
} from "@/domain/builderHydration";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  normalizeBuilderUrlPatch,
  normalizeBuilderWebUrl,
} from "@/domain/builderUrlSafety";
import type { Project } from "@/domain/projectContract";
import { isProjectVisibleOnBuilderPage } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

function getTimestamp(d: unknown): number {
  if (d instanceof Date) {
    return d.getTime();
  }
  if (d && typeof d === "object" && "toDate" in d) {
    return (d as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof d === "string") {
    return new Date(d).getTime() || 0;
  }
  return Number(d ?? 0);
}

/**
 * Project a builder for an authenticated browser client.
 *
 * Builder documents also carry provider credentials. Keep this projection as
 * an allowlist so those fields, and future provider
 * credentials, cannot leak merely because a Firestore document gained a new
 * property. `shareToken` is an access credential too: server-side profile
 * readers may use it, but browser clients never need it.
 */
export function toClientSafeBuilder(
  builder: Builder | BuilderReadModel,
): ClientSafeBuilder {
  const source = builder as unknown as Record<string, unknown>;

  const projected = Object.fromEntries(
    CLIENT_SAFE_BUILDER_KEYS.flatMap((key) =>
      source[key] === undefined ? [] : [[key, source[key]]],
    ),
  ) as ClientSafeBuilder;

  return {
    ...projected,
    hasApiKey: Boolean(source["apiKeyHash"] ?? builder.hasApiKey),
  };
}

/**
 * Read a builder for ordinary application use. Provider credentials are
 * stripped here as defense in depth; HTTP responses should still call an
 * explicit projection such as `toClientSafeBuilder`.
 */
export async function getBuilder(
  uid: string,
): Promise<BuilderReadModel | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return hydrateBuilderDocument(snap.id, snap.data());
}

/** A handleIndex entry its owner has moved away from (see changeBuilderHandle). */
const retiredHandleIndexSchema = z
  .object({ uid: z.string().min(1), retiredAt: z.unknown().optional() })
  .refine((entry) => entry.retiredAt !== undefined && entry.retiredAt !== null);

const currentHandleSchema = z.object({ handle: z.string().min(1) });

/**
 * Resolve a handle its owner has since changed to the owner's current handle.
 * Only answers when the current profile is visible to this reader (public, or
 * link-shared with a matching token), so a redirect never discloses where a
 * private Builder moved.
 */
export async function resolveRetiredHandle(
  handle: string,
  options?: { shareToken?: string },
): Promise<string | null> {
  const indexSnapshot = await adminDb
    .collection("handleIndex")
    .doc(handle)
    .get();
  const retired = retiredHandleIndexSchema.safeParse(indexSnapshot.data());
  if (!indexSnapshot.exists || !retired.success) {
    return null;
  }
  const builderSnapshot = await adminDb
    .collection("builders")
    .doc(retired.data.uid)
    .get();
  const current = currentHandleSchema.safeParse(builderSnapshot.data());
  if (
    !builderSnapshot.exists ||
    !current.success ||
    current.data.handle === handle
  ) {
    return null;
  }
  const currentHandle = current.data.handle;
  const visible = await getBuilderByHandle(
    currentHandle,
    options?.shareToken ? { shareToken: options.shareToken } : undefined,
  );
  return visible ? currentHandle : null;
}

export async function getBuilderByHandle(
  handle: string,
  options?: { includePrivate?: boolean; shareToken?: string },
): Promise<BuilderReadModel | null> {
  const handleIndexSnapshot = await adminDb
    .collection("handleIndex")
    .doc(handle)
    .get();
  let documentId: string;
  let documentData: DocumentData | undefined;

  if (handleIndexSnapshot.exists) {
    const indexData: unknown = handleIndexSnapshot.data();
    const indexedUid =
      indexData && typeof indexData === "object" && "uid" in indexData
        ? (indexData as { uid?: unknown }).uid
        : undefined;
    if (typeof indexedUid !== "string" || indexedUid.length === 0) {
      return null;
    }
    const builderSnapshot = await adminDb
      .collection("builders")
      .doc(indexedUid)
      .get();
    if (!builderSnapshot.exists) {
      return null;
    }
    documentId = indexedUid;
    documentData = builderSnapshot.data();
  } else {
    // Records created before handleIndex existed remain readable only when the
    // legacy lookup has one unambiguous owner. Once an index exists it is the
    // authority; never fall back to a conflicting duplicate Builder row.
    const legacySnapshot = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(2)
      .get();
    if (legacySnapshot.docs.length !== 1) {
      return null;
    }
    const legacyDocument = legacySnapshot.docs[0]!;
    documentId = legacyDocument.id;
    documentData = legacyDocument.data();
  }

  let builder: BuilderReadModel;
  try {
    builder = hydrateBuilderDocument(documentId, documentData);
  } catch (error) {
    if (error instanceof BuilderHydrationError) {
      return null;
    }
    throw error;
  }
  if (builder.handle !== handle || isBuilderAccountDisabled(builder)) {
    return null;
  }

  // If caller wants all results regardless of privacy (e.g. owner viewing own page)
  if (options?.includePrivate) {
    return builder;
  }

  if (builder.privacy === "public") {
    return builder;
  }

  // Link-sharing: allow access with the profile-level share token.
  if (builder.privacy === "link" && options?.shareToken) {
    if (builder.shareToken && builder.shareToken === options.shareToken) {
      return builder;
    }
  }

  // Private or invalid token — not accessible
  return null;
}

export interface ProjectOwnerCredit {
  uid: string;
  handle: string | null;
  name: string;
  avatarUrl?: string;
  /** True for the storage-home builder; false for co-owners. */
  isStorageOwner: boolean;
  /** This owner's contribution blurb, if set. */
  contribution?: string;
}

type ProjectOwnerCreditSource = Pick<
  Project,
  | "builderId"
  | "coOwnerIds"
  | "ownerContributions"
  | "ownerPageHidden"
  | "ownerPageVisible"
>;

// Resolve the display identities of a project's owners — storage-home builder
// first, then co-owners — each with their contribution blurb. Powers the
// "built with" credit on public surfaces. Returns a single entry for a normal
// single-owner project; callers typically only render credit when length > 1,
// so resolve this ONLY for projects with a non-empty coOwnerIds to avoid
// per-builder reads on ordinary pages. Owners whose builder can't be resolved
// are dropped.
//
// Every owner other than `pageOwnerUid` (the person whose page is being
// rendered) is credited only when their own profile is public and they have
// not hidden the project from their page — a private or link-only co-owner is
// never named on someone else's page.
export async function getProjectOwnerCredits(
  project: ProjectOwnerCreditSource,
  options: { readonly pageOwnerUid?: string } = {},
): Promise<ProjectOwnerCredit[]> {
  const ids = [project.builderId, ...(project.coOwnerIds ?? [])];
  const contributions = project.ownerContributions ?? {};
  const builders = await Promise.all(
    ids.map((id) => getBuilder(id).catch(() => null)),
  );
  const credits: ProjectOwnerCredit[] = [];
  ids.forEach((uid, i) => {
    const b = builders[i];
    const isStorageOwner = i === 0;
    const isPageOwner = uid === options.pageOwnerUid;
    if (
      !b ||
      isBuilderAccountDisabled(b) ||
      !isProjectVisibleOnBuilderPage(project, uid) ||
      (!isPageOwner && resolveBuilderPrivacy(b.privacy) !== "public")
    ) {
      return;
    }
    credits.push({
      uid,
      handle: b.handle ?? null,
      name: b.name ?? b.handle ?? "Builder",
      ...(b.avatarUrl ? { avatarUrl: b.avatarUrl } : {}),
      isStorageOwner,
      ...(contributions[uid] ? { contribution: contributions[uid] } : {}),
    });
  });
  return credits;
}

export async function createBuilder(
  data: {
    uid: string;
    name: string;
    email: string;
    handle?: string;
    track: Track;
    role?: BuilderRole;
    mode?: BuilderMode;
    tags?: string[];
    seekingTypes?: string[];
    /** Free-text school / program affiliation. Stored as `schoolName`. */
    schoolName?: string;
    /** Buffalo-area school enum, optional, distinct from free-text name. */
    school?: BuffaloSchool;
    major?: string;
    gradYear?: number;
    targetRoles?: string[];
    aiTools?: AITool[];
    availability?: Availability;
    avatarUrl?: string;
  },
  relatedUpdate?: {
    ref: DocumentReference<DocumentData>;
    data: DocumentData;
  },
): Promise<Builder> {
  const handle =
    data.handle ??
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const mode: BuilderMode = data.mode ?? "solo";
  const avatarUrl =
    data.avatarUrl === undefined
      ? undefined
      : normalizeBuilderWebUrl("avatarUrl", data.avatarUrl);

  const builder: Omit<Builder, "uid"> = {
    name: data.name,
    handle,
    email: data.email,
    track: data.track,
    role: data.role ?? "builder",
    mode,
    tags: data.tags ?? [],
    ...(data.seekingTypes ? { seekingTypes: data.seekingTypes } : {}),
    ...(data.schoolName ? { schoolName: data.schoolName } : {}),
    ...(data.school ? { school: data.school } : {}),
    ...(data.major ? { major: data.major } : {}),
    ...(data.gradYear ? { gradYear: data.gradYear } : {}),
    ...(data.targetRoles?.length ? { targetRoles: data.targetRoles } : {}),
    ...(data.aiTools?.length ? { aiTools: data.aiTools } : {}),
    ...(data.availability ? { availability: data.availability } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    // A builder publishes deliberately after there is something worth sending.
    privacy: "private",
    discovery: {
      enabled: false,
      allowedOrgTypes: ["recruiter", "accelerator"],
      searchableFields: {
        skills: true,
        school: true,
        location: true,
        graduationYear: true,
        metrics: false,
      },
    },
    createdAt: new Date(),
    lastActiveAt: new Date(),
  };

  await createBuilderWithReservedHandle(
    data.uid,
    handle,
    builder,
    relatedUpdate,
  );

  return { uid: data.uid, ...builder };
}

export type BuilderPatch = Partial<
  Pick<
    Builder,
    | "name"
    | "oneLiner"
    | "bio"
    | "projectUrl"
    | "githubUsername"
    | "githubRepoUrl"
    | "avatarUrl"
    | "metricLabel"
    | "metricValue"
    | "schoolName"
    | "major"
    | "tags"
    | "seekingTypes"
    | "socialLinks"
    | "theme"
    | "gradYear"
    | "targetRoles"
    | "aiTools"
    | "availability"
    | "openTo"
    | "showInDirectory"
    | "logVisible"
    | "discovery"
    | "defaultProjectId"
    | "scanIgnoreKeys"
    | "githubStats"
  >
>;

const BUILDER_PATCH_KEYS = [
  "name",
  "oneLiner",
  "bio",
  "projectUrl",
  "githubUsername",
  "githubRepoUrl",
  "avatarUrl",
  "metricLabel",
  "metricValue",
  "schoolName",
  "major",
  "tags",
  "seekingTypes",
  "socialLinks",
  "theme",
  "gradYear",
  "targetRoles",
  "aiTools",
  "availability",
  "openTo",
  "showInDirectory",
  "logVisible",
  "discovery",
  "defaultProjectId",
  "scanIgnoreKeys",
  "githubStats",
] as const satisfies ReadonlyArray<keyof BuilderPatch>;

const BUILDER_PATCH_KEY_SET = new Set<string>(BUILDER_PATCH_KEYS);

/**
 * Apply an ordinary Builder profile patch. Identity, authority, lifecycle,
 * privacy, and credentials have dedicated owners and are rejected here even
 * if an internal caller bypasses TypeScript.
 */
export async function patchBuilder(
  uid: string,
  data: BuilderPatch,
): Promise<void> {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("Builder patch must be an object");
  }
  const source = data as Record<string, unknown>;
  const unsupportedKeys = Object.keys(source).filter(
    (key) => !BUILDER_PATCH_KEY_SET.has(key),
  );
  if (unsupportedKeys.length > 0) {
    throw new TypeError(
      `Unsupported Builder patch fields: ${unsupportedKeys.sort().join(", ")}`,
    );
  }
  const projected = {
    ...Object.fromEntries(
      BUILDER_PATCH_KEYS.flatMap((key) =>
        Object.hasOwn(source, key) ? [[key, source[key]]] : [],
      ),
    ),
    ...normalizeBuilderUrlPatch(source),
  };
  const builderRef = adminDb.collection("builders").doc(uid);
  await adminDb.runTransaction(async (transaction) => {
    const builder = await transaction.get(builderRef);
    if (!builder.exists || isBuilderAccountDisabled(builder.data() ?? {})) {
      throw new Error("Builder is not available for writes");
    }
    transaction.update(builderRef, {
      ...projected,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Merge CLI scan exclusions inside one Firestore transaction. */
export async function mergeBuilderScanIgnoreKeys(
  uid: string,
  incoming: readonly string[],
): Promise<string[]> {
  const builderRef = adminDb.collection("builders").doc(uid);
  return adminDb.runTransaction(async (transaction) => {
    const builder = await transaction.get(builderRef);
    if (!builder.exists || isBuilderAccountDisabled(builder.data() ?? {})) {
      throw new Error("Builder is not available for writes");
    }
    const persisted = z
      .object({ scanIgnoreKeys: z.array(z.string()).optional() })
      .safeParse(builder.data());
    const keys = [
      ...new Set([
        ...(persisted.success ? (persisted.data.scanIgnoreKeys ?? []) : []),
        ...incoming,
      ]),
    ].slice(0, 500);
    transaction.update(builderRef, {
      scanIgnoreKeys: keys,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
    return keys;
  });
}

export async function listBuilders(): Promise<BuilderReadModel[]> {
  const snap = await adminDb.collection("builders").get();
  return snap.docs.map((document) =>
    hydrateBuilderDocument(document.id, document.data()),
  );
}

/**
 * Every Builder an operator can read, and how many stored documents could not
 * be read. One malformed document is skipped and counted rather than failing
 * the whole list, so admin still shows everyone else and says what it left out.
 */
export async function listBuildersForAdmin(): Promise<{
  readonly builders: BuilderReadModel[];
  readonly skipped: number;
}> {
  const snap = await adminDb.collection("builders").get();
  const builders: BuilderReadModel[] = [];
  let skipped = 0;
  for (const document of snap.docs) {
    try {
      builders.push(hydrateBuilderDocument(document.id, document.data()));
    } catch (error) {
      if (!(error instanceof BuilderHydrationError)) {
        throw error;
      }
      skipped += 1;
    }
  }
  return { builders, skipped };
}

/** One Builder for an operator's join: null when missing, "unreadable" when malformed. */
export async function getBuilderIfReadable(
  uid: string,
): Promise<BuilderReadModel | null | "unreadable"> {
  try {
    return await getBuilder(uid);
  } catch (error) {
    if (error instanceof BuilderHydrationError) {
      return "unreadable";
    }
    throw error;
  }
}

export async function listPublicBuilders(): Promise<BuilderReadModel[]> {
  const getPublicBuilderSnapshot = async (
    field: "privacy" | "profilePublic",
    value: "public" | true,
  ): Promise<QuerySnapshot> => {
    const baseQuery = adminDb.collection("builders").where(field, "==", value);
    try {
      return await baseQuery.orderBy("lastActiveAt", "desc").limit(100).get();
    } catch (err) {
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as { code?: unknown }).code === 9
      ) {
        return baseQuery.limit(100).get();
      }
      throw err;
    }
  };

  // Query both new privacy field and legacy profilePublic for backward compat
  const [newSnap, legacySnap] = await Promise.all([
    getPublicBuilderSnapshot("privacy", "public"),
    getPublicBuilderSnapshot("profilePublic", true),
  ]);
  const seen = new Set<string>();
  const builders: BuilderReadModel[] = [];
  for (const snap of [newSnap, legacySnap]) {
    for (const d of snap.docs) {
      if (!seen.has(d.id)) {
        let builder: BuilderReadModel;
        try {
          builder = hydrateBuilderDocument(d.id, d.data());
        } catch (error) {
          if (error instanceof BuilderHydrationError) {
            continue;
          }
          throw error;
        }
        // The legacy `profilePublic` query can return a Builder whose
        // canonical privacy has since moved off public; hydrated privacy wins.
        // `showInDirectory: false` keeps a public profile reachable by link
        // while leaving it out of directory listings.
        if (
          isBuilderAccountDisabled(builder) ||
          builder.privacy !== "public" ||
          builder.showInDirectory === false
        ) {
          continue;
        }
        seen.add(d.id);
        builders.push(builder);
      }
    }
  }
  builders.sort((a, b) => {
    const aTime = getTimestamp(a.lastActiveAt);
    const bTime = getTimestamp(b.lastActiveAt);
    return bTime - aTime;
  });
  return builders.slice(0, 100);
}
