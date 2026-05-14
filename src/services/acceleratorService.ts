// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, milestones, opportunities, vouches
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  AITool,
  Availability,
  Builder,
  BuilderMode,
  CachedScores,
  Organization,
  Project,
  WeeklyMilestone,
  Opportunity,
  Application,
  Track,
  BuilderRole,
  Vouch,
  Week,
} from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

/** Strip server-only fields (encrypted tokens) from builder objects */
function stripSensitiveFields(builder: Builder): Builder {
  const hasApiKey = !!builder.apiKeyHash;
  const {
    githubAccessToken: _,
    gbpAccessToken: _a,
    gbpRefreshToken: _b,
    apiKeyHash: _c,
    ...safe
  } = builder;
  return { ...safe, hasApiKey } as Builder;
}

// ── Builders ────────────────────────────────────────────────────────

export async function getBuilder(uid: string): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return stripSensitiveFields({ uid: snap.id, ...snap.data() } as Builder);
}

/** Server-only: returns builder WITH sensitive fields (for token decryption) */
export async function getBuilderWithToken(
  uid: string,
): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return { uid: snap.id, ...snap.data() } as Builder;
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
  const builder = stripSensitiveFields({ uid: d.id, ...d.data() } as Builder);

  // If caller wants all results regardless of privacy (e.g. owner viewing own page)
  if (options?.includePrivate) {
    return builder;
  }

  // Check new privacy field first, fall back to legacy profilePublic.
  // Default to "public" — builders who never set privacy should be visible.
  const privacy =
    builder.privacy ?? (builder.profilePublic === false ? "private" : "public");

  if (privacy === "public") {
    return builder;
  }

  // Link-sharing: allow access with valid share token
  if (privacy === "link" && options?.shareToken) {
    // Check if any of builder's projects have this share token
    const projSnap = await adminDb
      .collection("builders")
      .doc(builder.uid)
      .collection("projects")
      .where("shareToken", "==", options.shareToken)
      .limit(1)
      .get();
    if (!projSnap.empty) {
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
  const snap = await adminDb
    .collection("builders")
    .doc(builderId)
    .collection("projects")
    .doc(projectId)
    .get();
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
  track: Track;
  role?: BuilderRole;
  mode?: BuilderMode;
  podId?: string;
  cohort?: string;
  tags?: string[];
  seekingTypes?: string[];
  school?: string;
  major?: string;
  gradYear?: number;
  targetRoles?: string[];
  aiTools?: AITool[];
  availability?: Availability;
}): Promise<Builder> {
  const handle = data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const mode = data.mode ?? (data.podId ? "cohort" : "solo");

  const builder: Omit<Builder, "uid"> = {
    name: data.name,
    handle,
    email: data.email,
    track: data.track,
    role: data.role ?? "builder",
    mode,
    ...(data.podId ? { podId: data.podId } : {}),
    ...(mode === "cohort"
      ? { cohort: data.cohort ?? "spring-2026", currentWeek: 1 as Week }
      : { currentWeek: 1 as Week }),
    tags: data.tags ?? [],
    ...(data.seekingTypes ? { seekingTypes: data.seekingTypes } : {}),
    ...(data.school ? { school: data.school } : {}),
    ...(data.major ? { major: data.major } : {}),
    ...(data.gradYear ? { gradYear: data.gradYear } : {}),
    ...(data.targetRoles?.length ? { targetRoles: data.targetRoles } : {}),
    ...(data.aiTools?.length ? { aiTools: data.aiTools } : {}),
    ...(data.availability ? { availability: data.availability } : {}),
    profilePublic: true,
    privacy: "public",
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
  // Query both new privacy field and legacy profilePublic for backward compat
  const [newSnap, legacySnap] = await Promise.all([
    adminDb
      .collection("builders")
      .where("privacy", "==", "public")
      .orderBy("lastActiveAt", "desc")
      .limit(100)
      .get(),
    adminDb
      .collection("builders")
      .where("profilePublic", "==", true)
      .orderBy("lastActiveAt", "desc")
      .limit(100)
      .get(),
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

// ── Weekly Milestones ───────────────────────────────────────────────

export async function getMilestones(
  builderId: string,
): Promise<WeeklyMilestone[]> {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("week", "asc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone);
}

// ── Opportunities ───────────────────────────────────────────────────

export async function getOpportunity(id: string): Promise<Opportunity | null> {
  const snap = await adminDb.collection("opportunities").doc(id).get();
  if (!snap.exists) {
    return null;
  }
  const opp = { id: snap.id, ...snap.data() } as Opportunity;
  if (!opp.active) {
    return null;
  }
  if (opp.status && opp.status !== "approved") {
    return null;
  }
  return opp;
}

export async function listOpportunities(
  active?: boolean,
): Promise<Opportunity[]> {
  const ref = adminDb.collection("opportunities");
  const q =
    active !== undefined
      ? ref.where("active", "==", active)
      : ref.orderBy("createdAt", "desc");
  const snap = await q.get();
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Opportunity);
  if (active !== undefined) {
    docs.sort((a, b) => {
      const aTime =
        a.createdAt instanceof Date
          ? a.createdAt.getTime()
          : Number(a.createdAt ?? 0);
      const bTime =
        b.createdAt instanceof Date
          ? b.createdAt.getTime()
          : Number(b.createdAt ?? 0);
      return bTime - aTime;
    });
  }
  return docs;
}

export async function createOpportunity(
  data: Omit<Opportunity, "id" | "createdAt">,
): Promise<Opportunity> {
  const ref = await adminDb.collection("opportunities").add({
    ...data,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, createdAt: new Date() };
}

export async function updateOpportunity(
  id: string,
  data: Partial<Omit<Opportunity, "id" | "createdAt">>,
): Promise<void> {
  await adminDb.collection("opportunities").doc(id).update(data);
}

export async function deleteOpportunity(id: string): Promise<void> {
  await adminDb.collection("opportunities").doc(id).delete();
}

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

function scoreOpportunity(
  opp: Opportunity,
  tags: string[],
  seekingTypes?: string[],
): number {
  let score = 0;
  // Case-insensitive tag matching with partial match support
  for (const oppTag of opp.tags ?? []) {
    const oppTagLower = oppTag.toLowerCase();
    for (const builderTag of tags) {
      const builderTagLower = builderTag.toLowerCase();
      if (oppTagLower === builderTagLower) {
        score += 10; // exact match (case-insensitive)
      } else if (
        oppTagLower.includes(builderTagLower) ||
        builderTagLower.includes(oppTagLower)
      ) {
        score += 5; // partial match (e.g. "AI" matches "AI/ML")
      }
    }
  }
  // +15 when opportunity type matches builder's seekingTypes
  if (seekingTypes?.length && seekingTypes.includes(opp.type)) {
    score += 15;
  }
  // +5 for recency (posted within last 7 days)
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  if (getTimestamp(opp.createdAt) > sevenDaysAgo) {
    score += 5;
  }
  // +3 for having a deadline
  if (opp.deadline) {
    score += 3;
  }
  return score;
}

export async function getMatchedOpportunities(
  tags: string[],
  seekingTypes?: string[],
): Promise<Opportunity[]> {
  // Fetch ALL active opportunities — don't exclude by tags
  // Backward compatible: show active opportunities that are either approved or
  // have no status field (pre-moderation records). Exclude pending/rejected.
  const snap = await adminDb
    .collection("opportunities")
    .where("active", "==", true)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  const docs = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Opportunity)
    .filter((o) => !o.status || o.status === "approved");
  if (tags.length === 0) {
    return docs;
  }
  // Score by relevance: matched opps first, then chronological
  docs.sort((a, b) => {
    const scoreA = scoreOpportunity(a, tags, seekingTypes);
    const scoreB = scoreOpportunity(b, tags, seekingTypes);
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
  });
  return docs;
}

// ── Applications (Admin) ────────────────────────────────────────────

export async function listApplications(
  status?: "pending" | "accepted" | "rejected",
): Promise<Application[]> {
  let q;
  if (status) {
    q = adminDb
      .collection("applications")
      .where("status", "==", status)
      .orderBy("createdAt", "desc");
  } else {
    q = adminDb.collection("applications").orderBy("createdAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Application);
}

export async function updateApplicationStatus(
  id: string,
  status: "accepted" | "rejected",
  reviewedBy: string,
  podId?: string,
): Promise<void> {
  await adminDb
    .collection("applications")
    .doc(id)
    .update({
      status,
      reviewedBy,
      reviewedAt: FieldValue.serverTimestamp(),
      ...(podId ? { podId } : {}),
    });
}

// ── Vouches ─────────────────────────────────────────────────────────

export async function createVouch(builderId: string): Promise<Vouch> {
  const token = globalThis.crypto.randomUUID();
  const vouch: Omit<Vouch, "id"> = {
    builderId,
    token,
    authorName: null,
    authorRole: null,
    text: null,
    createdAt: new Date(),
    completedAt: null,
  };

  const ref = await adminDb.collection("vouches").add({
    ...vouch,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, ...vouch };
}

export async function getVouchByToken(token: string): Promise<Vouch | null> {
  const snap = await adminDb
    .collection("vouches")
    .where("token", "==", token)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const d = snap.docs[0]!;
  return { id: d.id, ...d.data() } as Vouch;
}

export async function completeVouch(
  token: string,
  data: {
    authorName: string;
    authorRole: string;
    text: string;
    relationship?: string;
    contribution?: string;
    outcome?: string;
  },
): Promise<void> {
  const vouch = await getVouchByToken(token);
  if (!vouch) {
    throw new Error("Vouch not found");
  }
  await adminDb
    .collection("vouches")
    .doc(vouch.id)
    .update({
      authorName: data.authorName,
      authorRole: data.authorRole,
      text: data.text,
      ...(data.relationship !== undefined && {
        relationship: data.relationship,
      }),
      ...(data.contribution !== undefined && {
        contribution: data.contribution,
      }),
      ...(data.outcome !== undefined && { outcome: data.outcome }),
      completedAt: FieldValue.serverTimestamp(),
    });
}

export async function getVouchesForBuilder(
  builderId: string,
): Promise<Vouch[]> {
  const snap = await adminDb
    .collection("vouches")
    .where("builderId", "==", builderId)
    .where("completedAt", "!=", null)
    .orderBy("completedAt", "desc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vouch);
}

// ── Organizations ───────────────────────────────────────────────────

export async function getOrganization(
  id: string,
): Promise<Organization | null> {
  const snap = await adminDb.collection("organizations").doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return { id: snap.id, ...snap.data() } as Organization;
}

export async function getOrganizationsForUser(
  uid: string,
): Promise<Organization[]> {
  const snap = await adminDb
    .collection("organizations")
    .where("memberUids", "array-contains", uid)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Organization);
}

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
    update.previousScores = builder.cachedScores;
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
