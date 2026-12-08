import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import {
  OAuthError,
  parseAuthorizeRequest,
  redirectWith,
} from "@/projectRecord/oauth";
import {
  clientForAuthorize,
  issueAuthorizationCode,
} from "@/projectRecord/oauthStore";
import { adminDb } from "@/services/firebaseAdmin";
import { getSiteUrl } from "@/utils/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const decisionSchema = z
  .object({
    /** The authorize page's query string, exactly as the app sent it. */
    query: z.string().max(8_000),
    allow: z.boolean(),
  })
  .strict();

/**
 * A signed-in person's answer on the sign-in page. Only a person can say
 * yes (an agent key can't approve another agent), and the request is
 * checked again here, not trusted from the page.
 */
export function POST(request: Request) {
  return recordRoute(
    request,
    async (grant) => {
      const { query, allow } = await readRecordBody(request, decisionSchema);
      const site = getSiteUrl();
      let redirect: string;
      try {
        const authorize = parseAuthorizeRequest(
          new URLSearchParams(query),
          site,
        );
        await clientForAuthorize(adminDb, authorize);
        redirect = allow
          ? redirectWith(authorize.redirectUri, {
              code: await issueAuthorizationCode(
                adminDb,
                authorize,
                grant.principalId,
                new Date(),
              ),
              state: authorize.state,
              iss: site,
            })
          : redirectWith(authorize.redirectUri, {
              error: "access_denied",
              state: authorize.state,
              iss: site,
            });
      } catch (error) {
        if (error instanceof OAuthError) {
          return buildJson({ error: error.message, code: error.code }, 400);
        }
        throw error;
      }
      return buildJson({ redirect });
    },
    { personOnly: true },
  );
}
