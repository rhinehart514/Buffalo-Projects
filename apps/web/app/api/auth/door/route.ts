import { createDoorRequestHandler } from "@/emailDoor/requestHandler";
import { firestoreDoorStore } from "@/emailDoor/store";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import {
  enforce,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
} from "@/lib/http/rateLimit";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl, isProduction } from "@/utils/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/auth/door { email, intent?, returnTo? }: send one sign-in link. */
export const POST = createDoorRequestHandler({
  isTrustedOrigin: (request) =>
    isTrustedSiteOrigin(request, getSiteUrl(), isProduction()),
  identify: ipIdentifier,
  limitIp: (identifier) => enforce("api.email-door-public", identifier),
  limitAddress: (key) => enforce("api.email-door-address", key),
  limitGlobal: () =>
    enforce("api.email-door-global-day", GLOBAL_RATE_LIMIT_KEY),
  store: firestoreDoorStore(adminDb),
  generateLink: (email, url) =>
    adminAuth.generateSignInWithEmailLink(email, {
      url,
      handleCodeInApp: true,
    }),
  mailer: () => configuredMailer(),
  origin: (request) =>
    isProduction() ? getSiteUrl() : new URL(request.url).origin,
  production: isProduction(),
  now: () => new Date(),
});
