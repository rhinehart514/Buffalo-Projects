/**
 * Firestore and mail wiring for the refresh runner. Kept apart from
 * refreshRunner.ts so the decisions stay pure.
 */
import { prepareOperationalAlert } from "./alerts";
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

/**
 * Emails ADMIN_EMAILS through the shared mailer (Resend, else SMTP). Never
 * throws.
 */
export async function sendRefreshAlert(
  record: RefreshRunRecord,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<boolean> {
  const delivery = await prepareOperationalAlert(
    {
      subject: `Buffalo Projects refresh ${record.status}${record.status === "success" && record.testFailure ? ", tests failed" : ""} (${record.runner})`,
      text: refreshFailureAlertText(record),
    },
    env,
  );
  if (delivery.status !== "ready") {
    console.error(
      `Refresh ${record.runId} ended with ${record.status}; no ADMIN_EMAILS or mail provider to alert`,
    );
    return false;
  }
  try {
    await delivery.send();
    return true;
  } catch (error) {
    console.error("Refresh alert could not be sent", error);
    return false;
  }
}
