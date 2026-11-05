import { ALERT_LAYERS, type AlertLayer } from "@/alerts/contracts";
import { renderConfirmationEmail } from "@/alerts/email";
import { EmailSignupSchema } from "@/alerts/emailSubscriptions";
import type { EmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import {
  createConfirmToken,
  createEmailSubscriberToken,
} from "@/alerts/unsubscribeToken";
import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { PublicSearchMode } from "@/map/publicSearch";
import type { PublicSearchIntent } from "@/map/searchContract";
import { oneClickUnsubscribeHeaders, type Mailer } from "@/services/mailer";
import { logger } from "@/utils/logger";

const MAX_BODY_BYTES = 2_000;

/** One answer for every accepted request, so nobody learns who is subscribed. */
export const CHECK_EMAIL = { status: "check-email" } as const;

export const EMAIL_ALERTS_OFF =
  "Email-only alerts are not switched on yet. Sign in to save this search.";

type Body = typeof CHECK_EMAIL | { error: string; code?: string };

function json(body: Body, status: number): Response {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export interface EmailSignupDependencies {
  /** The switch, the signing secret, and a mail provider, together. */
  enabled: () => boolean;
  isTrustedOrigin: (request: Request) => boolean;
  identify: (request: Request) => string;
  /** Per IP bucket; a 429/503 response when over budget. */
  limit: (identifier: string) => Promise<Response | null>;
  /** Confirmation emails across all visitors. */
  globalLimit: () => Promise<Response | null>;
  store: Pick<EmailAlertsStore, "requestSignup">;
  subscriberId: (email: string) => string;
  /** The local reading only: an anonymous request never spends Jev. */
  interpret: (query: string) => {
    intent: PublicSearchIntent;
    mode: PublicSearchMode;
  };
  newSearchId: () => string;
  mailer: () => Promise<Mailer | null>;
  site: () => string;
  now: () => Date;
}

/**
 * POST /api/alerts/email. Anyone can ask for a saved-search email with just
 * an address. The search is stored pending and one confirmation email goes
 * out; digests start only after its link is clicked.
 */
export function createEmailSignupHandler(deps: EmailSignupDependencies) {
  return async function POST(request: Request): Promise<Response> {
    if (!deps.isTrustedOrigin(request)) {
      return json({ error: "Forbidden" }, 403);
    }
    if (!deps.enabled()) {
      return json({ error: EMAIL_ALERTS_OFF, code: "EMAIL_ALERTS_OFF" }, 503);
    }
    const raw = await readTextWithinLimit(request, MAX_BODY_BYTES);
    if (raw === null) {
      return json({ error: "Check the fields and try again." }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Check the fields and try again." }, 400);
    }
    const parsed = EmailSignupSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        {
          error:
            "Enter a valid email address and a search of plain words, without links.",
        },
        400,
      );
    }
    const signup = parsed.data;
    // Bots that fill the hidden field get the same answer as people.
    if (signup.website) {
      return json(CHECK_EMAIL, 202);
    }
    const identifier = deps.identify(request);
    const limited =
      (await deps.limit(identifier)) ?? (await deps.globalLimit());
    if (limited) {
      return limited;
    }

    const now = deps.now();
    const { intent, mode } = deps.interpret(signup.query);
    const requested = intent.requestedLayers.filter(
      (layer): layer is AlertLayer =>
        (ALERT_LAYERS as readonly string[]).includes(layer),
    );
    const narrowed = requested.length
      ? signup.layers.filter((layer) => requested.includes(layer))
      : signup.layers;
    const subscriberId = deps.subscriberId(signup.email);
    let outcome;
    try {
      outcome = await deps.store.requestSignup(
        subscriberId,
        {
          email: signup.email,
          query: signup.query,
          intent,
          mode,
          layers: narrowed.length ? narrowed : signup.layers,
          frequency: signup.frequency,
          newSearchId: deps.newSearchId(),
        },
        now,
      );
    } catch (error) {
      logger.error("Email alert sign-up could not be saved", error);
      return json({ error: "Could not save this right now. Try again." }, 500);
    }
    if (outcome.kind !== "send") {
      return json(CHECK_EMAIL, 202);
    }

    const site = deps.site();
    const subscriberToken = createEmailSubscriberToken(subscriberId);
    const unsubscribe = `${site}/api/alerts/unsubscribe/${subscriberToken}`;
    const email = renderConfirmationEmail(
      { query: signup.query, frequency: signup.frequency },
      {
        confirm: `${site}/api/alerts/confirm/${createConfirmToken(subscriberId, outcome.searchId, now.getTime())}`,
        unsubscribe,
        manage: `${site}/api/alerts/manage/${subscriberToken}`,
      },
    );
    try {
      const mailer = await deps.mailer();
      if (!mailer) {
        throw new Error("no_mail_provider");
      }
      await mailer.send({
        to: signup.email,
        ...email,
        headers: oneClickUnsubscribeHeaders(unsubscribe),
      });
    } catch (error) {
      logger.error("Alert confirmation email failed", {
        error: error instanceof Error ? error.message : "send_failed",
      });
      return json(
        { error: "Could not send the confirmation email. Try again soon." },
        502,
      );
    }
    return json(CHECK_EMAIL, 202);
  };
}
