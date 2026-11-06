import "server-only";
import { agentTaskSchema, type ProjectReference } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { ownerTaskCollection, projectTaskTarget } from "./lifecycle";
export async function readProjectAgentTasks(
  transaction: Transaction,
  reference: ProjectReference,
  database: Firestore,
) {
  const snapshot = await transaction.get(
    ownerTaskCollection(database, projectTaskTarget(reference))
      .orderBy("updatedAt", "desc")
      .limit(50),
  );
  return snapshot.docs.flatMap((document) => {
    const task = agentTaskSchema.safeParse(document.data());
    return task.success ? [task.data] : [];
  });
}
