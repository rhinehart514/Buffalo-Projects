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

/** Emails ADMIN_EMAILS through the shared SMTP transport. Never throws. */
export async function sendRefreshAlert(
  record: RefreshRunRecord,
): Promise<boolean> {
  const to = adminEmails();
  if (
    to.length === 0 ||
    !process.env["SMTP_USER"] ||
    !process.env["SMTP_PASS"]
  ) {
    console.error(
      `Refresh ${record.runId} ended with ${record.status}; no ADMIN_EMAILS or SMTP credentials to alert`,
    );
    return false;
  }
  try {
    const { transporter, SMTP_FROM } =
      await import("@/services/emailTransport");
    await transporter.sendMail({
      from: SMTP_FROM,
      to,
      subject: `Buffalo Projects refresh ${record.status} (${record.runner})`,
      text: refreshFailureAlertText(record),
    });
    return true;
  } catch (error) {
    console.error("Refresh alert could not be sent", error);
    return false;
  }
}
