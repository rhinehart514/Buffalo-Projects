import type { NextResponse } from "next/server";

import { admittedToProfilesBeta } from "@/domain/profilesBeta";
import { readJsonBody } from "@/lib/http/body";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import {
  findPublicOrganization,
  type FindOrganizationInput,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import { approveWorkEmail, claimsAtOnce } from "@/organizations/claimDoor";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
  organizationClaimRequestInputSchema,
  type OrganizationClaimRequestInput,
  type OrganizationClaimRequestStore,
} from "@/organizations/claimRequests";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/services/http/networkAuth";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
import { joinOrganizationTeam } from "@/teams/store";

interface ClaimRouteDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly findOrganization: (
    input: FindOrganizationInput,
  ) => Promise<FindOrganizationResult>;
  readonly store: OrganizationClaimRequestStore;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly now: () => Date;
  /** Keeping a page leads into its Team, which is in beta. */
  readonly admitted: (email: string) => boolean;
  readonly joinTeam: (input: {
    organizationId: string;
    name: string;
    uid: string;
  }) => Promise<object | void>;
}

type ClaimErrorResponse = {
  error: string;
  detail?: string;
};

type ClaimStatusResponse = {
  ok: true;
  status:
    | "available"
    | "pending"
    | "approved"
    | "rejected"
    | "withdrawn"
    | "unavailable";
  requestId?: string;
  /** This account's verified email is on the Organization's own domain. */
  workEmail?: true;
};

function normalizedIdentifier(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value).trim();
    return decoded && decoded.length <= 240 && !decoded.includes("/")
      ? decoded
      : null;
  } catch {
    return null;
  }
}

async function readClaimCommand(
  request: Request,
): Promise<OrganizationClaimRequestInput> {
  let value: unknown;
  try {
    value = await readJsonBody(request);
  } catch {
    throw new Error("Request body must be valid JSON");
  }
  return organizationClaimRequestInputSchema.parse(value);
}

function invalidCommand(detail?: string): NextResponse {
  const body: ClaimErrorResponse = {
    error: "Organization claim request is invalid",
  };
  if (detail) {
    body.detail = detail;
  }
  return privateJson(body, 400);
}

function claimError(error: Error): NextResponse {
  if (error instanceof OrganizationClaimRequestError) {
    if (error.code === "invalid_input") {
      return invalidCommand(error.message);
    }
    if (error.code === "already_exists") {
      return privateJson(
        { error: "A prior claim request has already been reviewed" },
        409,
      );
    }
  }
  return privateJson({ error: "Claim request could not be saved" }, 503);
}

function resolveDependencies(
  dependencies: Partial<ClaimRouteDependencies>,
): ClaimRouteDependencies {
  return {
    authenticate: verifyNetworkSubject,
    findOrganization: findPublicOrganization,
    store: createOrganizationClaimRequestStore(),
    rateLimit: enforceApiRateLimit,
    now: () => new Date(),
    admitted: (email) =>
      admittedToProfilesBeta({ email, emailVerified: true, isAdmin: false }),
    joinTeam: (input) => joinOrganizationTeam(input),
    ...dependencies,
  };
}

/**
 * Build the claim handler with injectable seams. The production route supplies
 * the real Firebase verifier, public capability, limiter, and store; the
 * seams make who is granted at once, and who waits for a person, testable.
 */
export function createOrganizationClaimHandler(
  dependencies: Partial<ClaimRouteDependencies> = {},
) {
  const resolved = resolveDependencies(dependencies);

  return async function postClaimRequest(
    request: Request,
    idOrSlug: string,
  ): Promise<Response> {
    const subject = await resolved.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Authentication required" }, 401);
    }
    if (!subject.email || !subject.emailVerified) {
      return privateJson(
        {
          error: "A verified email is required to request stewardship",
        },
        403,
      );
    }

    const rateLimit = await resolved.rateLimit(
      request,
      `organization-claim:${subject.uid}`,
    );
    if (!rateLimit.allowed) {
      return (
        rateLimit.response ??
        privateJson({ error: "Too many claim requests" }, 429)
      );
    }

    const identifier = normalizedIdentifier(idOrSlug);
    if (!identifier) {
      return privateJson({ error: "Invalid Organization identity" }, 400);
    }

    let command: ReturnType<typeof organizationClaimRequestInputSchema.parse>;
    try {
      command = await readClaimCommand(request);
    } catch (error) {
      return invalidCommand(error instanceof Error ? error.message : undefined);
    }

    let result: FindOrganizationResult;
    try {
      result = await resolved.findOrganization({ idOrSlug: identifier });
    } catch (error) {
      console.warn(
        "[organizations] claim record unavailable",
        identifier,
        error,
      );
      return privateJson({ error: "Organization is unavailable" }, 404);
    }
    if (!result.found || !result.projection) {
      return privateJson({ error: "Organization is unavailable" }, 404);
    }

    const { organization } = result.projection;
    if (
      organization.stewardship !== "unclaimed" &&
      organization.stewardship !== "pending"
    ) {
      return privateJson(
        {
          error: "Organization stewardship is not available",
        },
        409,
      );
    }
    if (organization.revision !== command.expectedRevision) {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }

    try {
      const created = await resolved.store.createPending({
        organizationId: organization.id,
        organizationSlug: organization.slug,
        organizationRevision: organization.revision,
        organization: {
          schemaVersion: 1,
          ...organization,
          createdAt: result.projection.generatedAt,
          updatedAt: result.projection.generatedAt,
        },
        claimantSubjectId: subject.uid,
        claimantEmail: subject.email,
        reason: command.reason,
        evidenceUrls: command.evidenceUrls,
        now: resolved.now(),
      });
      if (
        resolved.admitted(subject.email) &&
        claimsAtOnce(subject.email, organization.canonicalWebsite)
      ) {
        await approveWorkEmail(
          resolved.store,
          created.request.id,
          resolved.now(),
        );
        // A failure here never takes the grant back; the page's grant decides.
        await resolved
          .joinTeam({
            organizationId: organization.id,
            name: organization.displayName,
            uid: subject.uid,
          })
          .catch(() => undefined);
        return privateJson(
          { ok: true, status: "approved", requestId: created.request.id },
          201,
        );
      }
      return privateJson(
        {
          ok: true,
          status: "pending",
          requestId: created.request.id,
          created: created.created,
          message:
            "Your request is pending review. No Organization access was granted.",
        },
        created.created ? 201 : 200,
      );
    } catch (error) {
      return error instanceof Error
        ? claimError(error)
        : privateJson({ error: "Claim request could not be saved" }, 503);
    }
  };
}

