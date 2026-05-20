// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROGRAMS — Firestore CRUD for the supply-side opportunities feed.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { firestore } from "firebase-admin";
import { FieldValue, type Query } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Program,
  ProgramCategory,
  ProgramDraftInput,
} from "@/types/program";

const COLLECTION = "programs";

function ref() {
  return adminDb.collection(COLLECTION);
}

function toIso(value: unknown): string | undefined {
  if (!value) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function toProgram(doc: firestore.DocumentSnapshot): Program | null {
  const raw = doc.data();
  if (!raw) {
    return null;
  }
  return {
    id: doc.id,
    title: String(raw["title"] ?? ""),
    summary: String(raw["summary"] ?? ""),
    url: String(raw["url"] ?? ""),
    source: String(raw["source"] ?? ""),
    host: raw["host"] ? String(raw["host"]) : undefined,
    category: String(raw["category"] ?? "other") as ProgramCategory,
    imageUrl: raw["imageUrl"] ? String(raw["imageUrl"]) : undefined,
    startAt:
      typeof raw["startAt"] === "string" ? String(raw["startAt"]) : undefined,
    endAt: typeof raw["endAt"] === "string" ? String(raw["endAt"]) : undefined,
    location: raw["location"] ? String(raw["location"]) : undefined,
    placeSlug: raw["placeSlug"] ? String(raw["placeSlug"]) : undefined,
    tags: Array.isArray(raw["tags"])
      ? (raw["tags"].filter((t): t is string => typeof t === "string"))
      : undefined,
    extractedBy: (raw["extractedBy"] as Program["extractedBy"]) ?? "manual",
    confidence:
      typeof raw["confidence"] === "number" ? raw["confidence"] : undefined,
    postedBy: String(raw["postedBy"] ?? ""),
    postedByHandle: raw["postedByHandle"]
      ? String(raw["postedByHandle"])
      : undefined,
    createdAt: toIso(raw["createdAt"]) ?? new Date().toISOString(),
    updatedAt: toIso(raw["updatedAt"]),
  };
}

// ── Create ──────────────────────────────────────────────────────────

export async function createProgram(
  draft: ProgramDraftInput,
  poster: { uid: string; handle?: string | null },
): Promise<Program> {
  const now = FieldValue.serverTimestamp();
  const payload: Record<string, unknown> = {
    title: draft.title,
    summary: draft.summary ?? "",
    url: draft.url,
    source: draft.source,
    category: draft.category,
    extractedBy: draft.extractedBy,
    postedBy: poster.uid,
    createdAt: now,
    updatedAt: now,
  };
  if (poster.handle) {
    payload["postedByHandle"] = poster.handle;
  }
  if (draft.host) {
    payload["host"] = draft.host;
  }
  if (draft.imageUrl) {
    payload["imageUrl"] = draft.imageUrl;
  }
  if (draft.startAt) {
    payload["startAt"] = draft.startAt;
  }
  if (draft.endAt) {
    payload["endAt"] = draft.endAt;
  }
  if (draft.location) {
    payload["location"] = draft.location;
  }
  if (draft.placeSlug) {
    payload["placeSlug"] = draft.placeSlug;
  }
  if (draft.tags && draft.tags.length > 0) {
    payload["tags"] = draft.tags;
  }
  if (typeof draft.confidence === "number") {
    payload["confidence"] = draft.confidence;
  }
  const docRef = await ref().add(payload);
  const snap = await docRef.get();
  const created = toProgram(snap);
  if (!created) {
    throw new Error("Failed to load created program");
  }
  return created;
}

// ── Get / List ──────────────────────────────────────────────────────

export async function getProgram(id: string): Promise<Program | null> {
  const snap = await ref().doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return toProgram(snap);
}

export interface ListProgramsOptions {
  placeSlug?: string;
  category?: ProgramCategory;
  limit?: number;
  /** Only programs whose startAt >= now (or have no startAt). */
  upcomingOnly?: boolean;
}

export async function listPrograms(
  opts: ListProgramsOptions = {},
): Promise<Program[]> {
  const limit = Math.max(1, Math.min(opts.limit ?? 60, 200));
  let q: Query = ref();
  if (opts.placeSlug) {
    q = q.where("placeSlug", "==", opts.placeSlug);
  }
  if (opts.category) {
    q = q.where("category", "==", opts.category);
  }
  // Order by createdAt desc — newest posted first.
  // (Mixing placeSlug + createdAt requires a composite index; if missing,
  // fall back to client-side sort. Try the indexed query first.)
  try {
    q = q.orderBy("createdAt", "desc").limit(limit);
    const snap = await q.get();
    const items = snap.docs
      .map(toProgram)
      .filter((p): p is Program => p !== null);
    return filterUpcoming(items, opts.upcomingOnly);
  } catch {
    const snap = await ref().limit(limit).get();
    let items = snap.docs
      .map(toProgram)
      .filter((p): p is Program => p !== null);
    if (opts.placeSlug) {
      items = items.filter((p) => p.placeSlug === opts.placeSlug);
    }
    if (opts.category) {
      items = items.filter((p) => p.category === opts.category);
    }
    items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return filterUpcoming(items, opts.upcomingOnly);
  }
}

function filterUpcoming(
  items: Program[],
  upcomingOnly: boolean | undefined,
): Program[] {
  if (!upcomingOnly) {
    return items;
  }
  const nowIso = new Date().toISOString();
  return items.filter((p) => !p.startAt || p.startAt >= nowIso);
}

// ── Delete (owner or admin only — caller checks) ────────────────────

export async function deleteProgram(id: string): Promise<void> {
  await ref().doc(id).delete();
}
