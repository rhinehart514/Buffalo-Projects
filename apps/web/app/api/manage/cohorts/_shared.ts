import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { CohortCapabilityError } from "@/cohorts/capabilities";
import type { CohortMeetingV1 } from "@/cohorts/contracts";
import { CohortPolicyError } from "@/cohorts/policy";
import {
  CohortRepositoryError,
  createFirestoreCohortRepository,
  type CohortRepository,
} from "@/cohorts/repository";
import type { CohortSpaceRequest } from "@/cohorts/spaceRequests";
import { createCohortSpaceRequests } from "@/composition/cohortSpaceRequests";
import { verifyNetworkSubject, type NetworkSubject } from "@/lib/networkAuth";
import { OrganizationCapabilityError } from "@/organizations/capabilities";
import { SpaceCapabilityError } from "@/spaces/capabilities";

/** Keep management route handlers small and make their auth/error behavior identical. */
export function getCohortRepository(): CohortRepository {
  return createFirestoreCohortRepository();
}

export { createCohortSpaceRequests };

export async function authenticateCohortSubject(
  request: Request,
): Promise<NetworkSubject | null> {
  return verifyNetworkSubject(request);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { ok: false, error: "Authentication required" },
    { status: 401 },
  );
}

/**
 * A private resource must not reveal whether an id exists to a subject without
 * an active grant. Capability errors intentionally collapse to 404 here.
 */
export function privateUnavailableResponse(): NextResponse {
  return NextResponse.json(
    { ok: false, error: "Cohort is unavailable" },
    { status: 404 },
  );
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted request data before field access.
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readJsonRecord(
  request: Request,
): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new ZodError([
      {
        code: "custom",
        path: [],
        message: "Request body must be valid JSON",
      },
    ]);
  }
  if (!isRecord(value)) {
    throw new ZodError([
      {
        code: "custom",
        path: [],
        message: "Request body must be a JSON object",
      },
    ]);
  }
  return value;
}

export function expectedRevisionFrom(body: Record<string, unknown>): number {
  return z.number().int().positive().parse(body["expectedRevision"]);
}

export function requestIdFrom(body: Record<string, unknown>): string | null {
  const value = body["requestId"];
  if (value === undefined || value === null) {
    return null;
  }
  return z.string().trim().min(1).max(200).parse(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Response serialization is the final JSON boundary for validated route data.
export function dataResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: { "cache-control": "private, no-store" },
    },
  );
}

/** Revalidate exact private/public projection keys after a committed write. */
export function invalidateCohortProjection(
  cohortId: string,
  slug?: string | null,
): void {
  try {
    revalidateTag(`cohort:${cohortId}`);
    revalidatePath("/", "page");
    revalidatePath("/events", "page");
    revalidatePath("/api/cohorts");
    revalidatePath("/api/cohorts/sessions");
    revalidatePath("/events/calendar.ics");
    revalidatePath("/cohorts/[slug]", "page");
    revalidatePath("/organizations/[slug]", "page");
    revalidatePath("/spaces/[slug]", "page");
    revalidateTag(`cohort-public:${cohortId}`);
    revalidatePath(`/api/cohorts/${cohortId}/public`);
    revalidatePath(`/api/cohorts/${cohortId}`);
    if (slug) {
      revalidatePath(`/cohorts/${slug}`);
    }
  } catch {
    // Dynamic route handlers and unit tests may have no cache context.
  }
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Route failures are normalized into a safe response at this boundary.
export function mapCohortError(error: unknown): NextResponse {
  if (error instanceof OrganizationCapabilityError) {
    return NextResponse.json(
      {
        error:
          "You need publishing authority for that organization to attach it.",
      },
      { status: 403 },
    );
  }
  if (error instanceof SpaceCapabilityError) {
    if (error.code === "unauthorized" || error.code === "not-found") {
      return privateUnavailableResponse();
    }
    if (error.code === "conflict") {
      return NextResponse.json(
        { ok: false, error: error.message, code: "request-conflict" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 },
    );
  }
  if (error instanceof CohortCapabilityError) {
    if (
      error.code === "unavailable" ||
      error.code === "forbidden" ||
      error.code === "space-manager-unavailable"
    ) {
      return privateUnavailableResponse();
    }
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 },
    );
  }

  if (error instanceof CohortPolicyError) {
    if (
      error.code === "invalid-invitation" ||
      error.code === "public-summary-unavailable" ||
      error.code === "grant-inactive"
    ) {
      return privateUnavailableResponse();
    }
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 },
    );
  }

  if (error instanceof CohortRepositoryError) {
    if (error.code === "not-found") {
      return privateUnavailableResponse();
    }
    if (error.code === "revision-conflict") {
      return NextResponse.json(
        {
          ok: false,
          error: "Cohort changed before this action was committed",
          code: error.code,
          expectedRevision: error.expectedRevision,
          actualRevision: error.actualRevision,
        },
        { status: 409 },
      );
    }
    if (
      error.code === "already-exists" ||
      error.code === "idempotency-conflict"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "That Cohort action has already been applied",
          code: error.code,
        },
        { status: 409 },
      );
    }
    if (error.code === "invalid-record") {
      return NextResponse.json(
        { ok: false, error: "Cohort data is invalid" },
        { status: 500 },
      );
    }
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { ok: false, error: "Request data is invalid", issues: error.issues },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { ok: false, error: "Cohort operation failed" },
    { status: 500 },
  );
}

export function redactInvitation(invitation: {
  id: string;
  resourceType: "cohort";
  resourceId: string;
  invitedAddress: string;
  intendedRole: string;
  inviterSubjectId: string;
  expiresAt: string;
  status: string;
  acceptedSubjectId: string | null;
  createdAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  revision: number;
}): Record<string, unknown> {
  // tokenHash is deliberately omitted. It is a bearer credential even though
  // it is one-way and cannot be used to reconstruct the invitation token.
  return {
    id: invitation.id,
    resourceType: invitation.resourceType,
    resourceId: invitation.resourceId,
    invitedAddress: invitation.invitedAddress,
    intendedRole: invitation.intendedRole,
    expiresAt: invitation.expiresAt,
    status: invitation.status,
    accepted: invitation.status === "accepted",
    createdAt: invitation.createdAt,
    acceptedAt: invitation.acceptedAt,
    revokedAt: invitation.revokedAt,
    revision: invitation.revision,
  };
}

/** Private UI-safe meeting fields; the creator subject binding stays server-side. */
export function privateMeetingView(
  meeting: CohortMeetingV1,
): Record<string, unknown> {
  return {
    id: meeting.id,
    title: meeting.title,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    provider: meeting.provider,
    meetingUrl: meeting.meetingUrl,
    location: meeting.location ?? null,
    agenda: meeting.agenda ?? null,
    status: meeting.status,
  };
}

/** Cohort-safe view of the Space-owned request. Contact stays server-side. */
export function privateSpaceQueueView(
  request: CohortSpaceRequest,
): Record<string, unknown> {
  return {
    id: request.id,
    spaceId: request.spaceId,
    requestedWindow: {
      startsAt: request.requestedStartsAt,
      endsAt: request.requestedEndsAt,
    },
    approximateGroupSize: request.approximateGroupSize,
    purposeSummary: request.purposeSummary,
    requiredAccessOrEquipment: [
      request.accessNeeds,
      request.equipmentNeeds,
    ].filter((value): value is string => Boolean(value)),
    state: request.status,
    updatedAt: request.updatedAt,
    expiresAt: request.expiresAt,
    operatorResponse: request.operatorResponse,
    conditions: request.conditions,
  };
}
