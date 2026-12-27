import type { AccountKept } from "@buffalo/schema";
import type { Firestore, Query } from "firebase-admin/firestore";
import { z } from "zod";

import { ACCOUNT_LINKS, EMAIL_KEYED_COLLECTIONS } from "./deletion";

import type { LinkedCount } from "@/domain/personalData";
import { DOOR_REQUESTS_COLLECTION } from "@/emailDoor/personalData";
import { SAVED_OPPORTUNITIES } from "@/next-steps/savedOwners";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { teamMembers, teamsOf } from "@/teams/store";

/** Where the new app keeps a person's list (`whole/saved.ts`), under `builders/{uid}`. */
const WHOLE_COLLECTION = "whole";

async function count(query: Query) {
  return (await query.count().get()).data().count;
}

/** Counted from the same list deletion goes by, so the two can't differ. */
async function linkedCount(db: Firestore, uid: string, shownAs: LinkedCount) {
  const counts = await Promise.all(
    ACCOUNT_LINKS.filter((link) => link.shownAs === shownAs).flatMap(
      ({ collection, fields }) =>
        fields.map((field) =>
          count(db.collection(collection).where(field, "==", uid)),
        ),
    ),
  );
  return counts.reduce((sum, value) => sum + value, 0);
}

/**
 * What is kept about a person and what deleting the account would do, counted
 * by the same rules the deletion follows (`deletionWorkflow.ts`): a project or
 * team nobody else is on is deleted, one shared with others is left, agent
 * keys stop working and are deleted, and the builder tree (profile, saved
 * items, saved searches, what they kept in the new app), every follow, Organization request, share link,
 * order sent to them, email sign-up and unused sign-in link go. Read only; it changes nothing.
 */
export async function accountDeletionPreview(
  db: Firestore,
  uid: string,
  email: string | null = null,
): Promise<AccountKept> {
  const home = db.collection("builders").doc(uid);
  const address = email?.trim().toLowerCase() ?? null;
  const [
    projects,
    keys,
    savedItems,
    savedSearches,
    applications,
    agentCalls,
    nights,
    finishedHandoffs,
    photos,
    follows,
    teams,
    organizationRequests,
    shareLinks,
    orders,
    scoutAnswers,
    emailSignups,
    signInLinks,
  ] = await Promise.all([
    db
      .collection(RECORD_COLLECTIONS.projects)
      .where("memberIds", "array-contains", uid)
      .get(),
    db
      .collection(RECORD_COLLECTIONS.agentKeys)
      .where("holderId", "==", uid)
      .get(),
    Promise.all(
      [SAVED_OPPORTUNITIES, WHOLE_COLLECTION].map((name) =>
        count(home.collection(name)),
      ),
    ),
    count(home.collection("savedSearches")),
    count(home.collection("applications")),
    count(
      db.collection(RECORD_COLLECTIONS.agentCalls).doc(uid).collection("calls"),
    ),
    linkedCount(db, uid, "nights"),
    linkedCount(db, uid, "finishedHandoffs"),
    linkedCount(db, uid, "photos"),
    linkedCount(db, uid, "follows"),
    teamsOf(uid, db),
    linkedCount(db, uid, "organizationRequests"),
    linkedCount(db, uid, "shareLinks"),
    linkedCount(db, uid, "orders"),
    linkedCount(db, uid, "scoutAnswers"),
    address ? emailSignupsOf(db, address) : 0,
    address
      ? count(
          db.collection(DOOR_REQUESTS_COLLECTION).where("email", "==", address),
        )
      : 0,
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
    savedItems: savedItems.reduce((sum, kept) => sum + kept, 0),
    savedSearches,
    applications,
    agentCalls,
    nights,
    finishedHandoffs,
    photos,
    follows,
    teamsDeleted,
    teamsLeft: teams.length - teamsDeleted,
    organizationRequests,
    shareLinks,
    orders,
    scoutAnswers,
    emailSignups,
    signInLinks,
  };
}

/** Sign-ups the address still gets email from; an unsubscribed row holds no address. */
async function emailSignupsOf(db: Firestore, address: string) {
  const counts = await Promise.all(
    EMAIL_KEYED_COLLECTIONS.map((collection) =>
      count(
        db
          .collection(collection)
          .where("email", "==", address)
          .where("status", "in", ["pending", "active"]),
      ),
    ),
  );
  return counts.reduce((sum, value) => sum + value, 0);
}
