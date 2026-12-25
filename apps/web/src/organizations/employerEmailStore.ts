import "server-only";

import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { ANSWER_FRESH_DAYS } from "@/organizationRecord/employerAnswer";
import { EMPLOYER_EMAILS_COLLECTION } from "@/organizationRecord/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";
import { DAY_MS } from "@/time/duration";

// employerEmails/{organizationId}   when we last emailed its people, and whether they said stop

/** At most one email in this long, whatever it is about: as often as answers go stale. */
const EMAIL_EVERY_DAYS = ANSWER_FRESH_DAYS;

const employerEmailsSchema = z.object({
  lastEmailedAt: z.string().datetime().nullable().default(null),
  stoppedAt: z.string().datetime().nullable().default(null),
});
type EmployerEmails = z.infer<typeof employerEmailsSchema>;

/**
 * The one count of emails to an Organization's people about its jobs. The
 * monthly question and a first ask both take their turn here, so together
 * they never pass one a month, and one "stop" ends both.
 */
export function createEmployerEmailStore(db: Firestore = adminDb) {
  const ref = (organizationId: string) =>
    db
      .collection(EMPLOYER_EMAILS_COLLECTION)
      .doc(encodeURIComponent(organizationId));
  const read = (snapshot: DocumentSnapshot): EmployerEmails =>
    employerEmailsSchema.parse(snapshot.data() ?? {});

  return {
    async get(organizationId: string): Promise<EmployerEmails> {
      return read(await ref(organizationId).get());
    },

    /**
     * Takes this month's turn, or returns null when it is used or they said
     * stop. Taken before sending, so a crash skips a month and never doubles
     * one. `release` gives it back when nothing went out.
     */
    async take(
      organizationId: string,
      now: Date,
    ): Promise<{ release: () => Promise<void> } | null> {
      const document = ref(organizationId);
      const before = await db.runTransaction(async (tx) => {
        const current = read(await tx.get(document));
        const since = current.lastEmailedAt
          ? now.getTime() - Date.parse(current.lastEmailedAt)
          : Infinity;
        if (current.stoppedAt || since < EMAIL_EVERY_DAYS * DAY_MS) {
          return null;
        }
        tx.set(document, { ...current, lastEmailedAt: now.toISOString() });
        return current;
      });
      return (
        before && {
          release: async () => {
            await document.update({ lastEmailedAt: before.lastEmailedAt });
          },
        }
      );
    },

    async setStopped(
      organizationId: string,
      stopped: boolean,
      now: Date = new Date(),
    ): Promise<void> {
      await ref(organizationId).set(
        { stoppedAt: stopped ? now.toISOString() : null },
        { merge: true },
      );
    },
  };
}
export type EmployerEmailStore = ReturnType<typeof createEmployerEmailStore>;
