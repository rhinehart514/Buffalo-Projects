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
 * The event's lineup terms when it is native: one an Organization's Team
 * posted with sign-up on its page. Read from every record the index holds,
 * not only upcoming ones, so a lineup still answers the night it runs.
 */
export async function lineupEventFor(
  eventId: string,
): Promise<LineupEvent | null> {
  return (await nativeEvent(eventId))?.lineup ?? null;
}

/** A native event's name and host for the stage screen, with its terms. */
export async function nativeEvent(eventId: string): Promise<{
  readonly name: string;
  readonly host: string;
  readonly lineup: LineupEvent;
} | null> {
  await syncLiveEvents();
  const record = currentEventRecords().records.find(
    (candidate) => candidate.id === eventId,
  );
  const lineup = record ? lineupTerms(record) : null;
  return record && lineup
    ? { name: record.name, host: record.host, lineup }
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

/** The Team that speaks for the Organization runs its lineup (ADR 0005). */
export async function isLineupHost(
  uid: string,
  event: LineupEvent,
): Promise<boolean> {
  if (event.host.kind === "person") {
    return event.host.uid === uid;
  }
  const teamId = await teamForOrganization(event.host.organizationId);
  if (!teamId) {
    return false;
  }
  return (await teamMembers(teamId)).some((member) => member.uid === uid);
}
