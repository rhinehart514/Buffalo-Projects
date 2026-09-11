import { adminDb } from "@/services/firebaseAdmin";

export interface DiscoverySavedSearch {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  createdAt: string | null;
  updatedAt: string | null;
}

interface DateLike {
  toDate(): Date;
}

function isDateLike(value: unknown): value is DateLike {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  );
}

function dateString(value: unknown): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (isDateLike(value)) {
    return value.toDate().toISOString();
  }
  return null;
}

export async function saveDiscoverySearch(
  orgId: string,
  input: { name: string; filters: Record<string, unknown> },
) {
  const ref = adminDb
    .collection("orgs")
    .doc(orgId)
    .collection("savedSearches")
    .doc();
  const now = new Date();
  await ref.set({ ...input, createdAt: now, updatedAt: now });
  return {
    id: ref.id,
    name: input.name,
    filters: input.filters,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  } satisfies DiscoverySavedSearch;
}

export async function listDiscoverySavedSearches(orgId: string) {
  const snapshot = await adminDb
    .collection("orgs")
    .doc(orgId)
    .collection("savedSearches")
    .get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: typeof data["name"] === "string" ? data["name"] : doc.id,
        filters:
          data["filters"] && typeof data["filters"] === "object"
            ? (data["filters"] as Record<string, unknown>)
            : {},
        createdAt: dateString(data["createdAt"]),
        updatedAt: dateString(data["updatedAt"]),
      } satisfies DiscoverySavedSearch;
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function deleteDiscoverySavedSearch(orgId: string, id: string) {
  const ref = adminDb
    .collection("orgs")
    .doc(orgId)
    .collection("savedSearches")
    .doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return false;
  }
  await ref.delete();
  return true;
}
