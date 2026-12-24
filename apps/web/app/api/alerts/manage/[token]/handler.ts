import { z } from "zod";

import {
  EMAIL_FREQUENCIES,
  type EmailFrequency,
} from "@/alerts/emailSubscriptions";
import type { EmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import { alertPage, respondWithPage } from "@/alerts/pages";
import { verifyEmailSubscriberToken } from "@/alerts/unsubscribeToken";
import { readFormBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { httpResponse } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { escapeHtml } from "@/services/emailHtml";
import { logger } from "@/utils/logger";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface ManageDependencies {
  store: Pick<EmailAlertsStore, "read" | "removeSearch" | "setFrequency">;
  now: () => Date;
}

const invalid = () =>
  respondWithPage(
    alertPage(
      "This link is not valid",
      "No alert settings were changed.",
      `<a href="${getSiteUrl()}/jobs">Go to Buffalo jobs</a>`,
    ),
    400,
  );

const SEARCH_ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u);

const isFrequency = (value: unknown): value is EmailFrequency =>
  (EMAIL_FREQUENCIES as readonly unknown[]).includes(value);

/**
 * The page behind "Manage" in alert email for people without an account.
 * The link is the only key, so it shows searches but never the address.
 */
export function createManageHandlers(deps: ManageDependencies) {
  async function GET(_request: Request, { params }: RouteParams) {
    const { token } = await params;
    const subscriberId = verifyEmailSubscriberToken(token);
    if (!subscriberId) {
      return invalid();
    }
    const subscription = await deps.store.read(subscriberId).catch((error) => {
      logger.error("Alert manage page could not load", error);
      return undefined;
    });
    if (subscription === undefined) {
      return respondWithPage(
        alertPage(
          "Unable to load your alerts",
          "Your alerts could not be loaded. Try the link again in a minute.",
          "",
        ),
        500,
      );
    }
    if (!subscription || subscription.status === "unsubscribed") {
      return respondWithPage(
        alertPage(
          "No alerts for this address",
          "This address gets no alert email from Buffalo Projects.",
          `<a href="${getSiteUrl()}/jobs">Go to Buffalo jobs</a>`,
        ),
        200,
      );
    }
    const self = `/api/alerts/manage/${encodeURIComponent(token)}`;
    const rows = subscription.searches
      .map(
        (search) =>
          `<li><span>“${escapeHtml(search.query)}”${search.confirmedAt ? "" : " <em>(waiting for you to click the confirmation link)</em>"}</span><form method="post" action="${self}"><input type="hidden" name="action" value="remove"><input type="hidden" name="search" value="${escapeHtml(search.id)}"><button class="quiet" type="submit">Remove</button></form></li>`,
      )
      .join("");
    const frequency = EMAIL_FREQUENCIES.map(
      (value) =>
        `<label><input type="radio" name="frequency" value="${value}"${subscription.frequency === value ? " checked" : ""}> ${value === "daily" ? "Daily" : "Weekly"}</label>`,
    ).join("");
    const active = subscription.status === "active";
    return respondWithPage(
      alertPage(
        "Your alerts",
        active
          ? "New jobs and events matching these searches are emailed to this address. When nothing new matches, nothing is sent."
          : "Nothing is emailed until a confirmation link is clicked.",
        `<ul>${rows}</ul>${
          active
            ? `<form method="post" action="${self}"><input type="hidden" name="action" value="frequency"><fieldset><legend style="margin-bottom:8px;font-weight:600">How often</legend>${frequency}</fieldset><button class="quiet" type="submit">Save</button></form>`
            : ""
        }<form method="post" action="/api/alerts/unsubscribe/${encodeURIComponent(token)}" style="margin-top:28px"><button type="submit">Unsubscribe and delete this address</button></form>`,
      ),
      200,
    );
  }

  async function POST(request: Request, { params }: RouteParams) {
    const { token } = await params;
    const subscriberId = verifyEmailSubscriberToken(token);
    if (!subscriberId) {
      return invalid();
    }
    const form = await readFormBody(request).catch(() => null);
    const action = form?.get("action");
    const now = deps.now();
    try {
      if (action === "remove") {
        const searchId = SEARCH_ID.safeParse(form?.get("search"));
        if (!searchId.success) {
          return invalid();
        }
        await deps.store.removeSearch(subscriberId, searchId.data, now);
      } else if (action === "frequency") {
        const frequency = form?.get("frequency");
        if (!isFrequency(frequency)) {
          return invalid();
        }
        await deps.store.setFrequency(subscriberId, frequency, now);
      } else {
        return invalid();
      }
    } catch (error) {
      logger.error("Alert manage change failed", error);
      return respondWithPage(
        alertPage(
          "Unable to save that change",
          "Nothing was changed. Try again in a minute.",
          "",
        ),
        500,
      );
    }
    // Back to the list, so a refresh never repeats the change.
    return httpResponse(null, {
      status: 303,
      headers: {
        Location: `${getSiteUrl()}/api/alerts/manage/${encodeURIComponent(token)}`,
        "Cache-Control": CACHE_CONTROL.noStore,
      },
    });
  }

  return { GET, POST };
}
