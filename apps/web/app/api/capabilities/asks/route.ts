import { z } from "zod";

import { openKernel } from "@/capabilities/all";
import {
  liveResponse,
  OWNER_KEY_HEADER,
  readJson,
  refusal,
} from "@/capabilities/http";
import { CannotCall } from "@/kernel/contract";
import { jsonResponse } from "@/lib/http/response";
import { authenticateRecord } from "@/projectRecord/http";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";

const answerSchema = z.strictObject({
  ask: z.string().max(40),
  say: z.enum(["yes", "no", "undo"]),
});

/** Whoever answers: a page holding the owner's key, or the person signed in. */
async function answerer(request: Request) {
  const key = request.headers.get(OWNER_KEY_HEADER) ?? undefined;
  const who = key ? null : await authenticateRecord(request);
  return { key, kernel: openKernel({ who }) };
}

/** What waits on this person, sent again as it changes. */
export async function GET(request: Request): Promise<Response> {
  try {
    const limit = await enforceApiRateLimit(request, undefined, { limit: 120 });
    if (!limit.allowed) {
      return limit.response;
    }
    const { key, kernel } = await answerer(request);
    return liveResponse(
      request,
      async () => ({
        waiting: (await kernel.waiting(key)).map(({ id, words, at }) => ({
          id,
          words,
          at,
        })),
      }),
      (changed) => kernel.watchWaiting(key, changed),
    );
  } catch (error) {
    return refusal(error);
  }
}

/** A person's yes, no or undo. An agent holds neither thing that lets it count. */
export async function POST(request: Request): Promise<Response> {
  try {
    const limit = await enforceApiRateLimit(request, undefined, { limit: 120 });
    if (!limit.allowed) {
      return limit.response;
    }
    const { key, kernel } = await answerer(request);
    const said = answerSchema.safeParse(readJson(await request.text()));
    if (!said.success) {
      throw new CannotCall("input", "Say yes, no or undo to one question.");
    }
    const { ask, say } = said.data;
    const { state, output } =
      say === "undo"
        ? await kernel.undo(ask, key)
        : await kernel.decide(ask, key, say === "yes");
    return jsonResponse(
      { state, output },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return refusal(error);
  }
}
