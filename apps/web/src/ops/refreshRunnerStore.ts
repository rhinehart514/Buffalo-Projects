/**
 * Firestore and mail wiring for the refresh runner. Kept apart from
 * refreshRunner.ts so the decisions stay pure.
 */
import { alertAdmins } from "./alerts";
import {
  LEASE_DOC,
  refreshFailureAlertText,
  RUNS_COLLECTION,
  type LeaseState,
  type LeaseStore,
  type RefreshRunRecord,
} from "./refreshRunner";

export interface RunStore {
  save(record: Partial<RefreshRunRecord> & { runId: string }): Promise<void>;
}

export interface RefreshStores {
  lease: LeaseStore;
  runs: RunStore;
}

export async function refreshStores(): Promise<RefreshStores> {
  const { adminDb } = await import("@/services/firebaseAdmin");
  const leaseRef = adminDb.doc(LEASE_DOC);
  return {
    lease: {
      update: (change) =>
        adminDb.runTransaction(async (tx) => {
          const snapshot = await tx.get(leaseRef);
          const { next, result } = change(
            snapshot.exists ? (snapshot.data() as LeaseState) : null,
          );
          if (next) {
            tx.set(leaseRef, next);
          }
          return result;
        }),
    },
    runs: {
      save: async (record) => {
        await adminDb
          .collection(RUNS_COLLECTION)
          .doc(record.runId)
          .set(record, { merge: true });
      },
    },
  };
}

/** Tells the admins how a run ended. Never throws; false when nobody was told. */
export async function sendRefreshAlert(
  record: RefreshRunRecord,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<boolean> {
  try {
    const outcome = await alertAdmins(
      `Refresh ${record.runId}`,
      {
        subject: `Buffalo Projects refresh ${record.status} (${record.runner})`,
        text: refreshFailureAlertText(record),
      },
      env,
    );
    return outcome === "sent";
  } catch (error) {
    console.error("Refresh alert could not be sent", error);
    return false;
  }
}
