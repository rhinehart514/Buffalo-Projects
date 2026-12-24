import "server-only";

import { recordRoute } from "./http";
import {
  clientForAuthorize,
  exchangeAuthorizationCode,
  issueAuthorizationCode,
  registerOAuthClient,
} from "./oauthStore";

import { builderAccountActive } from "@/builders/requestAuth";
import { getSiteUrl } from "@/lib/siteOrigin";
import { adminDb } from "@/services/firebaseAdmin";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

/*
 * What the sign-in routes run against in production: Firestore, the shared
 * rate limiter and the signed-in person. Tests hand the routes fakes instead.
 */

/** Registrations an address may make a minute. A client registers once per install. */
const REGISTER_BUDGET = 10;
/** Code trades an address may try a minute. */
const TOKEN_BUDGET = 30;

export const oauthRegisterWiring = {
  limit: (request: Request) =>
    enforceApiRateLimit(request, undefined, { limit: REGISTER_BUDGET }),
  register: (input: { name: string; redirectUris: string[] }) =>
    registerOAuthClient(adminDb, input, new Date()),
};

export const oauthTokenWiring = {
  limit: (request: Request) =>
    enforceApiRateLimit(request, undefined, { limit: TOKEN_BUDGET }),
  exchange: (input: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }) =>
    exchangeAuthorizationCode(adminDb, input, new Date(), builderAccountActive),
  site: getSiteUrl,
};

export const oauthDecisionWiring = {
  asPerson: (
    request: Request,
    operation: (holderId: string) => Promise<Response>,
  ) =>
    recordRoute(request, (grant) => operation(grant.principalId), {
      personOnly: true,
    }),
  checkClient: (request: Parameters<typeof clientForAuthorize>[1]) =>
    clientForAuthorize(adminDb, request),
  issueCode: (
    request: Parameters<typeof issueAuthorizationCode>[1],
    holderId: string,
  ) => issueAuthorizationCode(adminDb, request, holderId, new Date()),
  site: getSiteUrl,
};