/** Read the current subject's request state; no claimant details leave the server. */
export function createOrganizationClaimStatusHandler(
  dependencies: Partial<ClaimRouteDependencies> = {},
) {
  const resolved = resolveDependencies(dependencies);

  return async function getClaimStatus(
    request: Request,
    idOrSlug: string,
  ): Promise<Response> {
    const subject = await resolved.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Authentication required" }, 401);
    }
    const rateLimit = await resolved.rateLimit(
      request,
      `organization-claim-status:${subject.uid}`,
    );
    if (!rateLimit.allowed) {
      return (
        rateLimit.response ??
        privateJson({ error: "Too many claim requests" }, 429)
      );
    }
    const identifier = normalizedIdentifier(idOrSlug);
    if (!identifier) {
      return privateJson({ error: "Invalid Organization identity" }, 400);
    }

    let result: FindOrganizationResult;
    try {
      result = await resolved.findOrganization({ idOrSlug: identifier });
    } catch (error) {
      console.warn(
        "[organizations] claim record unavailable",
        identifier,
        error,
      );
      return privateJson({ error: "Organization is unavailable" }, 404);
    }
    if (!result.found || !result.projection) {
      return privateJson({ error: "Organization is unavailable" }, 404);
    }

    try {
      const claimRequest = await resolved.store.getForSubject(
        result.projection.organization.id,
        subject.uid,
      );
      const body: ClaimStatusResponse = {
        ok: true,
        status:
          claimRequest?.status ??
          (["unclaimed", "pending"].includes(
            result.projection.organization.stewardship,
          )
            ? "available"
            : "unavailable"),
      };
      if (
        body.status === "available" &&
        subject.email &&
        subject.emailVerified &&
        resolved.admitted(subject.email) &&
        claimsAtOnce(
          subject.email,
          result.projection.organization.canonicalWebsite,
        )
      ) {
        body.workEmail = true;
      }
      if (claimRequest) {
        body.requestId = claimRequest.id;
      }
      return privateJson(body);
    } catch {
      return privateJson({ error: "Claim status could not be read" }, 503);
    }
  };
}

/**
 * DELETE: the signed-in person withdraws their own pending request. The
 * request's id is made from the Organization and the caller's own account,
 * so nobody reaches anyone else's. It is deleted, not kept as withdrawn.
 */
export function createOrganizationClaimWithdrawHandler(
  dependencies: Partial<ClaimRouteDependencies> = {},
) {
  const resolved = resolveDependencies(dependencies);

  return async function withdrawClaim(
    request: Request,
    idOrSlug: string,
  ): Promise<Response> {
    const subject = await resolved.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Authentication required" }, 401);
    }
    const rateLimit = await resolved.rateLimit(
      request,
      `organization-claim-withdraw:${subject.uid}`,
    );
    if (!rateLimit.allowed) {
      return (
        rateLimit.response ??
        privateJson({ error: "Too many claim requests" }, 429)
      );
    }
    const identifier = normalizedIdentifier(idOrSlug);
    if (!identifier) {
      return privateJson({ error: "Invalid Organization identity" }, 400);
    }

    // A page asked for through Add an organization isn't public yet; its id
    // is what the person holds, and their own request is all it can reach.
    let organizationId = identifier;
    try {
      const result = await resolved.findOrganization({ idOrSlug: identifier });
      if (result.found && result.projection) {
        organizationId = result.projection.organization.id;
      }
    } catch {
      // Fall back to the id as given.
    }

    try {
      await resolved.store.withdraw({
        organizationId,
        subjectId: subject.uid,
        now: resolved.now(),
      });
      return privateJson({ ok: true, status: "available" });
    } catch (error) {
      if (error instanceof OrganizationClaimRequestError) {
        if (error.code === "unavailable") {
          return privateJson(
            { error: "You have no pending request on this page" },
            404,
          );
        }
        if (error.code === "conflict") {
          return privateJson(
            { error: "Your request was already answered" },
            409,
          );
        }
      }
      return privateJson({ error: "Request could not be withdrawn" }, 503);
    }
  };
}
