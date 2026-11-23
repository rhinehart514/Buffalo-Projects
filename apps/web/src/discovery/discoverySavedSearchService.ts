import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { z } from "zod";

import {
  storedSavedSearchFiltersSchema,
  type SavedSearchFilters,
} from "@/discovery/discoverySearchContract";
import { adminDb } from "@/services/firebaseAdmin";

export interface DiscoverySavedSearch {
  id: string;
  name: string;
  filters: SavedSearchFilters;
  createdAt: string | null;
  updatedAt: string | null;
}

function dateString(value: Date | Timestamp | null): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value?.toDate().toISOString() ?? null;
}

const savedSearchRecordSchema = z.object({
  name: z.string().optional(),
  filters: storedSavedSearchFiltersSchema.catch({}),
  createdAt: z
    .union([z.date(), z.instanceof(Timestamp)])
    .nullable()
    .catch(null),
  updatedAt: z
    .union([z.date(), z.instanceof(Timestamp)])
    .nullable()
    .catch(null),
});

export async function saveDiscoverySearch(
  orgId: string,
  input: { name: string; filters: SavedSearchFilters },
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
      const data: DocumentData = doc.data();
      const record = savedSearchRecordSchema.parse(data);
      return {
        id: doc.id,
        name: record.name ?? doc.id,
        filters: record.filters,
        createdAt: dateString(record.createdAt),
        updatedAt: dateString(record.updatedAt),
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
