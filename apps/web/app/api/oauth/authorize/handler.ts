import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody } from "@/projectRecord/http";
import {
  OAuthError,
  parseAuthorizeRequest,
  type AuthorizeRequest,
  type RegisteredClient,
  redirectWith,
} from "@/projectRecord/oauth";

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
export interface DecisionDependencies {
  /** Runs the answer only for a signed-in person, with their account id. */
  asPerson: (
    request: Request,
    operation: (holderId: string) => Promise<Response>,
  ) => Promise<Response>;
  checkClient: (request: AuthorizeRequest) => Promise<RegisteredClient>;
  issueCode: (request: AuthorizeRequest, holderId: string) => Promise<string>;
  site: () => string;
}

export function createDecisionPost(dependencies: DecisionDependencies) {
  return function POST(request: Request) {
    return dependencies.asPerson(request, async (holderId) => {
      const { query, allow } = await readRecordBody(request, decisionSchema);
      const site = dependencies.site();
      let redirect: string;
      try {
        const authorize = parseAuthorizeRequest(
          new URLSearchParams(query),
          site,
        );
        await dependencies.checkClient(authorize);
        redirect = allow
          ? redirectWith(authorize.redirectUri, {
              code: await dependencies.issueCode(authorize, holderId),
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
    });
  };
}
