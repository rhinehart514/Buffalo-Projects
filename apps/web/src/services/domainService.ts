// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, projects, milestones, vouches, and applications
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type QuerySnapshot } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  AITool,
  Availability,
  Builder,
  BuilderMode,
  BuffaloSchool,
  CachedScores,
  Project,
  Milestone,
  Track,
  BuilderRole,
} from "@/types/domain";

// ── Helpers ─────────────────────────────────────────────────────────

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

/** Strip server-only fields (encrypted tokens) from builder objects */
function stripSensitiveFields(builder: Builder): Builder {
  const hasApiKey = !!builder.apiKeyHash;
  const { githubAccessToken: _, apiKeyHash: _c, ...safe } = builder;
  return { ...safe, hasApiKey } as Builder;
}

/**
 * Legacy Firestore docs stored the free-text school under `school: string`.
 * After the Buffalo-NY anchor migration, that field is `schoolName: string`
 * and `school` is the canonical `BuffaloSchool` enum. Live docs are not
 * backfilled, so we map legacy `school: string` → `schoolName: string`
 * on read (only when `schoolName` is missing). The new enum field stays
 * `undefined` until builders self-identify in a follow-up release.
 */
function normalizeLegacySchool(builder: Builder): Builder {
  const legacy = builder as unknown as {
    school?: unknown;
    schoolName?: string;
  };
  if (
    !legacy.schoolName &&
    typeof legacy.school === "string" &&
    legacy.school.trim() &&
    !isBuffaloSchoolSlug(legacy.school)
  ) {
    return {
      ...builder,
      schoolName: legacy.school.trim(),
      school: undefined,
    } as Builder;
  }
  return builder;
}

function isBuffaloSchoolSlug(value: string): boolean {
  return [
    "ub",
    "buff-state",
    "canisius",
    "dyouville",
    "daemen",
    "hilbert",
    "niagara",
    "trocaire",
    "ecc",
    "bryant-stratton",
    "other",
  ].includes(value);
}

// ── Builders ────────────────────────────────────────────────────────

export async function getBuilder(uid: string): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return normalizeLegacySchool(
    stripSensitiveFields({ uid: snap.id, ...snap.data() } as Builder),
  );
}

/** Server-only: returns builder WITH sensitive fields (for token decryption) */
export async function getBuilderWithToken(
  uid: string,
): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return normalizeLegacySchool({ uid: snap.id, ...snap.data() } as Builder);
}

export async function getBuilderByHandle(
  handle: string,
  options?: { includePrivate?: boolean; shareToken?: string },
): Promise<Builder | null> {
  // First try by handle without privacy filter (we check privacy in-app)
  const snap = await adminDb
    .collection("builders")
    .where("handle", "==", handle)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const d = snap.docs[0]!;
  const builder = normalizeLegacySchool(
    stripSensitiveFields({ uid: d.id, ...d.data() } as Builder),
  );

  // If caller wants all results regardless of privacy (e.g. owner viewing own page)
  if (options?.includePrivate) {
    return builder;
  }

  // Check new privacy field first, fall back to legacy profilePublic.
  // Default to "public" — builders who never set privacy should be visible.
  const privacy =
    builder.privacy ??
    ((builder as unknown as { profilePublic?: boolean }).profilePublic === false
      ? "private"
      : "public");

  if (privacy === "public") {
    return builder;
  }

  // Link-sharing: allow access with the profile-level share token.
  if (privacy === "link" && options?.shareToken) {
    if (builder.shareToken && builder.shareToken === options.shareToken) {
      return builder;
    }
  }

  // Private or invalid token — not accessible
  return null;
}

export async function getProjectById(
  builderId: string,
  projectId: string,
): Promise<Project | null> {
  const projects = adminDb
    .collection("builders")
    .doc(builderId)
    .collection("projects");

  let snap = await projects.doc(projectId).get();
  if (!snap.exists) {
    const slugSnap = await projects
      .where("slug", "==", projectId)
      .limit(1)
      .get();
    snap = slugSnap.docs[0] ?? snap;
  }

  if (!snap.exists) {
    return null;
  }
  const raw = snap.data() as Record<string, unknown>;
  const createdAtField = raw["createdAt"] as
    | { toDate?: () => Date }
    | undefined;
  const lastActiveField = raw["lastActiveAt"] as
    | { toDate?: () => Date }
    | undefined;
  return {
    id: snap.id,
    builderId,
    ...raw,
    createdAt: createdAtField?.toDate?.() ?? new Date(),
    lastActiveAt: lastActiveField?.toDate?.() ?? new Date(),
  } as Project;
}

export async function getBuilderProjects(
  builderId: string,
): Promise<Project[]> {
  const snap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("projects")
    .orderBy("order", "asc")
    .get();
  return snap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    const createdAtField = raw["createdAt"] as
      | { toDate?: () => Date }
      | undefined;
    const lastActiveField = raw["lastActiveAt"] as
      | { toDate?: () => Date }
      | undefined;
    return {
      id: d.id,
      builderId,
      ...raw,
      createdAt: createdAtField?.toDate?.() ?? new Date(),
      lastActiveAt: lastActiveField?.toDate?.() ?? new Date(),
    } as Project;
  });
}

