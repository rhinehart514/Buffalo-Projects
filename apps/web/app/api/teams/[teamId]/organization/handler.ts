import { ZodError } from "zod";

import { readJsonRecord } from "@/lib/http/body";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { adjustmentCommandSchema } from "@/organizations/adjustmentContracts";
import { createOrganizationAdjustments } from "@/organizations/adjustments";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { offeringCommandSchema } from "@/organizations/offeringContracts";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { requireMember } from "@/teams/store";

/** What these routes read and write, so tests can stand in for storage. */
export interface TeamOrganizationDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly organizationOf: (
    teamId: string,
    uid: string,
  ) => Promise<string | null>;
  readonly offerings: Pick<
    ReturnType<typeof createOrganizationOfferings>,
    "list" | "mutate"
  >;
  readonly adjustments: Pick<
    ReturnType<typeof createOrganizationAdjustments>,
    "list" | "save"
  >;
}

const defaults = (): TeamOrganizationDependencies => ({
  authenticate: verifyNetworkSubject,
  rateLimit: enforceApiRateLimit,
  organizationOf: async (teamId, uid) =>
    (await requireMember(teamId, uid)).team.organizationId,
  offerings: createOrganizationOfferings(),
  adjustments: createOrganizationAdjustments(),
});

function failure(error: Error): Response {
  if (error instanceof OrganizationTeamError) {
    return privateJson({ error: error.message }, error.status);
  }
  if (error instanceof ZodError) {
    return privateJson({ error: "Check what you entered and try again." }, 400);
  }
  if (error instanceof BuildForbidden) {
    return privateJson({ error: error.message }, 403);
  }
  if (error instanceof BuildInvalid) {
    return privateJson({ error: error.message }, 404);
  }
  if (error instanceof BuildConflict) {
    return privateJson({ error: error.message }, 409);
  }
  throw error;
}

/**
 * The record of the Organization a team speaks for, as the team works on it:
 * its own roles and events (Offerings) and its corrections to what sources
 * list (Adjustments). Every write is checked against the caller's grant, not
 * their place on the team (ADR 0006).
 */
export function createTeamOrganizationHandlers(
  overrides: Partial<TeamOrganizationDependencies> = {},
) {
  const deps = { ...defaults(), ...overrides };

  async function resolve(request: Request, teamId: string) {
    const subject = await deps.authenticate(request);
    if (!subject) {
      return {
        ok: false as const,
        response: privateJson({ error: "Sign in first." }, 401),
      };
    }
    const organizationId = await deps.organizationOf(teamId, subject.uid);
    if (!organizationId) {
      return {
        ok: false as const,
        response: privateJson(
          { error: "This team doesn't speak for an organization." },
          404,
        ),
      };
    }
    return { ok: true as const, subject, organizationId };
  }

  async function limited(request: Request, subject: NetworkSubject) {
    const limit = await deps.rateLimit(
      request,
      `team-organization:${subject.uid}`,
    );
    return limit.allowed
      ? null
      : (limit.response ?? privateJson({ error: "Too many requests" }, 429));
  }

  /** GET: everything the team has added or corrected, and whether you may edit. */
  async function read(request: Request, teamId: string): Promise<Response> {
    try {
      const found = await resolve(request, teamId);
      if (!found.ok) {
        return found.response;
      }
      const { subject, organizationId } = found;
      // Without a grant there is nothing private to read: the team sees what
      // the Organization has published, and can't change it.
      const yours = async () => {
        try {
          return {
            offerings: await deps.offerings.list(organizationId, subject),
            canEdit: true,
          };
        } catch (error) {
          if (!(error instanceof OrganizationTeamError)) {
            throw error;
          }
          return {
            offerings: await deps.offerings.list(organizationId),
            canEdit: false,
          };
        }
      };
      const [mine, adjustments] = await Promise.all([
        yours(),
        deps.adjustments.list(organizationId),
      ]);
      return privateJson({ ...mine, adjustments });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** POST offerings: save, publish or close one of its own roles or events. */
  async function offering(request: Request, teamId: string): Promise<Response> {
    try {
      const found = await resolve(request, teamId);
      if (!found.ok) {
        return found.response;
      }
      const blocked = await limited(request, found.subject);
      if (blocked) {
        return blocked;
      }
      const command = offeringCommandSchema.parse(
        await readJsonRecord(request),
      );
      return privateJson({
        offering: await deps.offerings.mutate(
          found.organizationId,
          found.subject,
          command,
        ),
      });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** PUT adjustments: correct, or stop correcting, a role or event a source listed. */
  async function adjust(request: Request, teamId: string): Promise<Response> {
    try {
      const found = await resolve(request, teamId);
      if (!found.ok) {
        return found.response;
      }
      const blocked = await limited(request, found.subject);
      if (blocked) {
        return blocked;
      }
      const command = adjustmentCommandSchema.parse(
        await readJsonRecord(request),
      );
      return privateJson({
        adjustment: await deps.adjustments.save(
          found.organizationId,
          found.subject,
          command,
        ),
      });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  return { read, offering, adjust };
}
