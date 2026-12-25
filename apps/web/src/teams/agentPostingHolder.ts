import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { organizationPlaceIn } from "./store";

import type { PostingHolder } from "@/organizations/agentPosting";
import { splitLabel } from "@/projectRecord/agents";
import { listAgentKeys, liveAgentKeyIn } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * Which agent may keep an Organization's jobs, for `organizations/agentPosting`:
 * it needs the key from the project record and the person's place on the
 * Organization's team, both of which sit above that folder.
 */

/** A key limited to some projects reads those and nothing else of theirs. */
const mayHold = (key: {
  projectIds: string[] | null;
  scopes: readonly string[];
}) => key.projectIds === null && key.scopes.includes("read");

export function agentPostingHolder(db: Firestore = adminDb): PostingHolder {
  return async (tx, organizationId, holderId, keyId) => {
    const key = await liveAgentKeyIn(tx, db, holderId, keyId);
    if (!key || !mayHold(key)) {
      return null;
    }
    const place = await organizationPlaceIn(tx, db, organizationId, holderId);
    return place === "outside"
      ? null
      : { name: splitLabel(key.label).name, teamStamp: place?.stamp ?? null };
  };
}

/** The person's agents that could be switched on. */
export async function postingAgentsOf(
  uid: string,
  db: Firestore = adminDb,
): Promise<{ keyId: string; name: string }[]> {
  return (await listAgentKeys(db, uid))
    .filter((key) => !key.revokedAt && mayHold(key))
    .map((key) => ({ keyId: key.id, name: splitLabel(key.label).name }));
}
