// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, projects, milestones, vouches, and applications
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  FieldValue,
  type DocumentSnapshot,
  type QuerySnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import { decryptField } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";
import { BUILDER_SERVER_SECRET_KEYS } from "@/types/domain";
import type {
  AITool,
  Availability,
  Builder,
  ClientSafeBuilder,
  BuilderMode,
  BuffaloSchool,
  Project,
  Track,
  BuilderRole,
} from "@/types/domain";

// ── Helpers ─────────────────────────────────────────────────────────

const stringArraySchema = z.array(z.string());

function readStringArray(value: unknown): string[] {
  const parsed = stringArraySchema.safeParse(value);
  return parsed.success ? parsed.data : [];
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

/**
 * Strip server-only secret fields from a builder object before it can reach a
 * client. The secret set is single-sourced in `BUILDER_SERVER_SECRET_KEYS`
 * (types/domain.ts), so a new secret added there is stripped here automatically
 * — the leak surface can't silently drift from the type.
 */
function stripSensitiveFields(builder: Builder): Builder {
  const hasApiKey = !!builder.apiKeyHash;
  const safe = { ...builder } as Builder;
  for (const key of BUILDER_SERVER_SECRET_KEYS) {
    delete safe[key];
  }
  return { ...safe, hasApiKey };
}

/**
 * Project a builder for an authenticated browser client.
 *
 * Builder documents also carry provider credentials that are intentionally
 * untyped in the shared domain interface (Linear and Google Calendar). Keep
 * this projection as an allowlist so those fields, and future provider
 * credentials, cannot leak merely because a Firestore document gained a new
 * property. `shareToken` is an access credential too: server-side profile
 * readers may use it, but browser clients never need it.
 */
export function toClientSafeBuilder(builder: Builder): ClientSafeBuilder {
  const source = builder as unknown as Record<string, unknown>;
  const keys: ReadonlyArray<keyof ClientSafeBuilder> = [
    "uid",
    "name",
    "handle",
    "email",
    "track",
    "role",
    "mode",
    "scanIgnoreKeys",
    "schoolName",
    "school",
    "location",
    "lifecycleStatus",
    "major",
    "gradYear",
    "targetRoles",
    "aiTools",
    "availability",
    "timezone",
    "status",
    "tags",
    "seekingTypes",
    "projectUrl",
    "avatarUrl",
    "bio",
    "socialLinks",
    "privacy",
    "showInDirectory",
    "discovery",
    "logVisible",
    "sectionOrder",
    "theme",
    "defaultProjectId",
    "oneLiner",
    "metricLabel",
    "metricValue",
    "metricUpdatedAt",
    "githubUsername",
    "githubRepoUrl",
    "projectUrlStatus",
    "projectUrlLastChecked",
    "projectScreenshotUrl",
    "profileViews",
    "githubStats",
    "githubSyncRepos",
    "githubAutoLog",
    "hasApiKey",
    "linkedinProfile",
    "evidenceTrack",
    "openTo",
    "cachedStandoutScore",
    "scoreDecayedAt",
    "createdAt",
    "lastActiveAt",
  ];

  const projected = Object.fromEntries(
    keys.flatMap((key) =>
      source[key] === undefined ? [] : [[key, source[key]]],
    ),
  ) as ClientSafeBuilder;

  return {
    ...projected,
    hasApiKey: Boolean(builder.apiKeyHash ?? builder.hasApiKey),
  };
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

/** Server-only raw builder read. Never return this value to a client. */
export async function getBuilderRaw(uid: string): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return normalizeLegacySchool({ uid: snap.id, ...snap.data() } as Builder);
}

/**
 * Read a builder for ordinary application use. Provider credentials are
 * stripped here as defense in depth; HTTP responses should still call an
 * explicit projection such as `toClientSafeBuilder`.
 */
export async function getBuilder(uid: string): Promise<Builder | null> {
  const builder = await getBuilderRaw(uid);
  return builder ? stripSensitiveFields(builder) : null;
}

/**
 * Builder identity summary — the public-safe fields cohort surfaces need to
 * render a person (member room, operator applicant list): who they are, their
 * record link, their avatar. Never carries signals or sensitive fields.
 */
export interface BuilderSummary {
  builderId: string;
  name: string | null;
  handle: string | null;
  avatarUrl: string | null;
  location: Builder["location"] | null;
  oneLiner: string | null;
}

/**
 * Batch builder identities, keyed by builderId. Used to enrich memberships
 * (which store only a builderId) into renderable people. Missing builders map
 * to a null-filled summary so callers never have to special-case absence.
 */
export async function getBuilderSummaries(
  uids: string[],
): Promise<Record<string, BuilderSummary>> {
  const unique = [...new Set(uids.filter(Boolean))];
  const builders = await Promise.all(unique.map((uid) => getBuilder(uid)));
  const map: Record<string, BuilderSummary> = {};
  unique.forEach((uid, index) => {
    const builder = builders[index];
    map[uid] = {
      builderId: uid,
      name: builder?.name ?? null,
      handle: builder?.handle ?? null,
      avatarUrl: builder?.avatarUrl ?? null,
      location: builder?.location ?? null,
      oneLiner: builder?.oneLiner ?? null,
    };
  });
  return map;
}

/** Server-only: returns builder WITH sensitive fields (for token decryption) */
export async function getBuilderWithToken(
  uid: string,
): Promise<Builder | null> {
  return getBuilderRaw(uid);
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

  // Check the current field first. Only an explicit legacy profilePublic:true
  // remains public; missing privacy is private.
  const privacy =
    builder.privacy ??
    ((builder as unknown as { profilePublic?: boolean }).profilePublic === true
      ? "public"
      : "private");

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

// Map a project document snapshot to a Project, stamping the storage-home
// builderId (path-derived, NOT read from the doc) and converting Firestore
// timestamps. Shared by the single-project and union queries below.
function mapProjectSnap(snap: DocumentSnapshot, builderId: string): Project {
  const raw = snap.data() as Record<string, unknown>;
  let description = raw["description"] as string | undefined;
  if (raw["privacy"] === "encrypted" && description) {
    try {
      // Encrypted descriptions are keyed to the storage-home builder, which
      // is also the path-derived id supplied to this mapper.
      description = decryptField(description, builderId);
    } catch (_err) {
      description = "[encrypted — unable to decrypt]";
    }
  }
  const coOwnerIds = readStringArray(raw["coOwnerIds"]);
  const ownerPageVisible = readStringArray(raw["ownerPageVisible"]);
  const ownerPageHidden = readStringArray(raw["ownerPageHidden"]);
  const failClosedCoOwners = coOwnerIds.filter(
    (uid) => !ownerPageVisible.includes(uid),
  );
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
    ...(description !== undefined ? { description } : {}),
    coOwnerIds,
    ownerPageVisible,
    ownerPageHidden: Array.from(
      new Set([...ownerPageHidden, ...failClosedCoOwners]),
    ),
    createdAt: createdAtField?.toDate?.() ?? new Date(),
    lastActiveAt: lastActiveField?.toDate?.() ?? new Date(),
  } as Project;
}

type ProjectPagePresence = Pick<
  Project,
  "builderId" | "coOwnerIds" | "ownerPageHidden" | "ownerPageVisible"
>;

export function isProjectVisibleOnBuilderPage(
  project: ProjectPagePresence,
  builderId: string,
): boolean {
  if ((project.ownerPageHidden ?? []).includes(builderId)) {
    return false;
  }
  if (project.builderId === builderId) {
    return true;
  }
  if (!(project.coOwnerIds ?? []).includes(builderId)) {
    return true;
  }
  return (project.ownerPageVisible ?? []).includes(builderId);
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

  if (snap.exists) {
    return mapProjectSnap(snap, builderId);
  }

  // Not in this builder's own projects — they may CO-OWN a project stored
  // under another builder. Resolve it so a co-owned project is reachable at
  // /b/[co-owner-handle]/[project]. A builder co-owns few projects; matching
  // by id or slug in memory is cheap.
  const coOwned = await adminDb
    .collectionGroup("projects")
    .where("coOwnerIds", "array-contains", builderId)
    .get();
  const match = coOwned.docs.find(
    (d) => d.id === projectId || d.data()?.["slug"] === projectId,
  );
  if (match) {
    return mapProjectSnap(match, match.ref.parent.parent?.id ?? "");
  }
  return null;
}

// Returns every project that belongs on this builder's record: the projects
// they own (their own subcollection) PLUS projects they co-own (stored under
// another builder, found via the coOwnerIds collectionGroup index). The
// co-owned set is what lets one shared project appear on every co-owner's
// /b/[handle]. NOTE: this returns ALL co-owned projects regardless of the
// per-owner page-presence flag — public serializers apply the explicit
// page-presence predicate themselves; the owner's own workspace must still
// see every one.
export async function getBuilderProjects(
  builderId: string,
): Promise<Project[]> {
  const [ownSnap, coOwnedSnap] = await Promise.all([
    adminDb
      .collection("builders")
      .doc(builderId)
      .collection("projects")
      .orderBy("order", "asc")
      .get(),
    adminDb
      .collectionGroup("projects")
      .where("coOwnerIds", "array-contains", builderId)
      .get(),
  ]);

  const own = ownSnap.docs.map((d) => mapProjectSnap(d, builderId));
  const seen = new Set(own.map((p) => p.id));
  const coOwned = coOwnedSnap.docs
    // A co-owner is never their own storage home, so these never overlap with
    // `own` — the guard is belt-and-suspenders.
    .filter((d) => !seen.has(d.id))
    .map((d) => mapProjectSnap(d, d.ref.parent.parent?.id ?? builderId))
    .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime());

  // Own projects keep their explicit order; shared (co-owned) projects follow,
  // most-recently-active first.
  return [...own, ...coOwned];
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
export async function getProjectOwnerCredits(
  project: ProjectOwnerCreditSource,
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
    if (
      !b ||
      (!isStorageOwner && !isProjectVisibleOnBuilderPage(project, uid))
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

/**
 * Count-once rule for co-ownership. A co-owned project is ONE Firestore
 * document (stored under its storage-home builder), but `getBuilderProjects`
 * surfaces it for EVERY co-owner — so a project shared by N owners appears N
 * times if you concatenate results across builders. Per-builder counts may
 * include co-owned projects (each owner genuinely owns them — honest), but any
 * cross-builder ECOSYSTEM total must dedupe first or it inflates. Key by the
 * canonical ref `{storageOwnerId}/{projectId}` and keep the first occurrence.
 *
 * There is no live ecosystem rollup today (discovery is paused), so this is a
 * ready-made guard for when one is built — use it instead of `projects.length`
 * on any multi-builder set.
 */
export function dedupeProjectsByCanonicalRef(projects: Project[]): Project[] {
  const seen = new Set<string>();
  const unique: Project[] = [];
  for (const project of projects) {
    const ref = `${project.builderId}/${project.id}`;
    if (seen.has(ref)) {
      continue;
    }
    seen.add(ref);
    unique.push(project);
  }
  return unique;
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

// ── Vouches (re-exported from vouchService) ────────────────────────

export {
  createVouch,
  getVouchByToken,
  completeVouch,
  redeemVouch,
  getVouchesForBuilder,
  listVouchesForBuilder,
} from "@/services/vouchService";
export type { BuilderVouchSummary } from "@/services/vouchService";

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
