import type { RecordLoop } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { ActorGrant } from "./core";
import { onPipelineHopClosed } from "./pipelineStore";
import { keepRecipe } from "./recipeStore";

/**
 * What happens once an open item is closed and committed. Each capability
 * adds one line here; each follow-up is idempotent, so a retry never doubles
 * it, and a failing one is logged without undoing the close.
 */
export interface ClosedLoop {
  readonly grant: ActorGrant;
  readonly projectId: string;
  readonly loop: RecordLoop;
  readonly now: Date;
}

type FollowUp = (db: Firestore, closed: ClosedLoop) => Promise<void>;

const FOLLOW_UPS: readonly { readonly name: string; readonly run: FollowUp }[] =
  [
    { name: "pipeline", run: (db, closed) => onPipelineHopClosed(db, closed) },
    { name: "recipe", run: (db, closed) => keepRecipe(db, closed) },
  ];

export async function afterLoopClosed(
  db: Firestore,
  closed: ClosedLoop,
): Promise<void> {
  for (const followUp of FOLLOW_UPS) {
    try {
      await followUp.run(db, closed);
    } catch (error) {
      console.error(`[project-record] after close: ${followUp.name}`, error);
    }
  }
}
