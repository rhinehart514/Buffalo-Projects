import type { Firestore } from "firebase-admin/firestore";

import { recordRequest } from "@/exchanges/http";
import {
  INTEREST_BATCH_MAX,
  expressInterestInputSchema,
  parseTargetKey,
  targetKey,
  withdrawInterestInputSchema,
  type Interest,
  type InterestState,
} from "@/interest/contracts";
import { roleOfJob } from "@/interest/role";
import {
  expressInterest,
  interestsFor,
  listInterests,
  withdrawInterest,
} from "@/interest/store";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

/** Who is asking, and where their interests live: real by default, faked in tests. */
export interface InterestDependencies {
  readonly run: (
    request: Request,
    operation: (uid: string) => Promise<Response>,
  ) => Promise<Response>;
  readonly db: Firestore;
}

// Signed-in only. Reads ride the shared per-person read budget; PUT and
// DELETE ride the write budget (30 a minute), applied by recordRequest.

function stateOf(interest: Interest): InterestState {
  const { level, shared, note, expiresAt } = interest;
  return { level, shared, note, expiresAt };
}

/** The interest routes: read, express and withdraw a person's interest. */
export function createInterestHandlers(
  overrides: Partial<InterestDependencies> = {},
) {
  const { run, db } = {
    run: recordRequest,
    db: adminDb,
    ...overrides,
  };

  /**
   * GET /api/interest?targets=job:abc,event:def returns this person's state for
   * the targets on a page. With no `targets`, it lists all their live interests.
   */
  function read(request: Request) {
    return run(request, async (uid) => {
      const raw = new URL(request.url).searchParams.get("targets");
      if (raw === null) {
        return buildJson({ interests: await listInterests(uid, { db }) });
      }
      const targets = raw
        .split(",")
        .map((key) => parseTargetKey(key.trim()))
        .filter((target) => target !== null);
      if (targets.length === 0 || targets.length > INTEREST_BATCH_MAX) {
        throw new BuildInvalid(
          `Ask for between 1 and ${INTEREST_BATCH_MAX} targets.`,
        );
      }
      const found = await interestsFor(uid, targets, { db });
      return buildJson({
        states: Object.fromEntries(
          Object.entries(found).map(([key, interest]) => [
            key,
            stateOf(interest),
          ]),
        ),
      });
    });
  }

  /** PUT /api/interest: follow, ask to be told, or say "I'm interested". */
  function express(request: Request) {
    return run(request, async (uid) => {
      const input = await readBuildBody(request, expressInterestInputSchema);
      const role =
        input.target.kind === "job"
          ? roleOfJob(input.target.id, await readJobsSnapshot(), new Date())
          : null;
      const interest = await expressInterest(uid, { ...input, role }, { db });
      return buildJson({
        key: targetKey(interest.target),
        state: stateOf(interest),
      });
    });
  }

  /** DELETE /api/interest: take it back. Nothing is left behind. */
  function withdraw(request: Request) {
    return run(request, async (uid) => {
      const { target } = await readBuildBody(
        request,
        withdrawInterestInputSchema,
      );
      await withdrawInterest(uid, target, { db });
      return buildJson({ key: targetKey(target) });
    });
  }

  return { read, express, withdraw };
}
