import "server-only";

import type { StoredCheck } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { readSharedColumns } from "./store";
import { visibleToLinks } from "./visibility";

import { listChecks } from "@/projectImport/store";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * The only way a page or API reaching someone who was sent a link reads an
 * owner's Results. A connection's Result is left out unless the owner shared
 * its column; every other Result is as it was.
 */
export async function listChecksForLink(
  uid: string,
  db: Firestore = adminDb,
): Promise<StoredCheck[]> {
  const [checks, shared] = await Promise.all([
    listChecks(uid, db),
    readSharedColumns(uid, db),
  ]);
  return visibleToLinks(checks, shared);
}
