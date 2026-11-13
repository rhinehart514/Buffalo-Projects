import type { PostedBy } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { adminDb } from "@/services/firebaseAdmin";

/** A builder's stored name, when it holds one worth showing. */
const storedName = z.string().trim().min(1);

/**
 * Who is posting, from the authenticated caller and nothing the caller wrote:
 * the signed-in session (`owner`) is the user, an API key (`agent`) is that
 * key's owner. Callers never supply this; request bodies have no such field.
 */
export async function callerPoster(
  uid: string,
  actor: "owner" | "agent",
  db: Firestore = adminDb,
): Promise<PostedBy> {
  const snapshot = await db.collection("builders").doc(uid).get();
  const stored = storedName.safeParse(snapshot.data()?.["name"]);
  const name = stored.success ? stored.data : "the owner";
  return actor === "agent"
    ? { kind: "key", id: uid, name: `${name}'s API key` }
    : { kind: "user", id: uid, name };
}

/**
 * A hand-off's result is posted by the agent that claimed it. Buffalo
 * Projects recorded that claim from the authenticated caller; a result on a
 * hand-off nobody claimed falls back to whoever posted it.
 */
export function handoffPoster(
  claimedBy: string | undefined,
  caller: PostedBy,
): PostedBy {
  const agent = claimedBy?.trim().slice(0, 80);
  return agent ? { kind: "agent", id: agent, name: agent } : caller;
}
