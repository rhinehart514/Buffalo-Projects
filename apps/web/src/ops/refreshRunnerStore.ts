/**
 * Firestore and mail wiring for the refresh runner. Kept apart from
 * refreshRunner.ts so the decisions stay pure and the routes and the CLI can
 * swap these out in tests.
 */
import {
  adminEmails,
  LEASE_DOC,
  refreshFailureAlertText,
  RUNS_COLLECTION,
  type LeaseState,
  type LeaseStore,
  type RefreshRunRecord,
} from "./refreshRunner";

import { configuredMailer } from "@/services/mailer";

export interface RunStore {
  get(runId: string): Promise<RefreshRunRecord | null>;
  save(record: Partial<RefreshRunRecord> & { runId: string }): Promise<void>;
}

export interface RefreshStores {
  lease: LeaseStore;
  runs: RunStore;
  peekLease(): Promise<LeaseState | null>;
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
    peekLease: async () => {
      const snapshot = await leaseRef.get();
      return snapshot.exists ? (snapshot.data() as LeaseState) : null;
    },
    runs: {
      get: async (runId) => {
        const snapshot = await adminDb
          .collection(RUNS_COLLECTION)
          .doc(runId)
          .get();
        return snapshot.exists ? (snapshot.data() as RefreshRunRecord) : null;
      },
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
  const to = adminEmails(env["ADMIN_EMAILS"]);
  const mailer = to.length > 0 ? await configuredMailer(env) : null;
  if (!mailer) {
    console.error(
      `Refresh ${record.runId} ended with ${record.status}; no ADMIN_EMAILS or mail provider to alert`,
    );
    return false;
  }
  try {
    await mailer.send({
      to,
      subject: `Buffalo Projects refresh ${record.status}${record.status === "success" && record.testFailure ? ", tests failed" : ""} (${record.runner})`,
      text: refreshFailureAlertText(record),
    });
    return true;
  } catch (error) {
    console.error("Refresh alert could not be sent", error);
    return false;
  }
}
