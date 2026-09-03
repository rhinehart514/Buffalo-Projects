import { NextResponse } from "next/server";

import { verifyNetworkSubject, type NetworkSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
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

const CACHE_CONTROL = "private, no-store";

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
  ok: false;
  error: string;
  detail?: string;
};

type ClaimSubmissionResponse = {
  ok: true;
  status: "pending";
  requestId: string;
  created: boolean;
  message: string;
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

type ClaimResponseBody =
  | ClaimErrorResponse
  | ClaimSubmissionResponse
  | ClaimStatusResponse;

function privateJson(body: ClaimResponseBody, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}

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
    value = await request.json();
  } catch {
    throw new Error("Request body must be valid JSON");
  }
  return organizationClaimRequestInputSchema.parse(value);
}

function invalidCommand(detail?: string): NextResponse {
  const body: ClaimErrorResponse = {
    ok: false,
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
        { ok: false, error: "A prior claim request has already been reviewed" },
        409,
      );
    }
  }
  return privateJson(
    { ok: false, error: "Claim request could not be saved" },
    503,
  );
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
      return privateJson({ ok: false, error: "Authentication required" }, 401);
    }
    if (!subject.email || !subject.emailVerified) {
      return privateJson(
        {
          ok: false,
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
        privateJson({ ok: false, error: "Too many claim requests" }, 429)
      );
    }

    const identifier = normalizedIdentifier(idOrSlug);
    if (!identifier) {
      return privateJson(
        { ok: false, error: "Invalid Organization identity" },
        400,
      );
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
    } catch {
      return privateJson(
        { ok: false, error: "Organization is unavailable" },
        404,
      );
    }
    if (!result.found || !result.projection) {
      return privateJson(
        { ok: false, error: "Organization is unavailable" },
        404,
      );
    }

    const { organization } = result.projection;
    if (organization.stewardship !== "unclaimed") {
      return privateJson(
        {
          ok: false,
          error:
            organization.stewardship === "pending"
              ? "Stewardship is already under review"
              : "Organization stewardship is not available",
        },
        409,
      );
    }
    if (organization.revision !== command.expectedRevision) {
      return privateJson(
        { ok: false, error: "Organization changed; reload before retrying" },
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
            "Your request is pending review. Public stewardship now shows pending. No Organization access was granted.",
        },
        created.created ? 201 : 200,
      );
    } catch (error) {
      return error instanceof Error
        ? claimError(error)
        : privateJson(
            { ok: false, error: "Claim request could not be saved" },
            503,
          );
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
      return privateJson({ ok: false, error: "Authentication required" }, 401);
    }
    const rateLimit = await resolved.rateLimit(
      request,
      `organization-claim-status:${subject.uid}`,
    );
    if (!rateLimit.allowed) {
      return (
        rateLimit.response ??
        privateJson({ ok: false, error: "Too many claim requests" }, 429)
      );
    }
    const identifier = normalizedIdentifier(idOrSlug);
    if (!identifier) {
      return privateJson(
        { ok: false, error: "Invalid Organization identity" },
        400,
      );
    }

    let result: FindOrganizationResult;
    try {
      result = await resolved.findOrganization({ idOrSlug: identifier });
    } catch {
      return privateJson(
        { ok: false, error: "Organization is unavailable" },
        404,
      );
    }
    if (!result.found || !result.projection) {
      return privateJson(
        { ok: false, error: "Organization is unavailable" },
        404,
      );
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
          (result.projection.organization.stewardship === "unclaimed"
            ? "available"
            : "unavailable"),
      };
      if (claimRequest) {
        body.requestId = claimRequest.id;
      }
      return privateJson(body);
    } catch {
      return privateJson(
        { ok: false, error: "Claim status could not be read" },
        503,
      );
    }
  };
}
