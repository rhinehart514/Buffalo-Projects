import "server-only";

import {
  storedAgentSkillsSchema,
  type AgentSkill,
  type AgentSkillSource,
  type StoredAgentSkills,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { BuildConflict } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

// builders/{uid}/agentSkills/{source}   one document per source: its whole list

/** More than this many sources is a loop, not a person. */
export const SOURCE_LIMIT = 60;

const sources = (uid: string, db: Firestore) =>
  db.collection("builders").doc(uid).collection("agentSkills");

/** A source as a document id: `repo:owner/name` becomes `repo-owner__name`. */
export function sourceId(source: AgentSkillSource): string {
  return source.replace(":", "-").replace("/", "__").toLowerCase();
}

/** Replace one source's whole list. An empty list removes the source. */
export async function putAgentSkills(
  uid: string,
  source: AgentSkillSource,
  skills: AgentSkill[],
  { db = adminDb, now = new Date() }: { db?: Firestore; now?: Date } = {},
): Promise<StoredAgentSkills | null> {
  const ref = sources(uid, db).doc(sourceId(source));
  if (skills.length === 0) {
    await ref.delete();
    return null;
  }
  if (!(await ref.get()).exists) {
    const held = await sources(uid, db).limit(SOURCE_LIMIT).get();
    if (held.size >= SOURCE_LIMIT) {
      throw new BuildConflict(
        "That's as many places as agent skills can sync from.",
      );
    }
  }
  const stored: StoredAgentSkills = {
    source,
    skills,
    syncedAt: now.toISOString(),
  };
  await ref.set(stored);
  return stored;
}

/** Every source this person has synced, newest first. */
export async function listAgentSkills(
  uid: string,
  db: Firestore = adminDb,
): Promise<StoredAgentSkills[]> {
  const snapshot = await sources(uid, db).get();
  return snapshot.docs
    .flatMap((doc) => {
      const parsed = storedAgentSkillsSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => b.syncedAt.localeCompare(a.syncedAt));
}
