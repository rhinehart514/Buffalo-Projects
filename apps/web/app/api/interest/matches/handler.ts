import type { Firestore } from "firebase-admin/firestore";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { readPublishedBuffalo } from "@/composition/publicReads";
import { recordRequest } from "@/exchanges/http";
import { matchInterests, type MatchInput } from "@/interest/matches";
import { listInterests } from "@/interest/store";
import { buildJson } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";

export interface InterestMatchDependencies {
  readonly run: (
    request: Request,
    operation: (uid: string) => Promise<Response>,
  ) => Promise<Response>;
  readonly db: Firestore;
  readonly ledger: FirstSeenLedger;
  readonly published: (today: string) => Pick<MatchInput, "jobs" | "events">;
  readonly now: () => Date;
}

const MOST = 12;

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
    published: (today: string) => readPublishedBuffalo(today),
    now: () => new Date(),
    ...overrides,
  };

  function read(request: Request) {
    return run(request, async (uid) => {
      const at = now();
      const interests = await listInterests(uid, { db, now: at });
      const { jobs, events } = published(todayIso());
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
