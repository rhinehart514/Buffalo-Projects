import {
  recordSourceSchema,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type {
  DocumentReference,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { RecordRuleBroken, sha256, sourceKey } from "./core";
import { namesOfHost } from "./sharedHosts";

/*
 * Which project holds an address. A claim counts only while its project and
 * its source are both there: one a deletion left behind is free to take.
 */

export interface SourceHolder {
  readonly projectId: string;
  readonly source: RecordSource;
}

/**
 * A page on a shared host was once claimed as the whole host
 * ("site:instagram.com"), under the name it was pasted with. That claim stands
 * for the one page it was saved for.
 */
function wholeHostKeys(key: string): readonly string[] {
  const slash = key.startsWith("site:") ? key.indexOf("/") : -1;
  return slash > 0
    ? namesOfHost(key.slice("site:".length, slash)).map(
        (host) => `site:${host}`,
      )
    : [];
}

/** Whether a source is this address, read again from what was pasted. */
function isAddress(source: RecordSource, key: string): boolean {
  try {
    return sourceKey(source.kind, source.url ?? source.label) === key;
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return false;
    }
    throw error;
  }
}

/** Who holds each of these addresses, by key; an address nobody holds is left out. */
export async function holdersOf(
  db: Firestore,
  keys: readonly string[],
  tx?: Transaction,
): Promise<Map<string, SourceHolder>> {
  const held = new Map<string, SourceHolder>();
  const asked = [...new Set(keys)].flatMap((key) =>
    [key, ...wholeHostKeys(key)].map((stored) => ({ key, stored })),
  );
  if (asked.length === 0) {
    return held;
  }
  const readAll = (refs: DocumentReference[]) =>
    tx ? tx.getAll(...refs) : db.getAll(...refs);
  const claims = await readAll(
    asked.map(({ stored }) =>
      db.collection(RECORD_COLLECTIONS.sourceKeys).doc(sha256(stored)),
    ),
  );
  const found = asked.flatMap(({ key, stored }, index) => {
    const claim = claims[index];
    return claim?.exists
      ? [
          {
            key,
            whole: stored !== key,
            projectId: String(claim.get("projectId")),
            sourceId: String(claim.get("sourceId")),
          },
        ]
      : [];
  });
  if (found.length === 0) {
    return held;
  }
  const behind = await readAll(
    found.flatMap(({ projectId, sourceId }) => [
      projectRef(db, projectId),
      child(db, projectId, RECORD_COLLECTIONS.sources, sourceId),
    ]),
  );
  found.forEach(({ key, whole, projectId }, index) => {
    const source = behind[index * 2]?.exists
      ? recordSourceSchema.safeParse(behind[index * 2 + 1]?.data()).data
      : undefined;
    if (source && !held.has(key) && (!whole || isAddress(source, key))) {
      held.set(key, { projectId, source });
    }
  });
  return held;
}

/** Who holds one address; null when nobody does. */
export async function holderOfKey(
  db: Firestore,
  key: string,
  tx?: Transaction,
): Promise<SourceHolder | null> {
  return (await holdersOf(db, [key], tx)).get(key) ?? null;
}

/** Whether any project holds this source, without saying whose. */
export async function sourceIsHeld(
  db: Firestore,
  kind: SourceKind,
  ref: string,
): Promise<boolean> {
  return (await holderOfKey(db, sourceKey(kind, ref))) !== null;
}

/** Let go of every address and waiting note a project holds, and of nobody else's. */
export async function releaseClaimsOf(
  db: Firestore,
  projectId: string,
): Promise<void> {
  const claims = await db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .where("projectId", "==", projectId)
    .get();
  for (const { ref } of claims.docs) {
    await db.runTransaction(async (tx) => {
      // Another project may have taken it over since it was listed.
      if ((await tx.get(ref)).get("projectId") === projectId) {
        tx.delete(ref);
      }
    });
  }
}
