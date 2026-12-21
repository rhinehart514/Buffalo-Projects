import { completeDoorInputSchema, type CompleteDoorResult } from "./contracts";
import { handlerFor } from "./intents";
import type { DoorStore } from "./store";

import { authReturnPath } from "@/lib/authReturnPath";
import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

function json(body: CompleteDoorResult | { error: string }, status: number) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export interface DoorCompleteDependencies {
  verify: (request: Request) => Promise<NetworkSubject | null>;
  limit: (uid: string) => Promise<Response | null>;
  store: Pick<DoorStore, "claim" | "release" | "finish">;
  /** Makes sure the person has an account record; no forms. */
  ensureAccount: (
    subject: NetworkSubject,
    returnTo: string,
  ) => Promise<boolean>;
  now: () => Date;
}

/** The request's door id, or a failed parse when the body is missing or not JSON. */
function parseDoorBody(raw: string | null) {
  if (raw === null) {
    return completeDoorInputSchema.safeParse(null);
  }
  try {
    return completeDoorInputSchema.safeParse(JSON.parse(raw));
  } catch {
    return completeDoorInputSchema.safeParse(null);
  }
}

/**
 * POST /api/auth/door/complete { door }. The person opened their link and is
 * signed in. Their verified address must be the one the link was sent to.
 */
export function createDoorCompleteHandler(deps: DoorCompleteDependencies) {
  return async function POST(request: Request): Promise<Response> {
    const subject = await deps.verify(request);
    if (!subject?.email || !subject.emailVerified) {
      return json({ error: "Unauthorized" }, 401);
    }
    const limited = await deps.limit(subject.uid);
    if (limited) {
      return limited;
    }
    const raw = await readTextWithinLimit(request, 1_000);
    const parsed = parseDoorBody(raw);
    if (!parsed.success) {
      return json({ status: "expired" }, 410);
    }
    const claim = await deps.store.claim(
      parsed.data.door,
      subject.email,
      subject.uid,
      deps.now(),
    );
    if (claim.kind === "gone") {
      return json({ status: "expired" }, 410);
    }
    const { request: door } = claim;
    if (claim.kind === "again") {
      return json(
        { status: "done", returnTo: safeReturn(door.returnTo), said: null },
        200,
      );
    }
    try {
      if (!(await deps.ensureAccount(subject, door.returnTo))) {
        throw new Error("account_not_created");
      }
      const handler = handlerFor(door.intent);
      const outcome = handler
        ? await handler(door.intent.payload, {
            uid: subject.uid,
            email: subject.email,
          })
        : undefined;
      // Done: the address and the answers in the link go now. A miss here
      // is swept once the link expires.
      await deps.store
        .finish(door.id, subject.uid)
        .catch(() => logger.warn("Email door could not clear a used link"));
      return json(
        {
          status: "done",
          returnTo: safeReturn(outcome?.returnTo ?? door.returnTo),
          said: outcome?.said ?? null,
        },
        200,
      );
    } catch (error) {
      logger.error("Email door could not finish", {
        kind: door.intent.kind,
        error: error instanceof Error ? error.message : "failed",
      });
      await deps.store.release(door.id, subject.uid).catch(() => undefined);
      return json(
        {
          status: "error",
          message: "That didn't go through. Try the link again.",
        },
        500,
      );
    }
  };
}

/** Requests stored before the stricter path check still land only on this site. */
function safeReturn(stored: string): string {
  return authReturnPath(stored) ?? "/app";
}
