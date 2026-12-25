import type { Firestore } from "firebase-admin/firestore";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { readEventContext } from "@/events/readContext";
import { recordRequest } from "@/exchanges/http";
import { matchInterests, type MatchInput } from "@/interest/matches";
import { listInterests } from "@/interest/store";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { buildJson } from "@/lib/http/response";
import { publishedBuffalo } from "@/queries/publicReads";
import { adminDb } from "@/services/firebaseAdmin";

export interface InterestMatchDependencies {
  readonly run: (
    request: Request,
    operation: (uid: string) => Promise<Response>,
  ) => Promise<Response>;
  readonly db: Firestore;
  readonly ledger: FirstSeenLedger;
  readonly published: () => Promise<Pick<MatchInput, "jobs" | "events">>;
  readonly now: () => Date;
}

const MOST = 12;

async function loadPublished() {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return publishedBuffalo(jobs, events);
}

/**
 * Signed-in only. What a person asked to be told about, answered from the
 * current index: no email involved, and nothing stored, so a match stays here
 * for as long as the interest lives.
 */
export function createInterestMatchHandlers(
  overrides: Partial<InterestMatchDependencies> = {},
) {
  const { run, db, ledger, published, now } = {
    run: recordRequest,
    db: adminDb,
    ledger: FIRST_SEEN_LEDGER,
    published: loadPublished,
    now: () => new Date(),
    ...overrides,
  };

  function read(request: Request) {
    return run(request, async (uid) => {
      const at = now();
      const interests = await listInterests(uid, { db, now: at });
      const { jobs, events } = await published();
      const matches = matchInterests({
        interests,
        jobs,
        events,
        ledger,
        now: at,
      });
      return buildJson({ matches: matches.slice(0, MOST) });
    });
  }

  return { read };
}
