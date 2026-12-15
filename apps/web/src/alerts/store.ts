import type { Auth } from "firebase-admin/auth";
import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  AlertPreferencesSchema,
  MAX_SAVED_SEARCHES,
  OPTED_OUT,
  SavedSearchSchema,
  type AlertPreferences,
  type SavedSearch,
} from "./contracts";

import type { PublicSearchMode } from "@/map/publicSearch";
import type { PublicSearchIntent } from "@/map/searchContract";
import { savedOpportunityOwners } from "@/next-steps/savedOwners";
import { logger } from "@/utils/logger";

/** Everything the digest needs to know about one person, minus their address. */
export interface Subscriber {
  uid: string;
  preferences: AlertPreferences;
  searches: SavedSearch[];
  /** Saved map ids (`event:<id>`) that have an alert in this run. */
  savedEventIds: string[];
  /** Rows they marked "not for me" on Your week: never emailed either. */
  hiddenKeys?: readonly string[];
}

export interface AlertsStore {
  listSearches(uid: string): Promise<SavedSearch[]>;
  /** Null when the person already has `MAX_SAVED_SEARCHES`. */
  addSearch(
    uid: string,
    search: Omit<SavedSearch, "id">,
  ): Promise<SavedSearch | null>;
  removeSearch(uid: string, id: string): Promise<void>;
  updateSearchIntent(
    uid: string,
    id: string,
    intent: PublicSearchIntent,
    mode: PublicSearchMode,
  ): Promise<void>;
  readPreferences(uid: string): Promise<AlertPreferences | null>;
  /** Keeps `checkedThrough`, so changing frequency never resends old matches. */
  writePreferences(
    uid: string,
    choice: Pick<AlertPreferences, "frequency" | "savedEventAlerts">,
  ): Promise<void>;
  markChecked(uid: string, through: string): Promise<void>;
  /** People with saved searches, plus owners of `savedEventIds`. */
  loadSubscribers(savedEventIds: readonly string[]): Promise<Subscriber[]>;
  /** Verified addresses only, so nobody can subscribe someone else. */
  recipients(uids: readonly string[]): Promise<Map<string, string>>;
}

const GET_USERS_LIMIT = 100;

/** A row marked "not for me" on Your week (builders/{uid}/weekHidden). */
const HiddenRowSchema = z.object({ key: z.string() });

function chunks<T>(values: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function parseSearch(id: string, data: DocumentData): SavedSearch | null {
  const parsed = SavedSearchSchema.safeParse({
    ...data,
    id,
  });
  if (!parsed.success) {
    logger.warn("Skipping an unreadable saved search", { id });
    return null;
  }
  return parsed.data;
}

export function firestoreAlertsStore(db: Firestore, auth: Auth): AlertsStore {
  const home = (uid: string) => db.collection("builders").doc(uid);
  const searches = (uid: string) => home(uid).collection("savedSearches");
  const preferences = (uid: string) =>
    home(uid).collection("privateContext").doc("alerts");

  async function readPreferences(
    uid: string,
  ): Promise<AlertPreferences | null> {
    const snapshot = await preferences(uid).get();
    if (!snapshot.exists) {
      return null;
    }
    const parsed = AlertPreferencesSchema.safeParse(snapshot.data());
    return parsed.success ? parsed.data : null;
  }

  return {
    async listSearches(uid) {
      const snapshot = await searches(uid).orderBy("createdAt", "desc").get();
      return snapshot.docs.flatMap((doc) => {
        const search = parseSearch(doc.id, doc.data());
        return search ? [search] : [];
      });
    },

    async addSearch(uid, search) {
      const collection = searches(uid);
      return db.runTransaction(async (transaction) => {
        const existing = await transaction.get(collection);
        if (existing.size >= MAX_SAVED_SEARCHES) {
          return null;
        }
        const ref = collection.doc();
        transaction.set(ref, search);
        return { ...search, id: ref.id };
      });
    },

    async removeSearch(uid, id) {
      await searches(uid).doc(id).delete();
    },

    async updateSearchIntent(uid, id, intent, mode) {
      await searches(uid).doc(id).update({ intent, mode });
    },

    readPreferences,

    async writePreferences(uid, choice) {
      const current = await readPreferences(uid);
      const next: AlertPreferences = {
        ...OPTED_OUT,
        ...current,
        ...choice,
        updatedAt: new Date().toISOString(),
      };
      await preferences(uid).set(next);
    },

    async markChecked(uid, through) {
      await preferences(uid).update({ checkedThrough: through });
    },

    async loadSubscribers(savedEventIds) {
      const byUid = new Map<
        string,
        { searches: SavedSearch[]; saved: string[] }
      >();
      const entry = (uid: string) => {
        let value = byUid.get(uid);
        if (!value) {
          value = { searches: [], saved: [] };
          byUid.set(uid, value);
        }
        return value;
      };
      const saved = await db.collectionGroup("savedSearches").get();
      for (const doc of saved.docs) {
        const uid = doc.ref.parent.parent?.id;
        const search = parseSearch(doc.id, doc.data());
        if (uid && search) {
          entry(uid).searches.push(search);
        }
      }
      for (const { uid, id } of await savedOpportunityOwners(
        db,
        savedEventIds,
      )) {
        entry(uid).saved.push(id);
      }
      const hidden = new Map<string, string[]>();
      const rows = await db.collectionGroup("weekHidden").get();
      for (const doc of rows.docs) {
        const uid = doc.ref.parent.parent?.id;
        const marked = HiddenRowSchema.safeParse(doc.data());
        if (uid && byUid.has(uid) && marked.success) {
          hidden.set(uid, [...(hidden.get(uid) ?? []), marked.data.key]);
        }
      }
      const uids = [...byUid.keys()];
      const refs = uids.map(preferences);
      const snapshots = refs.length ? await db.getAll(...refs) : [];
      return snapshots.flatMap((snapshot, index) => {
        const uid = uids[index];
        const parsed = AlertPreferencesSchema.safeParse(snapshot.data());
        const value = uid ? byUid.get(uid) : undefined;
        if (!uid || !value || !parsed.success) {
          return [];
        }
        return [
          {
            uid,
            preferences: parsed.data,
            searches: value.searches,
            savedEventIds: value.saved,
            hiddenKeys: hidden.get(uid) ?? [],
          },
        ];
      });
    },

    async recipients(uids) {
      const addresses = new Map<string, string>();
      for (const batch of chunks(uids, GET_USERS_LIMIT)) {
        const result = await auth.getUsers(batch.map((uid) => ({ uid })));
        for (const user of result.users) {
          if (user.email && user.emailVerified && !user.disabled) {
            addresses.set(user.uid, user.email);
          }
        }
      }
      return addresses;
    },
  };
}
