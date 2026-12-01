import type { NextResponse } from "next/server";

import { readJsonBody } from "@/lib/http/body";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import {
  findPublicOrganization,
  type FindOrganizationInput,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
  organizationClaimRequestInputSchema,
  type OrganizationClaimRequestInput,
  type OrganizationClaimRequestStore,
} from "@/organizations/claimRequests";

interface ClaimRouteDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly findOrganization: (
    input: FindOrganizationInput,
  ) => Promise<FindOrganizationResult>;
  readonly store: OrganizationClaimRequestStore;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly now: () => Date;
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
    ...dependencies,
  };
}

/**
 * Build the claim handler with injectable seams. The production route supplies
 * the real Firebase verifier, public capability, limiter, and store; the
 * seams make the no-auto-grant boundary directly testable.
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
      const asked = await resolved.store.getForSubject(
        result.projection.organization.id,
        subject.uid,
      );
      // A claim its person withdrew leaves the page as if they never asked.
      const claimRequest = asked?.status === "withdrawn" ? null : asked;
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
 * The caller takes back their own pending request. The request is found by
 * the caller's own identity, so nobody can withdraw another person's claim;
 * a reviewer decides through review instead.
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
      const withdrawn = await resolved.store.withdraw({
        organizationId: result.projection.organization.id,
        subjectId: subject.uid,
        now: resolved.now(),
      });
      return privateJson({
        ok: true,
        status: withdrawn.status,
        requestId: withdrawn.id,
      });
    } catch (error) {
      if (error instanceof OrganizationClaimRequestError) {
        if (error.code === "unavailable") {
          return privateJson(
            { error: "You have no claim on this page to withdraw" },
            404,
          );
        }
        if (error.code === "conflict") {
          return privateJson({ error: "This claim was already decided" }, 409);
        }
      }
      console.error("[organizations] claim withdraw failed", identifier, error);
      return privateJson({ error: "Claim could not be withdrawn" }, 503);
    }
  };
}
