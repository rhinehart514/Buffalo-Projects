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
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";

const answerSchema = z.strictObject({
  ask: z.string().max(40),
  say: z.enum(["yes", "no", "undo"]),
});

function keyFrom(request: Request): string {
  const key = request.headers.get(OWNER_KEY_HEADER);
  if (!key) {
    throw new CannotCall("missing", "Nothing waits on you here.");
  }
  return key;
}

/** What waits on the person holding this key, sent again as it changes. */
export async function GET(request: Request): Promise<Response> {
  try {
    const limit = await enforceApiRateLimit(request, undefined, { limit: 120 });
    if (!limit.allowed) {
      return limit.response;
    }
    const kernel = openKernel();
    const key = keyFrom(request);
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

/** A person's yes, no or undo. Only a page holds the key that lets it count. */
export async function POST(request: Request): Promise<Response> {
  try {
    const limit = await enforceApiRateLimit(request, undefined, { limit: 120 });
    if (!limit.allowed) {
      return limit.response;
    }
    const kernel = openKernel();
    const key = keyFrom(request);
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
