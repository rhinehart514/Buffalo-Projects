import type { AlertPreferences } from "@/alerts/contracts";
import { alertPage, respondWithPage } from "@/alerts/pages";
import { verifyAlertsUnsubscribeToken } from "@/alerts/unsubscribeToken";
import { getSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface UnsubscribeDependencies {
  writePreferences: (
    uid: string,
    choice: Pick<AlertPreferences, "frequency" | "savedEventAlerts">,
  ) => Promise<void>;
  /** Email-only subscribers: deletes the address and every search. */
  unsubscribeEmail: (subscriberId: string) => Promise<void>;
}

const settingsLink = () =>
  `<a href="${getSiteUrl()}/app/settings#alerts">Manage alerts</a>`;

const invalid = () =>
  respondWithPage(
    alertPage(
      "This link is not valid",
      "No alert settings were changed.",
      `<a href="${getSiteUrl()}/">Go to Buffalo Projects</a>`,
    ),
    400,
  );

/** Email scanners open GET links, so GET only asks; POST unsubscribes. */
export async function handleUnsubscribeGet(
  _request: Request,
  { params }: RouteParams,
) {
  const { token } = await params;
  const subject = verifyAlertsUnsubscribeToken(token);
  if (!subject) {
    return invalid();
  }
  return respondWithPage(
    alertPage(
      "Stop alert emails?",
      subject.kind === "builder"
        ? "This turns off saved-search digests, saved-event alerts and emails about what you asked to hear about. Your saved searches stay in your account, and what you asked to hear about still shows in Settings."
        : "This stops every alert email to this address and deletes the address and its saved searches from Buffalo Projects.",
      `<form method="post" action="/api/alerts/unsubscribe/${encodeURIComponent(token)}"><button type="submit">Unsubscribe</button></form>`,
    ),
    200,
  );
}

/** One-click unsubscribe (RFC 8058) and the confirmation form both land here. */
export async function handleUnsubscribePost(
  _request: Request,
  { params }: RouteParams,
  dependencies: UnsubscribeDependencies,
) {
  const { token } = await params;
  const subject = verifyAlertsUnsubscribeToken(token);
  if (!subject) {
    return invalid();
  }
  try {
    if (subject.kind === "builder") {
      await dependencies.writePreferences(subject.uid, {
        frequency: "off",
        savedEventAlerts: false,
      });
    } else {
      await dependencies.unsubscribeEmail(subject.subscriberId);
    }
  } catch (error) {
    logger.error("Alert unsubscribe failed", error);
    return respondWithPage(
      alertPage(
        "Unable to unsubscribe",
        "Your alert settings were not changed. Try the link again in a minute.",
        "",
      ),
      500,
    );
  }
  return respondWithPage(
    subject.kind === "builder"
      ? alertPage(
          "You are unsubscribed",
          "You will not get alert emails. You can turn them back on in settings.",
          settingsLink(),
        )
      : alertPage(
          "You are unsubscribed",
          "You will not get alert emails at this address. We deleted the address and its saved searches.",
          `<a href="${getSiteUrl()}/jobs">Back to Buffalo jobs</a>`,
        ),
    200,
  );
}
