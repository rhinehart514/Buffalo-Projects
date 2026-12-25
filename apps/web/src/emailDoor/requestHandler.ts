import { createHash } from "node:crypto";

import { z } from "zod";

import {
  requestDoorInputSchema,
  type DoorIntents,
  type RequestDoorResult,
} from "./contracts";
import { renderDoorEmail } from "./email";
import type { DoorStore } from "./store";

import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { Mailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

/** Room for a whole job posting, the longest thing a link can finish. */
const MAX_BODY_BYTES = 24_000;

/** A body that filled the hidden field: only a bot does. */
const honeypotSchema = z.object({
  website: z.string().min(1),
  email: z.string().catch(""),
});

type Body = RequestDoorResult | { error: string; code?: string };

function json(body: Body, status: number): Response {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export function addressKey(email: string): string {
  return `email:${createHash("sha256").update(email).digest("hex").slice(0, 32)}`;
}

export interface DoorRequestDependencies {
  intents: DoorIntents;
  isTrustedOrigin: (request: Request) => boolean;
  identify: (request: Request) => string;
  limitIp: (identifier: string) => Promise<Response | null>;
  limitAddress: (key: string) => Promise<Response | null>;
  limitGlobal: () => Promise<Response | null>;
  store: Pick<DoorStore, "create">;
  /** A Firebase sign-in link for this address pointing back at `continueUrl`. */
  generateLink: (email: string, continueUrl: string) => Promise<string>;
  /** Null in development without a provider: the link is logged instead. */
  mailer: () => Promise<Mailer | null>;
  /** Where links point: the site in production, the request's own origin in dev. */
  origin: (request: Request) => string;
  /** Mail may be missing only outside production. */
  production: boolean;
  now: () => Date;
}

/**
 * POST /api/auth/door. Anyone can ask for a sign-in link with just an address.
 * Same answer whether or not the address already has an account.
 */
export function createDoorRequestHandler(deps: DoorRequestDependencies) {
  return async function POST(request: Request): Promise<Response> {
    if (!deps.isTrustedOrigin(request)) {
      return json({ error: "Forbidden" }, 403);
    }
    const raw = await readTextWithinLimit(request, MAX_BODY_BYTES);
    if (raw === null) {
      return json({ error: "Check the email and try again." }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Check the email and try again." }, 400);
    }
    // Bots that fill the hidden field get the answer people get.
    const trap = honeypotSchema.safeParse(body);
    if (trap.success) {
      return json({ status: "sent", email: trap.data.email }, 200);
    }
    const parsed = requestDoorInputSchema.safeParse(body);
    if (!parsed.success) {
      return json({ error: "That doesn't look like an email." }, 400);
    }
    const input = parsed.data;
    const intent = deps.intents.get(input.intent.kind);
    if (!intent) {
      return json({ error: "That didn't send. Try again in a moment." }, 400);
    }
    const limited =
      (await deps.limitIp(deps.identify(request))) ??
      (await deps.limitAddress(addressKey(input.email))) ??
      (await deps.limitGlobal());
    if (limited) {
      return limited;
    }

    try {
      const mailer = await deps.mailer();
      if (!mailer && deps.production) {
        throw new Error("no_mail_provider");
      }
      const door = await deps.store.create(
        { email: input.email, intent: input.intent, returnTo: input.returnTo },
        deps.now(),
      );
      const continueUrl = `${deps.origin(request)}/signin/link?door=${door.id}`;
      const link = ourLink(
        await deps.generateLink(input.email, continueUrl),
        continueUrl,
      );
      const email = renderDoorEmail({ link, phrase: intent.phrase });
      if (mailer) {
        await mailer.send({ to: input.email, ...email });
      } else {
        // Development only: no provider, so the link is the delivery.
        logger.info(`[email door] sign-in link for ${input.email}: ${link}`);
      }
    } catch (error) {
      logger.error("Email door link could not be sent", {
        error: error instanceof Error ? error.message : "send_failed",
      });
      return json({ error: "That didn't send. Try again in a moment." }, 502);
    }
    return json({ status: "sent", email: input.email }, 200);
  };
}

/**
 * Firebase's link opens on its own domain and redirects. Ours keeps the same
 * one-time code on our address, so the email names Buffalo Projects and the
 * browser never leaves it.
 */
export function ourLink(firebaseLink: string, continueUrl: string): string {
  const source = new URL(firebaseLink);
  const target = new URL(continueUrl);
  for (const key of ["apiKey", "oobCode", "mode", "lang"]) {
    const value = source.searchParams.get(key);
    if (value) {
      target.searchParams.set(key, value);
    }
  }
  return target.toString();
}
