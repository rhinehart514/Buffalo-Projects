import "server-only";

import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  APPLICATION_ANSWERS,
  APPLICATION_MARKS,
  type WeekApplication,
  type WeekMutation,
  type WeekSavedChange,
  type WeekView,
} from "./contracts";
import { WEEK_DAYS, weekMatches } from "./matches";
import { postingNow } from "./posting";

import type { SavedSearch } from "@/alerts/contracts";
import { newMapItems } from "@/alerts/digest";
import { firestoreAlertsStore } from "@/alerts/store";
import { lastLook, lookAt } from "@/builders/projectsVisit";
import { readWants, writeWants } from "@/builders/wantsStore";
import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { readEventContext } from "@/events/readContext";
import { jobHistory } from "@/jobs/history/jobHistoryLedger";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { type PublishedOpeningRead, readPublishedJob } from "@/jobs/publicRead";
import { displayHost } from "@/lib/displayHost";
import { jobSpans } from "@/listings/jobStanding";
import { type ListingReads, readKept } from "@/listings/kept";
import type { MissingListing } from "@/listings/missing";
import {
  hideRow,
  readHiddenKeys,
  unhideRow,
  weekDocId,
} from "@/next-steps/hiddenRows";
import { loadNextSteps } from "@/next-steps/service";
import { buffaloNowProjection } from "@/queries/buffaloNow";
import { DAY_MS } from "@/time/duration";

// `composition/keepProjectDoor.ts` and `/api/projects/plan` read it from here.

/** Applications a person keeps on their week; the oldest fall off. */
const MAX_APPLICATIONS = 100;

const applicationSchema = z.object({
  jobId: z.string(),
  title: z.string(),
  employer: z.string(),
  href: z.string(),
  openedAt: z.string(),
  payAtOpen: z.string().nullable(),
  /** Still written so an older version can read the row; nothing reads it now. */
  spansAtOpen: z.number().int().nonnegative(),
  answer: z.enum(APPLICATION_ANSWERS),
  answeredAt: z.string().nullable(),
  /** Absent on applications kept before these were recorded. */
  sourceUrl: z.string().nullable().optional(),
  mark: z.enum(APPLICATION_MARKS).nullable().optional(),
  markedAt: z.string().nullable().optional(),
});
type StoredApplication = z.infer<typeof applicationSchema>;

function home(db: Firestore, uid: string) {
  const builder = db.collection("builders").doc(uid);
  return {
    applications: builder.collection("applications"),
    visit: builder.collection("privateContext").doc("weekVisit"),
  };
}

type SavedNowRead = Awaited<ReturnType<typeof loadNextSteps>>["items"][number];

/**
 * How something they saved has changed or come down since, by the same
 * reading the Saved page shows (`changedSinceSaved`); null when it hasn't.
 */
export function savedChange(item: SavedNowRead): WeekSavedChange | null {
  const saved = {
    id: item.id,
    kind: item.kind,
    title: item.title,
    organization: item.organization,
    href: item.href,
    was: item.facts,
  };
  if (item.now) {
    return item.changed.length
      ? {
          ...saved,
          change: "changed",
          changed: item.changed,
          now: item.now.facts,
        }
      : null;
  }
  return item.missing?.state === "unchecked"
    ? {
        ...saved,
        change: "unchecked",
        seenAt: item.missing.seenAt,
        now: [],
      }
    : {
        ...saved,
        change: "gone",
        // An opening says whether its day passed or it was taken off.
        changed: item.changed.length ? item.changed : undefined,
        now: [],
      };
}

/**
 * The person's saved searches against what was first published in the last
 * twelve weeks. The week and an agent's news are both this one match.
 */
export function matchSearches(input: {
  published: ListingReads;
  ledger: FirstSeenLedger;
  searches: readonly SavedSearch[];
  hidden: ReadonlySet<string>;
  asOf: Date;
  rowsPerSearch?: number;
}) {
  const { published, ledger, searches, asOf } = input;
  return weekMatches({
    ...input,
    items: searches.length
      ? newMapItems(
          buffaloNowProjection(published.jobs, published.events),
          ledger,
          new Date(asOf.getTime() - WEEK_DAYS * DAY_MS).toISOString(),
        )
      : [],
    searches: searches.filter((search) => search.layers.length > 0),
  });
}

function applicationView(
  stored: StoredApplication,
  now: PublishedOpeningRead | null,
  missing: MissingListing | null,
): WeekApplication {
  return {
    jobId: stored.jobId,
    title: stored.title,
    employer: stored.employer,
    href: stored.href,
    openedAt: stored.openedAt,
    answer: stored.answer,
    answeredAt: stored.answeredAt,
    mark: stored.mark ?? null,
    markedAt: stored.markedAt ?? null,
    posting: {
      ...postingNow(
        stored,
        now ?? missing ?? { state: "unchecked", seenAt: null },
        jobSpans(stored.jobId),
      ),
      source: displayHost(now?.sourceUrl ?? stored.sourceUrl),
      checkedAt: now?.checkedAt ?? null,
    },
  };
}

