import { ZodError } from "zod";

import { readJsonRecord } from "@/lib/http/body";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { invalidateOrganizationById } from "@/organizations/invalidation";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { organizationCreditCommandSchema } from "@/projectEngagements/contracts";
import {
  answerOrganizationCredit,
  listOrganizationCreditViews,
} from "@/projectEngagements/service";

export interface OrganizationCreditsDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly list: typeof listOrganizationCreditViews;
  readonly answer: typeof answerOrganizationCredit;
  /** Credits show on the cached page: clear it after one changes. */
  readonly invalidate: (organizationId: string) => void;
}

const defaults = (): OrganizationCreditsDependencies => ({
  authenticate: verifyNetworkSubject,
  rateLimit: enforceApiRateLimit,
  list: listOrganizationCreditViews,
  answer: answerOrganizationCredit,
  invalidate: invalidateOrganizationById,
});

function failure(error: Error): Response {
  if (error instanceof OrganizationTeamError) {
    return privateJson({ error: error.message }, error.status);
  }
  if (error instanceof ZodError) {
    return privateJson({ error: "Check what you sent and try again." }, 400);
  }
  throw error;
}

/**
 * Builders who say they worked with an Organization, as its team answers
 * them on its page. The engagement service checks grants on every call; a
 * person without one is told nothing is here.
 */
export function createOrganizationCreditsHandlers(
  overrides: Partial<OrganizationCreditsDependencies> = {},
) {
  const deps = { ...defaults(), ...overrides };

  async function read(request: Request, organizationId: string) {
    const subject = await deps.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in first." }, 401);
    }
    try {
      return privateJson({ credits: await deps.list(organizationId, subject) });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  async function act(request: Request, organizationId: string) {
    const subject = await deps.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in first." }, 401);
    }
    const limit = await deps.rateLimit(
      request,
      `organization-credits:${subject.uid}`,
    );
    if (!limit.allowed) {
      return limit.response ?? privateJson({ error: "Too many requests" }, 429);
    }
    try {
      const command = organizationCreditCommandSchema.parse(
        await readJsonRecord(request),
      );
      const engagement = await deps.answer(organizationId, subject, command);
      deps.invalidate(organizationId);
      return privateJson({ state: engagement.state });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  return { read, act };
}
