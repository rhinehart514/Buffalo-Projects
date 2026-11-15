import { ensureDoorAccount } from "./account";
import type { DoorCompleteDependencies } from "./complete";
import type { DoorRequestDependencies } from "./requestHandler";
import { firestoreDoorStore } from "./store";

import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import {
  enforce,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
} from "@/lib/http/rateLimit";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";
import { getSiteUrl, isProduction } from "@/utils/env";

/**
 * The production wiring for the two door routes: Firebase, the mailer and the
 * rate limiter. It needs the emulator to run, so the behavior it carries lives
 * in the handlers and is tested there with these dependencies injected.
 */
export function doorRequestDependencies(): DoorRequestDependencies {
  return {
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
  };
}

export function doorCompleteDependencies(): DoorCompleteDependencies {
  return {
    verify: (request) => verifyNetworkSubject(request),
    limit: (uid) => enforce("api.write", uid),
    store: firestoreDoorStore(adminDb),
    ensureAccount: ensureDoorAccount({
      hasBuilder: async (uid) => {
        const { getBuilder } = await import("@/builders/service");
        return Boolean(await getBuilder(uid));
      },
      createBuilder: async (subject) => {
        const { ensureMinimalBuilder } = await import("@/builders/workflow");
        return ensureMinimalBuilder(subject);
      },
    }),
    now: () => new Date(),
  };
}
