import "server-only";

import { createHash } from "node:crypto";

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
import { type Want, wantsOf } from "./wants";

import { newMapItems } from "@/alerts/digest";
import { firestoreAlertsStore } from "@/alerts/store";
import { lastLook, lookAt } from "@/builders/projectsVisit";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { jobHistory } from "@/changes/jobHistoryLedger";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import { type PublishedOpeningRead, readPublishedJob } from "@/jobs/publicRead";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { jobSpans } from "@/listings/jobStanding";
import { readKept } from "@/listings/kept";
import type { MissingListing } from "@/listings/missing";
import { loadNextSteps } from "@/next-steps/service";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const DAY_MS = 86_400_000;
/** Applications a person keeps on their week; the oldest fall off. */
const MAX_APPLICATIONS = 100;

/** Firestore ids from row keys and job ids, which may hold any character. */
export function weekDocId(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 40);
}

const hiddenSchema = z.object({ key: z.string(), hiddenAt: z.string() });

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
    hidden: builder.collection("weekHidden"),
    applications: builder.collection("applications"),
    visit: builder.collection("privateContext").doc("weekVisit"),
    wants: builder.collection("privateContext").doc("wants"),
  };
}

/** The keys of the rows this person said are not for them. */
export async function readHiddenKeys(
  db: Firestore,
  uid: string,
): Promise<Set<string>> {
  const snapshot = await home(db, uid).hidden.get();
  return new Set(
    snapshot.docs.flatMap((doc) => {
      const parsed = hiddenSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data.key] : [];
    }),
  );
}

/** What a saved item's source says now against what it said when saved. */
async function savedChanges(uid: string, at: Date): Promise<WeekSavedChange[]> {
  const saved = (await loadNextSteps(uid, at)).items;
  return saved.flatMap((item): WeekSavedChange[] => {
    const now = item.now?.facts ?? null;
    if (now === null) {
      return [
        {
          id: item.id,
          kind: item.kind,
          title: item.title,
          organization: item.organization,
          href: item.href,
          ...(item.missing?.state === "unchecked"
            ? { change: "unchecked", seenAt: item.missing.seenAt }
            : { change: "gone" }),
          was: item.facts,
          now: [],
        },
      ];
    }
    const same =
      now.length === item.facts.length &&
      now.every((fact, index) => fact === item.facts[index]);
    return same
      ? []
      : [
          {
            id: item.id,
            kind: item.kind,
            title: item.title,
            organization: item.organization,
            href: item.href,
            change: "changed",
            was: item.facts,
            now: [...now],
          },
        ];
  });
}

/** A listing's site as a person would name it: its host, without `www.`. */
function sourceHost(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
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
      source: sourceHost(now?.sourceUrl ?? stored.sourceUrl),
      checkedAt: now?.checkedAt ?? null,
    },
  };
}

async function readApplications(
  db: Firestore,
  uid: string,
  now: Date,
): Promise<WeekApplication[]> {
  const [snapshot] = await Promise.all([
    home(db, uid)
      .applications.orderBy("openedAt", "desc")
      .limit(MAX_APPLICATIONS)
      .get(),
    ensureOrganizationRecord(),
  ]);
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
    (application) => readPublishedJob(application.jobId, now),
    now,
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
  const [since, searches, hidden, changes, applications, wants] =
    await Promise.all([
      lastLook(home(db, uid).visit),
      firestoreAlertsStore(db, auth).listSearches(uid),
      readHiddenKeys(db, uid),
      savedChanges(uid, now),
      readApplications(db, uid, now),
      readWants(db, uid),
    ]);
  const items = searches.length
    ? newMapItems(
        getBuffaloNowProjection(),
        FIRST_SEEN_LEDGER,
        new Date(now.getTime() - WEEK_DAYS * DAY_MS).toISOString(),
      )
    : [];
  const matched = weekMatches({
    items,
    ledger: FIRST_SEEN_LEDGER,
    searches: searches.filter((search) => search.layers.length > 0),
    hidden,
    asOf: now,
  });
  return {
    since,
    checkedAt: currentJobsSnapshot().generatedAt,
    days: matched.days,
    searches: matched.searches,
    savedChanges: changes,
    applications,
    wants,
  };
}

/** What this person said they want from Buffalo; empty until they say. */
export async function readWants(db: Firestore, uid: string): Promise<Want[]> {
  const snapshot = await home(db, uid).wants.get();
  return wantsOf(storedWantsSchema.safeParse(snapshot.data()).data?.wants);
}

const storedWantsSchema = z.object({ wants: z.array(z.string()) });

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
      await place.wants.set({ wants: wantsOf(body.wants), at });
      return { status: 200, body: { ok: true } };
    case "look":
      return {
        status: 200,
        body: { since: await lookAt(db, place.visit, now) },
      };
    case "hide":
      await place.hidden
        .doc(weekDocId(body.key))
        .set({ key: body.key, hiddenAt: at });
      return { status: 200, body: { ok: true } };
    case "unhide":
      await place.hidden.doc(weekDocId(body.key)).delete();
      return { status: 200, body: { ok: true } };
    case "forget":
      await place.applications.doc(weekDocId(body.jobId)).delete();
      return { status: 200, body: { ok: true } };
    case "opened": {
      const listed = readPublishedJob(body.jobId, now);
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
