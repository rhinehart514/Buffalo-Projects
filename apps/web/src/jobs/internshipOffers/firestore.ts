import "server-only";

import { INTERNSHIP_OFFERS_COLLECTION } from "./schema";
import { createInternshipOfferStore } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

/**
 * The production store, backed by the Admin SDK. Reads filter on status
 * alone and sort in memory, so no composite index is needed.
 */
export const internshipOfferStore = createInternshipOfferStore({
  add: async (record) => {
    const ref = await adminDb
      .collection(INTERNSHIP_OFFERS_COLLECTION)
      .add(record);
    return ref.id;
  },
  listByStatus: async (status, limit) => {
    const snapshot = await adminDb
      .collection(INTERNSHIP_OFFERS_COLLECTION)
      .where("status", "==", status)
      .limit(limit)
      .get();
    return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
  },
  get: async (id) => {
    const doc = await adminDb
      .collection(INTERNSHIP_OFFERS_COLLECTION)
      .doc(id)
      .get();
    return doc.exists ? { data: doc.data() } : null;
  },
  decide: async (id, status, decidedAt) => {
    await adminDb
      .collection(INTERNSHIP_OFFERS_COLLECTION)
      .doc(id)
      .update({ status, decidedAt });
  },
});