export async function createBuilder(data: {
  uid: string;
  name: string;
  email: string;
  handle?: string;
  track: Track;
  role?: BuilderRole;
  mode?: BuilderMode;
  podId?: string;
  cohort?: string;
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
}): Promise<Builder> {
  const handle =
    data.handle ??
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const mode: BuilderMode = data.mode ?? "solo";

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
    ...(data.avatarUrl ? { avatarUrl: data.avatarUrl } : {}),
    // Profile reachability is public by default — the page is the artifact a
    // builder sends, so /b/[handle] works the moment a handle exists. Content
    // still gates separately (projects default to "link"; the public serializer
    // strips the rest). See CLAUDE.md "Privacy is two-tier". Flip this one line
    // to make profiles private-by-default.
    privacy: "public",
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

  await adminDb
    .collection("builders")
    .doc(data.uid)
    .set({
      ...builder,
      createdAt: FieldValue.serverTimestamp(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });

  return { uid: data.uid, ...builder };
}

export async function updateBuilder(
  uid: string,
  data: Partial<Builder>,
): Promise<void> {
  await adminDb
    .collection("builders")
    .doc(uid)
    .update({
      ...data,
      lastActiveAt: FieldValue.serverTimestamp(),
    });

  if (shouldRefreshDiscoveryIndex(data)) {
    const { safeReindexBuilderForDiscovery } =
      await import("@/services/discoverySearchService");
    await safeReindexBuilderForDiscovery(uid);
  }
}

function shouldRefreshDiscoveryIndex(data: Partial<Builder>): boolean {
  return [
    "name",
    "handle",
    "oneLiner",
    "bio",
    "school",
    "major",
    "gradYear",
    "tags",
    "targetRoles",
    "aiTools",
    "avatarUrl",
    "discovery",
  ].some((key) => key in data);
}

export async function listBuilders(cohort?: string): Promise<Builder[]> {
  const ref = adminDb.collection("builders");
  const snap = cohort
    ? await ref.where("cohort", "==", cohort).get()
    : await ref.get();
  return snap.docs.map((d) =>
    stripSensitiveFields({ uid: d.id, ...d.data() } as Builder),
  );
}

export async function listPublicBuilders(): Promise<Builder[]> {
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
  // Deduplicate by uid
  const seen = new Set<string>();
  const builders: Builder[] = [];
  for (const snap of [newSnap, legacySnap]) {
    for (const d of snap.docs) {
      if (!seen.has(d.id)) {
        seen.add(d.id);
        builders.push(
          stripSensitiveFields({ uid: d.id, ...d.data() } as Builder),
        );
      }
    }
  }
  // Sort by lastActiveAt descending
  builders.sort((a, b) => {
    const aTime = getTimestamp(a.lastActiveAt);
    const bTime = getTimestamp(b.lastActiveAt);
    return bTime - aTime;
  });
  return builders.slice(0, 100);
}

// ── Legacy Milestones (from submissions collection) ─────────────────
// Maps old `submissions` docs to the unified Milestone type.
// Photos → photoUrls, submittedAt → createdAt.

export async function getMilestones(builderId: string): Promise<Milestone[]> {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("week", "asc")
    .get();
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      builderId: data["builderId"] as string,
      shipped: data["shipped"] as string,
      learned: data["learned"] as string,
      next: data["next"] as string,
      evidenceLinks: data["evidenceLinks"] as string[] | undefined,
      comments: (data["comments"] as Milestone["comments"]) ?? [],
      photoUrls: data["photos"] as string[] | undefined,
      createdAt: data["submittedAt"] as Date,
    } as Milestone;
  });
}

// ── Vouches (re-exported from vouchService) ────────────────────────

export {
  createVouch,
  getVouchByToken,
  completeVouch,
  redeemVouch,
  getVouchesForBuilder,
} from "@/services/vouchService";

// ── Score Persistence ───────────────────────────────────────────────

/**
 * Update builder's cached scores. Moves current scores to previousScores
 * for delta tracking before updating.
 */
export async function updateBuilderScores(
  uid: string,
  scores: CachedScores,
): Promise<void> {
  const builder = await getBuilder(uid);
  if (!builder) {
    throw new Error(`Builder ${uid} not found`);
  }

  const update: Record<string, unknown> = {
    cachedScores: scores,
    lastScoreAt: FieldValue.serverTimestamp(),
  };

  // Move current scores to previous for delta calculation
  if (builder.cachedScores) {
    update["previousScores"] = builder.cachedScores;
  }

  await adminDb.collection("builders").doc(uid).update(update);
}

/**
 * List all active builders for batch score computation.
 * Active = has activity in the last 90 days.
 */
export async function listActiveBuilders(): Promise<Builder[]> {
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const snap = await adminDb
    .collection("builders")
    .where("lastActiveAt", ">=", cutoff)
    .get();
  return snap.docs.map((d) =>
    stripSensitiveFields({ uid: d.id, ...d.data() } as Builder),
  );
}
