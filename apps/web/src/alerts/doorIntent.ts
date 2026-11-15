import "server-only";

import type { z } from "zod";

import { OPTED_OUT } from "./contracts";
import { EmailSignupSchema } from "./emailSubscriptions";
import { mutateAlerts } from "./ownerWorkflow";
import { sameAlertQuery } from "./searchIdentity";
import { firestoreAlertsStore, type AlertsStore } from "./store";

import type { DoorIntentContext, DoorIntentHandler } from "@/emailDoor/intents";
import { buildLocalSearchIntent } from "@/map/publicSearch";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

/**
 * A search someone wants emailed, typed where they found it. Same limits as
 * the old email form, because these words are quoted back in email.
 */
export const alertDoorPayloadSchema = EmailSignupSchema.pick({
  query: true,
  layers: true,
  frequency: true,
});
export type AlertDoorPayload = z.input<typeof alertDoorPayloadSchema>;

/**
 * Save the search to the signed-in account. Opening the link proved the
 * inbox, which is what the old confirmation email was for, so the digest may
 * send from here on (to the verified address, with the usual unsubscribe).
 * Reads the words locally, with no AI spend; the digest upgrades them. The
 * chosen cadence applies only when the person had no alert settings yet.
 */
export async function finishAlertDoor(
  payload: z.output<typeof alertDoorPayloadSchema>,
  { uid }: DoorIntentContext,
  store: AlertsStore = firestoreAlertsStore(adminDb, adminAuth),
  now: () => string = () => new Date().toISOString(),
): Promise<{ said: string }> {
  const { query, layers, frequency } = payload;
  const [existing, hadPreferences] = await Promise.all([
    store.listSearches(uid),
    store.readPreferences(uid),
  ]);
  const wording =
    layers.length === 1 && layers[0] === "event" ? "events" : "jobs and events";
  if (existing.some((search) => sameAlertQuery(search.query, query))) {
    return { said: `Already emailing you new matches for “${query}”.` };
  }
  const result = await mutateAlerts(
    {
      store,
      interpret: (words) =>
        Promise.resolve({
          intent: buildLocalSearchIntent(words),
          mode: "local",
          unsure: [],
        }),
      now,
    },
    uid,
    { action: "save-search", query, layers },
  );
  if (result.kind === "full") {
    return { said: result.message };
  }
  if (!hadPreferences) {
    await store.writePreferences(uid, {
      ...OPTED_OUT,
      frequency,
      savedEventAlerts: false,
    });
  }
  return {
    said: `Saved. New ${wording} for “${query}” will email you ${frequency === "daily" ? "daily" : "weekly"}.`,
  };
}

/** The registered handler: validates the payload from the link, then finishes. */
export const alertDoor: DoorIntentHandler = (payload, context) =>
  alertDoorPayloadSchema
    .parseAsync(payload)
    .then((valid) => finishAlertDoor(valid, context));
