import "server-only";

import type { DocumentData, Firestore } from "firebase-admin/firestore";

import {
  EMPTY_LINEUP,
  type Lineup,
  type LineupEvent,
  storedLineupSchema,
} from "./lineup";
import type { LineupStore } from "./lineupHandler";
import { currentEventRecords } from "./liveRecords";
import type { EventSourceRecord } from "./schema";
import { syncLiveEvents } from "./syncLiveEvents";

import { isOrganizationGrantActive } from "@/organizations/policy";
import { createOrganizationRepository } from "@/organizations/repository";
import { adminDb } from "@/services/firebaseAdmin";
import { teamForOrganization, teamMembers } from "@/teams/store";

/** One document per event: the ordered entries, "now" and whether it's done. */
const LINEUPS = "eventLineups";

function parsed(data: DocumentData | undefined): Lineup {
  const result = storedLineupSchema.safeParse(data);
  return result.success ? result.data : EMPTY_LINEUP;
}

export function firestoreLineupStore(db: Firestore = adminDb): LineupStore {
  const ref = (eventId: string) => db.collection(LINEUPS).doc(eventId);
  return {
    read: async (eventId) => parsed((await ref(eventId).get()).data()),
    update: (eventId, change) =>
      db.runTransaction(async (transaction) => {
        const target = ref(eventId);
        const next = change(parsed((await transaction.get(target)).data()));
        transaction.set(target, {
          eventId,
          entries: next.entries,
          nowId: next.nowId,
          done: next.done,
          updatedAt: new Date().toISOString(),
        });
        return next;
      }),
  };
}

/**
 * An event in the index with what it says about being native: an
 * Organization's posted lineup, read from every record the index holds (not
 * only upcoming ones), so a lineup still answers the night it runs.
 */
export async function indexedEvent(
  eventId: string,
  sync: () => Promise<void> = syncLiveEvents,
): Promise<{
  readonly name: string;
  readonly host: string;
  readonly lineup: LineupEvent | null;
} | null> {
  await sync();
  const record = currentEventRecords().records.find(
    (candidate) => candidate.id === eventId,
  );
  return record
    ? { name: record.name, host: record.host, lineup: lineupTerms(record) }
    : null;
}

function lineupTerms(record: EventSourceRecord): LineupEvent | null {
  const said = record.organizationRecord;
  if (!said?.posted || !said.lineup) {
    return null;
  }
  const startsAt = Date.parse(said.lineup.startsAt);
  if (!Number.isFinite(startsAt)) {
    return null;
  }
  const endsAt = said.lineup.endsAt ? Date.parse(said.lineup.endsAt) : NaN;
  return {
    host: { kind: "organization", organizationId: said.organizationId },
    slotMinutes: said.lineup.slotMinutes,
    startsAt,
    endsAt: Number.isFinite(endsAt) ? endsAt : null,
  };
}

/**
 * The Team that speaks for the Organization runs its lineup (ADR 0005), and
 * only while the Organization's record still names them: grants are the
 * authority, so a revoked, expired or viewer-only grant takes control away
 * even if the team membership is still on file.
 */
export async function isLineupHost(
  uid: string,
  event: LineupEvent,
  db: Firestore = adminDb,
  now: Date = new Date(),
): Promise<boolean> {
  // A person's event has one host: the person whose request was approved.
  if (event.host.kind === "person") {
    return event.host.uid === uid;
  }
  const { organizationId } = event.host;
  const teamId = await teamForOrganization(organizationId, db);
  if (!teamId) {
    return false;
  }
  const [members, grants] = await Promise.all([
    teamMembers(teamId, db),
    createOrganizationRepository(db)
      .listGrants(organizationId)
      .catch(() => []),
  ]);
  return (
    members.some((member) => member.uid === uid) &&
    grants.some(
      (grant) =>
        grant.subjectKind === "person" &&
        grant.subjectId === uid &&
        grant.role !== "viewer" &&
        isOrganizationGrantActive(grant, now),
    )
  );
}
