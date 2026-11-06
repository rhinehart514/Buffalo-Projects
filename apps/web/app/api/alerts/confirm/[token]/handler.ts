import { CONFIRM_TOKEN_MAX_AGE_SECONDS } from "@/alerts/confirmationLifetime";
import type { EmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import { escapeHtml } from "@/alerts/html";
import { alertPage, respondWithPage } from "@/alerts/pages";
import {
  createEmailSubscriberToken,
  verifyConfirmToken,
} from "@/alerts/unsubscribeToken";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface ConfirmDependencies {
  store: Pick<EmailAlertsStore, "read" | "confirm">;
  now: () => Date;
}

const home = () => `<a href="${getSiteUrl()}/jobs">Go to Buffalo jobs</a>`;

function notValid(expired: boolean) {
  return respondWithPage(
    alertPage(
      expired ? "This link has expired" : "This link is not valid",
      expired
        ? `Confirmation links work for ${CONFIRM_TOKEN_MAX_AGE_SECONDS / 86_400} days. Nothing was turned on. Save the search again to get a new link.`
        : "Nothing was turned on.",
      home(),
    ),
    400,
  );
}

const cadence = (frequency: "daily" | "weekly") =>
  frequency === "daily" ? "once a day" : "once a week";

/** Email scanners open GET links, so GET only asks; POST confirms. */
export function createConfirmHandlers(deps: ConfirmDependencies) {
  async function GET(_request: Request, { params }: RouteParams) {
    const { token } = await params;
    const verified = verifyConfirmToken(token, deps.now().getTime());
    if (!verified.valid) {
      return notValid(verified.reason === "expired");
    }
    const subscription = await deps.store
      .read(verified.subscriberId)
      .catch(() => null);
    const search = subscription?.searches.find(
      (item) => item.id === verified.searchId,
    );
    if (!subscription || !search || subscription.status === "unsubscribed") {
      return notValid(false);
    }
    if (search.confirmedAt) {
      return respondWithPage(
        alertPage(
          "Already confirmed",
          `Alerts for “${search.query}” are on. Nothing changed.`,
          home(),
        ),
        200,
      );
    }
    return respondWithPage(
      alertPage(
        "Start these alerts?",
        `You will get an email ${cadence(search.frequency)} when new jobs or events match “${search.query}”. If nothing new matches, no email is sent. Every email has a link to stop.`,
        `<form method="post" action="/api/alerts/confirm/${encodeURIComponent(token)}"><button type="submit">Start alerts</button></form>`,
      ),
      200,
    );
  }

  async function POST(_request: Request, { params }: RouteParams) {
    const { token } = await params;
    const now = deps.now();
    const verified = verifyConfirmToken(token, now.getTime());
    if (!verified.valid) {
      return notValid(verified.reason === "expired");
    }
    let outcome;
    try {
      outcome = await deps.store.confirm(
        verified.subscriberId,
        verified.searchId,
        verified.issuedAtMs,
        now,
      );
    } catch (error) {
      logger.error("Alert confirmation failed", error);
      return respondWithPage(
        alertPage(
          "Something went wrong",
          "Nothing was turned on. Try the link again in a minute.",
          "",
        ),
        500,
      );
    }
    if (outcome.kind === "missing") {
      return notValid(false);
    }
    const manage = `${getSiteUrl()}/api/alerts/manage/${createEmailSubscriberToken(verified.subscriberId)}`;
    return respondWithPage(
      alertPage(
        "Alerts are on",
        `We will email you ${cadence(outcome.search.frequency)} when new jobs or events match “${outcome.search.query}”. The first email comes after the next listing update that has a match.`,
        `<a href="${escapeHtml(manage)}">Manage your alerts</a>`,
      ),
      200,
    );
  }

  return { GET, POST };
}
