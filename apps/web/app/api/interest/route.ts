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
import {
  expressInterest,
  interestsFor,
  listInterests,
  withdrawInterest,
} from "@/interest/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Signed-in only. Reads ride the shared per-person read budget; PUT and
// DELETE ride the write budget (30 a minute), applied by recordRequest.

function stateOf(interest: Interest): InterestState {
  const { level, shared, note, expiresAt } = interest;
  return { level, shared, note, expiresAt };
}

/**
 * GET /api/interest?targets=job:abc,event:def returns this person's state for
 * the targets on a page. With no `targets`, it lists all their live interests.
 */
export function GET(request: Request) {
  return recordRequest(request, async (uid) => {
    const raw = new URL(request.url).searchParams.get("targets");
    if (raw === null) {
      return buildJson({ interests: await listInterests(uid) });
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
    const found = await interestsFor(uid, targets);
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
export function PUT(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, expressInterestInputSchema);
    const interest = await expressInterest(uid, input);
    return buildJson({
      key: targetKey(interest.target),
      state: stateOf(interest),
    });
  });
}

/** DELETE /api/interest: take it back. Nothing is left behind. */
export function DELETE(request: Request) {
  return recordRequest(request, async (uid) => {
    const { target } = await readBuildBody(
      request,
      withdrawInterestInputSchema,
    );
    await withdrawInterest(uid, target);
    return buildJson({ key: targetKey(target) });
  });
}
