import { NextResponse } from "next/server";

import { verifyNetworkSubject, type NetworkSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
  organizationClaimRequestInputSchema,
  type OrganizationClaimRequestStore,
} from "@/organizations/claimRequests";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const CACHE_CONTROL = "private, no-store";

interface ClaimRouteDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly findOrganization: (
    input: unknown,
  ) => Promise<FindOrganizationResult>;
  readonly store: OrganizationClaimRequestStore;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly now: () => Date;
}

interface ClaimRouteParams {
  readonly params: Promise<{ idOrSlug: string }>;
}

function privateJson(body: unknown, status = 200): NextResponse {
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

async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new Error("Request body must be valid JSON");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}

function invalidCommand(error: unknown): NextResponse {
  return privateJson(
    {
      ok: false,
      error: "Organization claim request is invalid",
      ...(error instanceof Error ? { detail: error.message } : {}),
    },
    400,
  );
}

function claimError(error: unknown): NextResponse {
  if (error instanceof OrganizationClaimRequestError) {
    if (error.code === "invalid_input") {
      return invalidCommand(error);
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
    findOrganization: (input) => findPublicOrganization(input),
    store: createOrganizationClaimRequestStore(),
    rateLimit: enforceApiRateLimit,
    now: () => new Date(),
    ...dependencies,
  };
}

/**
 * Build the claim handler with injectable seams. The production export below
 * supplies the real Firebase verifier, public capability, limiter, and store;
 * the seams make the no-auto-grant boundary directly testable.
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
      command = organizationClaimRequestInputSchema.parse(
        await readJsonObject(request),
      );
    } catch (error) {
      return invalidCommand(error);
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
      return claimError(error);
    }
  };
}

/** Read only the current subject's pending state; no claimant details leave the server. */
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
      const pending = await resolved.store.getPendingForSubject(
        result.projection.organization.id,
        subject.uid,
      );
      return privateJson({
        ok: true,
        status: pending ? "pending" : "available",
        ...(pending ? { requestId: pending.id } : {}),
      });
    } catch {
      return privateJson(
        { ok: false, error: "Claim status could not be read" },
        503,
      );
    }
  };
}

const postClaimRequest = createOrganizationClaimHandler();
const getClaimStatus = createOrganizationClaimStatusHandler();

export async function GET(
  request: Request,
  { params }: ClaimRouteParams,
): Promise<Response> {
  const { idOrSlug } = await params;
  return getClaimStatus(request, idOrSlug);
}

export async function POST(
  request: Request,
  { params }: ClaimRouteParams,
): Promise<Response> {
  const { idOrSlug } = await params;
  return postClaimRequest(request, idOrSlug);
}
