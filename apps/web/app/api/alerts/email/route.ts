import { randomBytes } from "node:crypto";

import { createEmailSignupHandler } from "./handler";

import { firestoreEmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import {
  canSignAlertLinks,
  emailSubscriberId,
} from "@/alerts/unsubscribeToken";
import { isTrustedSiteOrigin as isTrustedReportOrigin } from "@/lib/http/origin";
import {
  enforce,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
} from "@/lib/http/rateLimit";
import { buildLocalSearchIntent } from "@/map/publicSearch";
import { adminDb } from "@/services/firebaseAdmin";
import { mailProvider } from "@/services/mailConfig";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl } from "@/utils/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/alerts/email   { email, query, layers, frequency }
 *
 * Off unless ALERT_EMAIL_SIGNUP_ENABLED=1, UNSUBSCRIBE_SECRET is set, and a
 * mail provider is configured. Unsetting the switch stops new sign-ups;
 * confirm, manage, and unsubscribe links keep working.
 */
export const POST = createEmailSignupHandler({
  enabled: () =>
    process.env["ALERT_EMAIL_SIGNUP_ENABLED"] === "1" &&
    canSignAlertLinks() &&
    mailProvider() !== null,
  isTrustedOrigin: (request) =>
    isTrustedReportOrigin(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    ),
  identify: ipIdentifier,
  limit: (identifier) => enforce("api.alerts-email-public", identifier),
  globalLimit: () =>
    enforce("api.alerts-email-global-day", GLOBAL_RATE_LIMIT_KEY),
  store: firestoreEmailAlertsStore(adminDb),
  subscriberId: emailSubscriberId,
  interpret: (query) => ({
    intent: buildLocalSearchIntent(query),
    mode: "local",
  }),
  newSearchId: () => randomBytes(9).toString("base64url"),
  mailer: () => configuredMailer(),
  site: getSiteUrl,
  now: () => new Date(),
});
