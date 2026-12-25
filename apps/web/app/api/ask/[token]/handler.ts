import { z } from "zod";

import { parseJsonBody } from "@/lib/http/body";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { buildJson } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import {
  EMPLOYER_ANSWERS,
  type EmployerAnswer,
} from "@/organizationRecord/employerAnswer";
import {
  QUESTIONS_PER_READ,
  OPTIONAL_QUESTIONS,
} from "@/organizations/employerRead";
import { publishEmployerRead } from "@/organizations/employerReadComposition";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export interface ReadHandlerDependencies {
  readonly publish: (
    token: string,
    answers: Readonly<Record<string, EmployerAnswer | null>>,
  ) => ReturnType<typeof publishEmployerRead>;
  readonly rateLimit: (identifier: string) => Promise<Response | null>;
  readonly trustedOrigin: (request: Request) => boolean;
}

const defaults = (): ReadHandlerDependencies => ({
  publish: (token, answers) => publishEmployerRead(token, answers),
  rateLimit: (identifier) => enforce("api.exchange-link-move", identifier),
  trustedOrigin: (request) =>
    isTrustedSiteOrigin(
      request,
      new URL(getSiteUrl()).origin,
      process.env.NODE_ENV === "production",
    ),
});

/** One answer per role the person touched; null takes a published answer back. */
const bodySchema = z
  .object({
    answers: z
      .record(z.string().min(1).max(300), z.enum(EMPLOYER_ANSWERS).nullable())
      .refine(
        (answers) =>
          Object.keys(answers).length <=
          QUESTIONS_PER_READ + OPTIONAL_QUESTIONS,
      ),
  })
  .strict();

const GONE = {
  error: "This link has closed. Ask whoever sent it for a new one.",
};

/** POST /api/ask/:token: publish the employer's answers. Returns the screen as it now stands. */
export function createReadHandler(dependencies?: ReadHandlerDependencies) {
  return async function publish(
    request: Request,
    token: string,
  ): Promise<Response> {
    const { publish, rateLimit, trustedOrigin } = dependencies ?? defaults();
    if (!trustedOrigin(request)) {
      return buildJson({ error: "Forbidden" }, 403);
    }
    const limited = await rateLimit(ipIdentifier(request));
    if (limited) {
      return limited;
    }
    const body = await parseJsonBody(request, bodySchema).catch(() => null);
    if (!body) {
      return buildJson({ error: "Invalid request" }, 400);
    }
    const result = await publish(token, body.answers);
    return result.kind === "published"
      ? buildJson({ view: result.view })
      : buildJson(GONE, 410);
  };
}
