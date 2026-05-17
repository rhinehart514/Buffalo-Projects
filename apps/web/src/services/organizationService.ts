// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ORGANIZATION SERVICE
// Firestore CRUD for organizations collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Organization, OrgStatus, OrgType } from "@/types/accelerator";

// ── Types ───────────────────────────────────────────────────────────

export interface CreateOrganizationData {
  name: string;
  slug: string;
  type: OrgType;
  contactName?: string;
  contactEmail?: string;
  websiteUrl?: string;
  linkedinUrl?: string;
  logoUrl?: string;
  description?: string;
  howToWork?: string;
  memberUids?: string[];
  createdBy: string;
}

export interface UpdateOrganizationData {
  name?: string;
  slug?: string;
  type?: OrgType;
  status?: OrgStatus;
  contactName?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  linkedinUrl?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  howToWork?: string | null;
  memberUids?: string[];
}

// ── Read ────────────────────────────────────────────────────────────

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

export async function listOrganizations(options?: {
  type?: OrgType;
  status?: OrgStatus;
  limit?: number;
}): Promise<Organization[]> {
  let query = adminDb.collection("organizations").orderBy("createdAt", "desc");

  if (options?.type) {
    query = query.where("type", "==", options.type);
  }
  if (options?.status) {
    query = query.where("status", "==", options.status);
  }

  const snap = await query.limit(options?.limit ?? 100).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Organization);
}

export async function getOrganizationBySlug(
  slug: string,
): Promise<Organization | null> {
  const snap = await adminDb
    .collection("organizations")
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty || !snap.docs[0]) {
    return null;
  }
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as Organization;
}

// ── Create ──────────────────────────────────────────────────────────

export async function createOrganization(
  data: CreateOrganizationData,
): Promise<Organization> {
  const orgRef = adminDb.collection("organizations").doc();
  const org = {
    name: data.name.trim(),
    slug: data.slug,
    type: data.type,
    status: "active" as OrgStatus,
    contactName: data.contactName?.trim() ?? null,
    contactEmail: data.contactEmail?.toLowerCase().trim() ?? null,
    websiteUrl: data.websiteUrl ?? null,
    linkedinUrl: data.linkedinUrl ?? null,
    logoUrl: data.logoUrl ?? null,
    description: data.description?.trim() ?? null,
    howToWork: data.howToWork?.trim() ?? null,
    memberUids: data.memberUids ?? [],
    createdBy: data.createdBy,
    createdAt: FieldValue.serverTimestamp(),
  };

  await orgRef.set(org);

  return {
    id: orgRef.id,
    ...org,
    createdAt: new Date(),
  } as Organization;
}

// ── Update ──────────────────────────────────────────────────────────

export async function updateOrganization(
  id: string,
  data: UpdateOrganizationData,
): Promise<void> {
  const updates: Record<string, unknown> = {};

  if (data.name !== undefined) {
    updates["name"] = data.name.trim();
  }
  if (data.slug !== undefined) {
    updates["slug"] = data.slug;
  }
  if (data.type !== undefined) {
    updates["type"] = data.type;
  }
  if (data.status !== undefined) {
    updates["status"] = data.status;
  }
  if (data.contactName !== undefined) {
    updates["contactName"] = data.contactName?.trim() ?? null;
  }
  if (data.contactEmail !== undefined) {
    updates["contactEmail"] = data.contactEmail?.toLowerCase().trim() ?? null;
  }
  if (data.websiteUrl !== undefined) {
    updates["websiteUrl"] = data.websiteUrl;
  }
  if (data.linkedinUrl !== undefined) {
    updates["linkedinUrl"] = data.linkedinUrl;
  }
  if (data.logoUrl !== undefined) {
    updates["logoUrl"] = data.logoUrl;
  }
  if (data.description !== undefined) {
    updates["description"] = data.description?.trim() ?? null;
  }
  if (data.howToWork !== undefined) {
    updates["howToWork"] = data.howToWork?.trim() ?? null;
  }
  if (data.memberUids !== undefined) {
    updates["memberUids"] = data.memberUids;
  }

  if (Object.keys(updates).length === 0) {
    return;
  }

  await adminDb.collection("organizations").doc(id).update(updates);
}
