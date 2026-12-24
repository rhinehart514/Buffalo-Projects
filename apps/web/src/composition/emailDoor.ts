import "server-only";

import { jobAskDoor } from "./jobAskDoor";
import { keepProjectDoor } from "./keepProjectDoor";

import { alertDoor } from "@/alerts/doorIntent";
import { ensureDoorAccount } from "@/emailDoor/account";
import type { DoorCompleteDependencies } from "@/emailDoor/complete";
import { accountDoor, doorIntents } from "@/emailDoor/contracts";
import type { DoorRequestDependencies } from "@/emailDoor/requestHandler";
import { firestoreDoorStore } from "@/emailDoor/store";
import { cohortDoor } from "@/incubator/doorIntent";
import { interestDoor } from "@/interest/doorIntent";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { getSiteUrl } from "@/lib/siteOrigin";
import { organizationClaimDoor } from "@/organizations/claimDoor";
import { jobPostDoor } from "@/organizations/employerPost";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { verifyNetworkSubject } from "@/services/http/networkAuth";
import {
  enforce,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
} from "@/services/http/rateLimit";
import { configuredMailer } from "@/services/mailer";
import { joinOrganizationTeam } from "@/teams/store";
import { isProduction } from "@/utils/env";

/** Every door, declared by the module that finishes it. */
const DOOR_INTENTS = doorIntents([
  accountDoor,
  interestDoor,
  jobAskDoor,
  alertDoor,
  cohortDoor,
  keepProjectDoor,
  organizationClaimDoor(joinOrganizationTeam),
  jobPostDoor(joinOrganizationTeam),
]);

/**
 * The production wiring for the two door routes: Firebase, the mailer and the
 * rate limiter. It needs the emulator to run, so the behavior it carries lives
 * in the handlers and is tested there with these dependencies injected.
 */
export function doorRequestDependencies(): DoorRequestDependencies {
  return {
    intents: DOOR_INTENTS,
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
    intents: DOOR_INTENTS,
    verify: (request) => verifyNetworkSubject(request),
    limit: (uid) => enforce("api.write", uid),
    store: firestoreDoorStore(adminDb),
    ensureAccount: ensureDoorAccount(),
    now: () => new Date(),
  };
}
