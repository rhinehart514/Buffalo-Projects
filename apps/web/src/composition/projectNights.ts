import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { nativeEventFor } from "@/composition/nativeEvents";
import { lineupOpen, type LineupEvent } from "@/events/lineup";
import { firestoreLineupStore, isLineupHost } from "@/events/lineupStore";
import { currentEventRecords } from "@/events/liveRecords";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { personGrant, readProjectSources } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";

/*
 * Projects and nights, for the person signed in: which native events their
 * projects can take a spot on, and the spots their projects hold. Composed at
 * read time from the index, the lineups and the project record; nothing is
 * stored here. A spot names its Project only on the lineup's private copy.
 */

/** A native event coming up: anyone can take a spot on its own page. */
export interface OpenNight {
  readonly eventId: string;
  readonly name: string;
  readonly host: string;
  readonly venue: string;
  readonly startsAt: string;
  readonly slotMinutes: number;
  readonly taken: number;
  readonly open: boolean;
  /** The signed-in person runs its lineup. */
  readonly yours: boolean;
  readonly path: string;
}

/** A spot one of this person's projects holds on a night. */
export interface ProjectSpot {
  readonly projectId: string;
  readonly eventId: string;
  readonly entryId: string;
  /** 1-based place in the lineup. */
  readonly position: number;
  /** "7:05 PM": the start plus the spots before it. An estimate. */
  readonly about: string;
}

const MAX_NIGHTS = 8;

/**
 * A project as it takes a spot: its own name and its public link, its site
 * first, then its repository. Null unless this person owns or works on it.
 */
export async function projectSpotFor(
  uid: string,
  projectId: string,
  db: Firestore = adminDb,
): Promise<{ readonly name: string; readonly link: string | null } | null> {
  try {
    const { project, sources } = await readProjectSources(
      db,
      personGrant(uid),
      projectId,
    );
    if (project.members[uid] === "viewer") {
      return null;
    }
    const linked = (kind: string) =>
      sources.find((source) => source.kind === kind && source.url)?.url ?? null;
    return {
      name: project.name,
      link: linked("site") ?? linked("deploy") ?? linked("repo"),
    };
  } catch {
    return null;
  }
}

function timeLabel(epoch: number): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  })
    .format(epoch)
    .replace(/[\u202f\u00a0]/gu, " ");
}

/** Native events from today on, soonest first. */
async function upcomingNative(today: string) {
  await syncLiveEvents();
  const candidates = currentEventRecords()
    .records.filter(
      (record) =>
        (record.startDate ?? "") >= today &&
        (record.id.startsWith("hosted-") ||
          Boolean(record.organizationRecord?.lineup)),
    )
    .sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""))
    .slice(0, MAX_NIGHTS * 2);
  const found = await Promise.all(
    candidates.map(async (record) => {
      const native = await nativeEventFor(record.id);
      return native ? { record, lineup: native.lineup } : null;
    }),
  );
  return found
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, MAX_NIGHTS);
}

async function runsIt(uid: string, lineup: LineupEvent): Promise<boolean> {
  return isLineupHost(uid, lineup);
}

/**
 * The nights this person's projects can take a spot on, and the spots they
 * already hold, each checked against the project record.
 */
export async function nightsFor(
  uid: string,
  now: Date = new Date(),
): Promise<{
  readonly nights: readonly OpenNight[];
  readonly spots: readonly ProjectSpot[];
}> {
  const store = firestoreLineupStore();
  const native = await upcomingNative(todayIso(now));
  const read = await Promise.all(
    native.map(async ({ record, lineup }) => ({
      record,
      lineup,
      entries: (await store.read(record.id)).entries,
      yours: await runsIt(uid, lineup).catch(() => false),
    })),
  );
  const nights = read.map(
    ({ record, lineup, entries, yours }): OpenNight => ({
      eventId: record.id,
      name: record.name,
      host: record.host,
      venue: record.venue,
      startsAt: new Date(lineup.startsAt).toISOString(),
      slotMinutes: lineup.slotMinutes,
      taken: entries.length,
      open: lineupOpen(lineup, now.getTime()),
      yours,
      path: `/events/${encodeURIComponent(record.id)}`,
    }),
  );
  const named = [
    ...new Set(
      read.flatMap(({ entries }) =>
        entries.flatMap((entry) => (entry.projectId ? [entry.projectId] : [])),
      ),
    ),
  ];
  const mine = new Set(
    (
      await Promise.all(
        named.map(async (projectId) =>
          (await projectSpotFor(uid, projectId)) ? projectId : null,
        ),
      )
    ).filter((id): id is string => id !== null),
  );
  const spots = read.flatMap(({ record, lineup, entries }) =>
    entries.flatMap((entry, index): ProjectSpot[] =>
      entry.projectId && mine.has(entry.projectId)
        ? [
            {
              projectId: entry.projectId,
              eventId: record.id,
              entryId: entry.id,
              position: index + 1,
              about: timeLabel(
                lineup.startsAt + index * lineup.slotMinutes * 60_000,
              ),
            },
          ]
        : [],
    ),
  );
  return { nights, spots };
}