async function readApplications(
  db: Firestore,
  uid: string,
  now: Date,
  published: ListingReads,
): Promise<WeekApplication[]> {
  const snapshot = await home(db, uid)
    .applications.orderBy("openedAt", "desc")
    .limit(MAX_APPLICATIONS)
    .get();
  const stored = snapshot.docs.flatMap((doc) => {
    const parsed = applicationSchema.safeParse(doc.data());
    return parsed.success && parsed.data.answer !== "not-applied"
      ? [parsed.data]
      : [];
  });
  return readKept(
    stored,
    (application) => ({
      path: application.href,
      title: application.title,
      organization: application.employer,
      keptAt: application.openedAt,
      jobIds: [application.jobId],
    }),
    (application) => readPublishedJob(application.jobId, now, published.jobs),
    now,
    published,
  ).map((kept) => applicationView(kept.row, kept.now, kept.missing));
}

/**
 * The week for one person: their saved searches' new matches, what changed
 * on what they saved, and the jobs they opened an apply link for. Read only:
 * a look is recorded by `look`, so an agent reading it never moves the
 * person's "since".
 */
export async function readWeek(
  db: Firestore,
  auth: Auth,
  uid: string,
  now: Date,
): Promise<WeekView> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const [since, searches, hidden, saves, applications, wants] =
    await Promise.all([
      lastLook(home(db, uid).visit),
      firestoreAlertsStore(db, auth).listSearches(uid),
      readHiddenKeys(db, uid),
      loadNextSteps(uid, { jobs, events }, now),
      readApplications(db, uid, now, { jobs, events }),
      readWants(db, uid),
    ]);
  const matched = matchSearches({
    published: { jobs, events },
    ledger: FIRST_SEEN_LEDGER,
    searches,
    hidden,
    asOf: now,
  });
  return {
    since,
    checkedAt: jobs.generatedAt,
    days: matched.days,
    searches: matched.searches,
    savedChanges: saves.items.flatMap((item) => savedChange(item) ?? []),
    applications,
    wants,
  };
}

/** The outcome of a change, as the route answers it. */
export type WeekOutcome =
  | { status: 200; body: { ok: true } | { since: string | null } }
  | { status: 404; body: { error: string } };

export async function mutateWeek(
  db: Firestore,
  uid: string,
  body: WeekMutation,
  now: Date,
): Promise<WeekOutcome> {
  const place = home(db, uid);
  const at = now.toISOString();
  switch (body.action) {
    case "wants":
      await writeWants(db, uid, body.wants, now);
      return { status: 200, body: { ok: true } };
    case "look":
      return {
        status: 200,
        body: { since: await lookAt(db, place.visit, now) },
      };
    case "hide":
      await hideRow(db, uid, body.key, at);
      return { status: 200, body: { ok: true } };
    case "unhide":
      await unhideRow(db, uid, body.key);
      return { status: 200, body: { ok: true } };
    case "forget":
      await place.applications.doc(weekDocId(body.jobId)).delete();
      return { status: 200, body: { ok: true } };
    case "opened": {
      const listed = readPublishedJob(
        body.jobId,
        now,
        await readJobsSnapshot(),
      );
      if (!listed) {
        return {
          status: 404,
          body: { error: "This posting is no longer listed." },
        };
      }
      const ref = place.applications.doc(weekDocId(body.jobId));
      const spans = jobHistory().jobs[body.jobId]?.intervals.length ?? 0;
      await db.runTransaction(async (transaction) => {
        // Kept once: opening the link again never resets an answer.
        if ((await transaction.get(ref)).exists) {
          return;
        }
        transaction.set(ref, {
          jobId: body.jobId,
          title: listed.title,
          employer: listed.employer,
          href: listed.detailPath,
          openedAt: at,
          payAtOpen: listed.pay,
          spansAtOpen: spans,
          answer: "opened",
          answeredAt: null,
          sourceUrl: listed.sourceUrl ?? null,
        } satisfies StoredApplication);
      });
      return { status: 200, body: { ok: true } };
    }
    case "mark": {
      const ref = place.applications.doc(weekDocId(body.jobId));
      const found = await db.runTransaction(async (transaction) => {
        if (!(await transaction.get(ref)).exists) {
          return false;
        }
        transaction.update(ref, {
          mark: body.mark,
          markedAt: body.mark ? at : null,
        });
        return true;
      });
      return found
        ? { status: 200, body: { ok: true } }
        : {
            status: 404,
            body: { error: "That application isn’t on your list." },
          };
    }
    case "answer": {
      const ref = place.applications.doc(weekDocId(body.jobId));
      const found = await db.runTransaction(async (transaction) => {
        if (!(await transaction.get(ref)).exists) {
          return false;
        }
        transaction.update(ref, {
          answer: body.answer,
          answeredAt: body.answer === "opened" ? null : at,
        });
        return true;
      });
      return found
        ? { status: 200, body: { ok: true } }
        : {
            status: 404,
            body: { error: "That application isn’t on your list." },
          };
    }
  }
}
