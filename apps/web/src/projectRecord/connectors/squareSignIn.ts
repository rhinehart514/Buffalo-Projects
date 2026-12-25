import "server-only";

import { timingSafeEqual } from "node:crypto";

import { recordIdSchema } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { authorize, RecordRuleBroken } from "../core";
import { personGrant, readProjectSources } from "../store";

import { assertCanStore, connectSignedIn } from "./connect";
import { open, seal, sealedSchema } from "./seal";
import type { SignInOutcome } from "./signInOutcome";
import { squareApp, squareFromCode, squareSignIn } from "./square";
import { KeyRefused, type ConnectorDeps } from "./types";

import { OAUTH_STATE_MAX_AGE_MS } from "@/lib/http/oauthState";
import { logger } from "@/utils/logger";

/*
 * The trip to Square and back. Who asked, for which project, and the PKCE
 * verifier wait in the browser that asked, sealed in a cookie it can't read:
 * Square's address carries only a random state, and nothing is stored here
 * until the person comes back having said yes.
 */

export const SQUARE_COOKIE = "square_connect";

const tripSchema = z
  .object({
    uid: z.string().min(1),
    projectId: recordIdSchema,
    state: z.string().min(32),
    verifier: z.string().min(43).max(128),
    at: z.number(),
  })
  .strict();
type Trip = z.infer<typeof tripSchema>;

/** Where to send the person, and the cookie that waits for them. */
export async function startSquare(
  db: Firestore,
  uid: string,
  projectId: string,
  now: Date,
): Promise<{ url: string; cookie: string }> {
  const app = squareApp();
  if (!app) {
    throw new RecordRuleBroken(
      "invalid",
      "Square can’t be connected here yet.",
    );
  }
  assertCanStore();
  const grant = personGrant(uid);
  const { project } = await readProjectSources(db, grant, projectId);
  authorize(grant, project, "sources");
  const { state, verifier, url } = squareSignIn(app);
  const trip: Trip = { uid, projectId, state, verifier, at: now.getTime() };
  const sealed = seal(JSON.stringify(trip), "square", "sign-in");
  return {
    url,
    cookie: Buffer.from(JSON.stringify(sealed)).toString("base64url"),
  };
}

function tripIn(cookie: string | undefined, now: Date): Trip | null {
  try {
    const sealed = sealedSchema.parse(
      JSON.parse(Buffer.from(cookie ?? "", "base64url").toString("utf8")),
    );
    const trip = tripSchema.parse(
      JSON.parse(open(sealed, "square", "sign-in")),
    );
    const age = now.getTime() - trip.at;
    return age >= 0 && age <= OAUTH_STATE_MAX_AGE_MS ? trip : null;
  } catch {
    return null;
  }
}

function same(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * The person is back. Nothing Square's address says is trusted until its
 * state is the one this browser left with.
 */
export async function finishSquare(
  db: Firestore,
  cookie: string | undefined,
  params: URLSearchParams,
  now: Date,
  deps: ConnectorDeps = {},
): Promise<{ outcome: SignInOutcome; projectId: string | null }> {
  const trip = tripIn(cookie, now);
  if (!trip || !same(params.get("state") ?? "", trip.state)) {
    return { outcome: "failed", projectId: null };
  }
  const { projectId } = trip;
  if (params.get("error")) {
    return {
      outcome: params.get("error") === "access_denied" ? "cancelled" : "failed",
      projectId,
    };
  }
  const code = params.get("code");
  if (!code) {
    return { outcome: "failed", projectId };
  }
  try {
    const given = await squareFromCode(
      { code, verifier: trip.verifier },
      now,
      deps,
    );
    await connectSignedIn(
      db,
      personGrant(trip.uid),
      projectId,
      { connector: "square", ...given },
      now,
      deps,
    );
    return { outcome: "connected", projectId };
  } catch (error) {
    if (error instanceof RecordRuleBroken && error.code === "taken") {
      return { outcome: "taken", projectId };
    }
    if (!(error instanceof RecordRuleBroken || error instanceof KeyRefused)) {
      logger.error(
        "[sources] Square sign-in not finished",
        error instanceof Error ? error.name : "UnknownError",
      );
    }
    return { outcome: "failed", projectId };
  }
}
