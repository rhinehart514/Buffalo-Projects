import "server-only";

import { JOB_REPORTS_COLLECTION } from "./schema";
import { createJobReportStore } from "./store";

import { adminDb } from "@/services/firebaseAdmin";

export const jobReportStore = createJobReportStore({
  add: async (record) => {
    await adminDb.collection(JOB_REPORTS_COLLECTION).add(record);
  },
  listSince: async (since, limit) => {
    const snapshot = await adminDb
      .collection(JOB_REPORTS_COLLECTION)
      .where("createdAt", ">=", since)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
  },
});
