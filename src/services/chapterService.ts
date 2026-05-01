// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — CHAPTER SERVICE
// Firestore CRUD for chapters collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Chapter, ChapterStatus } from "@/types/accelerator";

// ── Helpers ──────────────────────────────────────────────────────────

function chaptersRef() {
  return adminDb.collection("chapters");
}

function toChapter(doc: DocumentSnapshot): Chapter {
  const data = (doc.data() ?? {}) as Record<string, unknown>;

  return {
    id: doc.id,
    name: (data["name"] as string) ?? "",
    city: (data["city"] as string) ?? "",
    region: data["region"] as string | undefined,
    website: data["website"] as string | undefined,
    logoUrl: data["logoUrl"] as string | undefined,
    organizerUids: (data["organizerUids"] as string[]) ?? [],
    isFlagship: (data["isFlagship"] as boolean) ?? false,
    certification:
      (data["certification"] as Chapter["certification"]) ??
      "chapter-unverified",
    certificationLastEvaluatedAt:
      (
        data["certificationLastEvaluatedAt"] as
          | { toDate?: () => Date }
          | undefined
      )?.toDate?.() ?? undefined,
    forkedFrom: data["forkedFrom"] as string | undefined,
    playbookVersion: (data["playbookVersion"] as string) ?? "v1.0.0",
    startedAt:
      (data["startedAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    status: (data["status"] as ChapterStatus) ?? "active",
    stats: data["stats"] as Chapter["stats"] | undefined,
  };
}

// ── CRUD ─────────────────────────────────────────────────────────────

export async function getChapter(id: string): Promise<Chapter | null> {
  const doc = await chaptersRef().doc(id).get();
  if (!doc.exists) {
    return null;
  }
  return toChapter(doc);
}

export async function listChapters(
  status?: ChapterStatus,
): Promise<Chapter[]> {
  let q = chaptersRef().orderBy("name", "asc");
  if (status) {
    q = chaptersRef().where("status", "==", status).orderBy("name", "asc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => toChapter(d));
}

export async function createChapter(
  data: {
    id: string;
    name: string;
    city: string;
    region?: string;
    website?: string;
    logoUrl?: string;
    isFlagship?: boolean;
    forkedFrom?: string;
    playbookVersion?: string;
    organizerUids: string[];
  },
): Promise<Chapter> {
  const now = FieldValue.serverTimestamp();

  const chapter = {
    id: data.id,
    name: data.name.trim(),
    city: data.city.trim(),
    region: data.region?.trim() ?? null,
    website: data.website?.trim() ?? null,
    logoUrl: data.logoUrl ?? null,
    isFlagship: data.isFlagship ?? false,
    forkedFrom: data.forkedFrom ?? null,
    playbookVersion: data.playbookVersion ?? "v1.0.0",
    organizerUids: data.organizerUids,
    certification: "chapter-unverified" as const,
    status: "active" as const,
    stats: {
      totalBuilders: 0,
      totalAlumni: 0,
    },
    startedAt: now,
    createdAt: now,
  };

  await chaptersRef().doc(data.id).set(chapter);

  return {
    id: data.id,
    name: data.name.trim(),
    city: data.city.trim(),
    region: data.region?.trim() || undefined,
    website: data.website?.trim() || undefined,
    logoUrl: data.logoUrl || undefined,
    organizerUids: data.organizerUids,
    isFlagship: data.isFlagship ?? false,
    certification: "chapter-unverified" as const,
    forkedFrom: data.forkedFrom,
    playbookVersion: data.playbookVersion ?? "v1.0.0",
    startedAt: new Date(),
    status: "active" as const,
    stats: { totalBuilders: 0, totalAlumni: 0 },
  };
}

export async function updateChapter(
  id: string,
  data: Partial<
    Pick<
      Chapter,
      | "name"
      | "city"
      | "region"
      | "website"
      | "logoUrl"
      | "playbookVersion"
      | "status"
      | "organizerUids"
      | "stats"
    >
  >,
): Promise<void> {
  const updates: Record<string, unknown> = {};

  if (data.name !== undefined) {
    updates["name"] = data.name.trim();
  }
  if (data.city !== undefined) {
    updates["city"] = data.city.trim();
  }
  if (data.region !== undefined) {
    updates["region"] = data.region?.trim() || null;
  }
  if (data.website !== undefined) {
    updates["website"] = data.website?.trim() || null;
  }
  if (data.logoUrl !== undefined) {
    updates["logoUrl"] = data.logoUrl || null;
  }
  if (data.playbookVersion !== undefined) {
    updates["playbookVersion"] = data.playbookVersion;
  }
  if (data.status !== undefined) {
    updates["status"] = data.status;
  }
  if (data.organizerUids !== undefined) {
    updates["organizerUids"] = data.organizerUids;
  }
  if (data.stats !== undefined) {
    updates["stats"] = data.stats;
  }

  if (Object.keys(updates).length === 0) {
    return;
  }

  updates["updatedAt"] = FieldValue.serverTimestamp();

  await chaptersRef().doc(id).update(updates);
}

export async function chapterExists(id: string): Promise<boolean> {
  const doc = await chaptersRef().doc(id).get();
  return doc.exists;
}
