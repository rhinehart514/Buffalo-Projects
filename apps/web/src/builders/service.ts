// Legacy Builder compatibility and deliberate read-model projections.

import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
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
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  normalizeBuilderUrlPatch,
  normalizeBuilderWebUrl,
} from "@/domain/builderUrlSafety";
import { adminDb } from "@/services/firebaseAdmin";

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
