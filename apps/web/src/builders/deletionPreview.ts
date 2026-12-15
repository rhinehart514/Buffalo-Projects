import type { Firestore, Query } from "firebase-admin/firestore";
import { z } from "zod";

import type { AccountDeletionPreview } from "./deletionPreviewContract";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { teamMembers, teamsOf } from "@/teams/store";

async function count(query: Query) {
  return (await query.count().get()).data().count;
}

/**
 * What deleting the account would do, counted from the person's own records
 * by the same rules the deletion follows (`deletionWorkflow.ts`): a project or
 * team nobody else is on is deleted, one shared with others is left, agent
 * keys are revoked, and the builder tree (profile, saved items, saved
 * searches) and every follow go. Read only; it changes nothing.
 */
export async function accountDeletionPreview(
  db: Firestore,
  uid: string,
): Promise<AccountDeletionPreview> {
  const home = db.collection("builders").doc(uid);
  const [projects, keys, savedItems, savedSearches, follows, teams] =
    await Promise.all([
      db
        .collection(RECORD_COLLECTIONS.projects)
        .where("memberIds", "array-contains", uid)
        .get(),
      db
        .collection(RECORD_COLLECTIONS.agentKeys)
        .where("holderId", "==", uid)
        .get(),
      count(home.collection("savedOpportunities")),
      count(home.collection("savedSearches")),
      count(db.collection("interests").where("uid", "==", uid)),
      teamsOf(uid, db),
    ]);
  let projectsDeleted = 0;
  for (const doc of projects.docs) {
    const memberIds = z.array(z.string()).safeParse(doc.get("memberIds"));
    if (memberIds.success && memberIds.data.every((id) => id === uid)) {
      projectsDeleted += 1;
    }
  }
  const teamSizes = await Promise.all(
    teams.map(async (team) => (await teamMembers(team.teamId, db)).length),
  );
  const teamsDeleted = teamSizes.filter((size) => size <= 1).length;
  return {
    projectsDeleted,
    projectsLeft: projects.docs.length - projectsDeleted,
    agentKeys: keys.docs.filter((doc) => !doc.get("revokedAt")).length,
    savedItems,
    savedSearches,
    follows,
    teamsDeleted,
    teamsLeft: teams.length - teamsDeleted,
  };
}
