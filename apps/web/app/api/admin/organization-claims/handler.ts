import type { NextResponse } from "next/server";
import { z } from "zod";

import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { organizationPath } from "@/lib/pagePaths";
import { sendClaimOutcomeEmail } from "@/organizations/claimOutcomeEmail";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
  type OrganizationClaimRequestStore,
} from "@/organizations/claimRequests";
import { verifyAdmin } from "@/services/http/adminAuth";
import { joinOrganizationTeam } from "@/teams/store";
import { logger } from "@/utils/logger";

interface AdminIdentity {
  readonly uid: string;
}

interface Dependencies {
  readonly authenticate: (request: Request) => Promise<AdminIdentity | null>;
  readonly store: OrganizationClaimRequestStore;
  readonly now: () => Date;
  /** Puts the person a granted claim names on the team that speaks for it. */
  readonly joinTeam: typeof joinOrganizationTeam;
  /** Tells the claimant the outcome; sends nothing unless ORGANIZATION_CLAIM_EMAILS=1. */
  readonly tellClaimant: typeof sendClaimOutcomeEmail;
}

const reviewCommandSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().min(1).max(1_000),
  })
  .strict();

function jsonError(error: string, status: number): NextResponse {
  return jsonResponse(
    { error },
    {
      status,
      headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
    },
  );
}

function dependencies(overrides: Partial<Dependencies>): Dependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    store: createOrganizationClaimRequestStore(),
    now: () => new Date(),
    joinTeam: joinOrganizationTeam,
    tellClaimant: sendClaimOutcomeEmail,
    ...overrides,
  };
}

function safeClaim(
  request: Awaited<ReturnType<OrganizationClaimRequestStore["get"]>>,
) {
  if (!request) {
    return null;
  }
  return {
    id: request.id,
    organizationId: request.organizationId,
    organizationSlug: request.organizationSlug,
    organizationRevision: request.organizationRevision,
    claimantEmail: request.claimantEmail,
    reason: request.reason,
    evidenceUrls: request.evidenceUrls,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    reviewedAt: request.reviewedAt,
    reviewedBy: request.reviewedBy,
    reviewReason: request.reviewReason,
    revision: request.revision,
    postings: request.postings.map(({ id, fields }) => ({
      id,
      title: fields.title,
      pay: fields.pay ?? null,
      location: fields.location ?? null,
      description: fields.description,
    })),
  };
}

function reviewError(error: Error): NextResponse {
  if (error instanceof z.ZodError) {
    return jsonError("Review decision is invalid", 400);
  }
  if (error instanceof OrganizationClaimRequestError) {
    if (error.code === "unavailable") {
      return jsonError("Claim request is unavailable", 404);
    }
    if (error.code === "conflict" || error.code === "already_exists") {
      return jsonError(error.message, 409);
    }
  }
  return jsonError("Claim review failed", 500);
}

export function createListOrganizationClaimsHandler(
  overrides: Partial<Dependencies> = {},
) {
  const resolved = dependencies(overrides);
  return async function list(request: Request): Promise<Response> {
    const admin = await resolved.authenticate(request);
    if (!admin) {
      return jsonError(
        "Unauthorized",
        adminRejectionStatus(request, "credential-present"),
      );
    }
    try {
      const claims = await resolved.store.listPending(100);
      return jsonResponse(
        { ok: true, claims: claims.map(safeClaim) },
        { headers: { "Cache-Control": CACHE_CONTROL.privateNoStore } },
      );
    } catch (error) {
      return reviewError(
        error instanceof Error ? error : new Error("Claim review failed"),
      );
    }
  };
}

export function createReviewOrganizationClaimHandler(
  overrides: Partial<Dependencies> = {},
) {
  const resolved = dependencies(overrides);
  return async function review(
    request: Request,
    requestId: string,
  ): Promise<Response> {
    const admin = await resolved.authenticate(request);
    if (!admin) {
      return jsonError(
        "Unauthorized",
        adminRejectionStatus(request, "credential-present"),
      );
    }
    let rawCommand: unknown;
    let identifier: string;
    try {
      rawCommand = await readJsonBody(request);
      identifier = decodeURIComponent(requestId);
    } catch {
      return jsonError("Review decision is invalid", 400);
    }
    const parsed = reviewCommandSchema.safeParse(rawCommand);
    if (!parsed.success) {
      return jsonError("Review decision is invalid", 400);
    }
    try {
      const command = parsed.data;
      const result = await resolved.store.review({
        requestId: identifier,
        reviewerId: admin.uid,
        decision: command.decision,
        reason: command.reason,
        now: resolved.now(),
      });
      // An approved claim names a person on the record: they land on its team.
      // A failure here never takes the approval back.
      if (
        command.decision === "approve" &&
        result.grant?.subjectKind === "person"
      ) {
        await resolved
          .joinTeam({
            organizationId: result.organization.id,
            name: result.organization.displayName,
            uid: result.grant.subjectId,
          })
          .catch(() =>
            logger.warn("Organization team not joined after approval", {
              organizationId: result.organization.id,
            }),
          );
      }
      // The claimant sees the outcome on the page and in their Team; an email
      // goes too only when sending is switched on.
      if (result.request.claimantEmail && result.changed) {
        await resolved
          .tellClaimant({
            to: result.request.claimantEmail,
            claim: {
              organizationName: result.organization.displayName,
              pageHref: organizationPath(result.organization.slug),
              status: result.request.status,
              at: result.request.reviewedAt ?? resolved.now().toISOString(),
              atOnce: false,
            },
          })
          .catch(() => "failed" as const);
      }
      return jsonResponse(
        {
          ok: true,
          claim: safeClaim(result.request),
          organization: {
            id: result.organization.id,
            slug: result.organization.slug,
            stewardship: result.organization.stewardship,
            revision: result.organization.revision,
          },
          grant: result.grant
            ? {
                id: result.grant.id,
                role: result.grant.role,
                status: result.grant.status,
                effectiveAt: result.grant.effectiveAt,
              }
            : null,
          changed: result.changed,
        },
        { headers: { "Cache-Control": CACHE_CONTROL.privateNoStore } },
      );
    } catch (error) {
      return reviewError(
        error instanceof Error ? error : new Error("Claim review failed"),
      );
    }
  };
}
