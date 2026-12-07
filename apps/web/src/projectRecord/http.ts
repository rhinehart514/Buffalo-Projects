import "server-only";

import { z } from "zod";

import { installLoopFollowUps } from "./afterClose";
import {
  accountKeyActor,
  projectRecordEnabledFor,
  RecordRuleBroken,
  type ActorGrant,
} from "./core";
import { personGrant, verifyAgentKey } from "./store";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { verifyApiKey } from "@/lib/http/apiKeyAuth";
import { BodyReadError, parseJsonBody } from "@/lib/http/body";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";
import { adminDb } from "@/services/firebaseAdmin";

// Every record route writes through here, so closing an item runs its follow-ups.
installLoopFollowUps();

export { projectRecordEnabledFor } from "./core";

export interface RecordCredentialPorts {
  readonly agentKey: (token: string) => Promise<ActorGrant | null>;
  readonly legacyKey: (request: Request) => Promise<{ uid: string } | null>;
  readonly session: (request: Request) => Promise<{ uid: string } | null>;
}

const defaultPorts: RecordCredentialPorts = {
  agentKey: (token) => verifyAgentKey(adminDb, token, new Date()),
  legacyKey: verifyApiKey,
  session: (request) => verifyBuilderSubject(request, { requireBuilder: true }),
};

/**
 * One way in for every credential. A scoped key is itself; the old account
 * key acts as one unlabeled agent so existing CLIs keep working.
 */
export async function authenticateRecord(
  request: Request,
  ports: RecordCredentialPorts = defaultPorts,
): Promise<ActorGrant | null> {
  const header = request.headers.get("Authorization") ?? "";
  if (header.startsWith("Bearer bpk_")) {
    return ports.agentKey(header.slice(7));
  }
  if (header.startsWith("Bearer bp_")) {
    const legacy = await ports.legacyKey(request);
    return legacy
      ? {
          actor: accountKeyActor(legacy.uid),
          principalId: legacy.uid,
          scopes: ["read", "record", "loops", "sources"],
          projectIds: null,
        }
      : null;
  }
  const session = await ports.session(request);
  return session ? personGrant(session.uid) : null;
}

const STATUS: Readonly<Record<RecordRuleBroken["code"], number>> = {
  forbidden: 403,
  "not-found": 404,
  invalid: 400,
  conflict: 409,
  taken: 409,
};

/**
 * Requests a minute, per path. Every request first spends from its address,
 * before any credential is looked up, so made-up keys can't each buy a fresh
 * budget. Requests carrying an agent key share a wider address budget (many
 * agents can sit behind one office address); a key that checks out then
 * spends from its own budget too.
 */
const RECORD_KEY_BUDGET = 60;
const RECORD_AGENT_ADDRESS_BUDGET = 600;
const RECORD_SCREEN_BUDGET = 180;

/** The header an agent sends with the brief version it last read. */
export const BRIEF_HEADER = "x-buffalo-brief";

function rateLimited(limit: Awaited<ReturnType<typeof enforceApiRateLimit>>) {
  return limit.allowed
    ? null
    : (limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429));
}

export async function recordRoute(
  request: Request,
  operation: (grant: ActorGrant) => Promise<Response>,
  options: { personOnly?: boolean; ports?: RecordCredentialPorts } = {},
): Promise<Response> {
  // A screen polls and a person clicks through it, and founders share an
  // office address: the site-wide ten a minute would throttle a normal
  // morning. Agents get a working budget of their own too.
  const presentsKey = (request.headers.get("Authorization") ?? "").startsWith(
    "Bearer bpk_",
  );
  const byAddress = rateLimited(
    await enforceApiRateLimit(request, undefined, {
      limit: presentsKey ? RECORD_AGENT_ADDRESS_BUDGET : RECORD_SCREEN_BUDGET,
    }),
  );
  if (byAddress) {
    return byAddress;
  }
  const signedIn = await authenticateRecord(request, options.ports).catch(
    () => null,
  );
  // Only a key that checked out gets a budget named after it.
  if (presentsKey && signedIn?.actor.kind === "agent") {
    const byKey = rateLimited(
      await enforceApiRateLimit(request, `record-key:${signedIn.actor.keyId}`, {
        limit: RECORD_KEY_BUDGET,
      }),
    );
    if (byKey) {
      return byKey;
    }
  }
  // An agent says which brief it worked from; a newer one turns its writes away.
  const cited = Number(request.headers.get(BRIEF_HEADER));
  const grant =
    signedIn?.actor.kind === "agent" && Number.isInteger(cited) && cited > 0
      ? { ...signedIn, briefVersion: cited }
      : signedIn;
  if (!grant) {
    return buildJson({ error: "Sign in or use an agent key" }, 401);
  }
  if (!projectRecordEnabledFor(grant.principalId)) {
    return buildJson({ error: "Not available for this account yet" }, 403);
  }
  if (options.personOnly && grant.actor.kind !== "person") {
    return buildJson({ error: "Only a signed-in person can do this" }, 403);
  }
  try {
    return await operation(grant);
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return buildJson(
        { error: error.message, code: error.code },
        STATUS[error.code],
      );
    }
    if (error instanceof z.ZodError) {
      return buildJson(
        {
          error: "Invalid request",
          issues: error.issues
            .slice(0, 5)
            .map((i) => `${i.path.join(".")}: ${i.message}`),
        },
        400,
      );
    }
    if (
      error instanceof BodyReadError ||
      error instanceof BuildInvalid ||
      error instanceof SyntaxError
    ) {
      return buildJson({ error: error.message }, 400);
    }
    if (error instanceof Error && "code" in error && error.code === 10) {
      // Firestore ABORTED after its own retries: too much contention right now.
      return buildJson({ error: "Busy; retry with the same clientId" }, 409);
    }
    // Production logs the kind of failure only; development shows the whole error.
    console.error(
      "[project-record] operation failed",
      process.env.NODE_ENV === "production" || !(error instanceof Error)
        ? error instanceof Error
          ? error.name
          : "UnknownError"
        : error,
    );
    return buildJson({ error: "Unable to complete this operation." }, 503);
  }
}

/** A write of up to 50 events can carry long bodies; 256 KiB covers it. */
export function readRecordBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  return parseJsonBody(request, schema, {
    maxBytes: 262_144,
    requireJson: true,
    requireBody: true,
    cancelFailure: "propagate",
  });
}
