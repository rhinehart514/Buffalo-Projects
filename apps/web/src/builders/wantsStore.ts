import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { type Want, wantsOf } from "./wants";

// builders/{uid}/privateContext/wants   what they want from Buffalo

const storedWantsSchema = z.object({ wants: z.array(z.string()) });

const wantsDoc = (db: Firestore, uid: string) =>
  db.collection("builders").doc(uid).collection("privateContext").doc("wants");

/** What this person said they want from Buffalo; empty until they say. */
export async function readWants(db: Firestore, uid: string): Promise<Want[]> {
  const snapshot = await wantsDoc(db, uid).get();
  return wantsOf(storedWantsSchema.safeParse(snapshot.data()).data?.wants);
}

/** Replaces what they said before. */
export async function writeWants(
  db: Firestore,
  uid: string,
  wants: readonly Want[],
  now: Date,
): Promise<void> {
  await wantsDoc(db, uid).set({ wants: wantsOf(wants), at: now.toISOString() });
}
