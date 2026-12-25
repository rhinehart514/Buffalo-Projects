import { randomBytes } from "node:crypto";

import {
  cohortInterestSubmissionSchema,
  type CohortInterestSource,
  type CohortInterestSubmission,
} from "@buffalo/schema";

import {
  saveCohortInterestPlanning,
  submitCohortInterest,
} from "@/incubator/interest";
import {
  COHORT_INTEREST_UNAVAILABLE_MESSAGE,
  isCohortInterestEnabled,
} from "@/incubator/interestAvailability";
import { sendCohortInterestVerification } from "@/incubator/interestEmail";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { jsonResponse } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

function success(planningToken = randomBytes(32).toString("base64url")) {
  return jsonResponse(
    { success: true, planningToken },
    { headers: { "Cache-Control": CACHE_CONTROL.privateNoStore } },
  );
}

export function isSameOriginCohortInterestRequest(request: Request): boolean {
  return isTrustedSiteOrigin(
    request,
    getSiteUrl(),
    process.env.NODE_ENV === "production",
    true,
  );
}

export async function handleCohortInterestPost(
  request: Request,
  source: CohortInterestSource,
) {
  if (!isSameOriginCohortInterestRequest(request)) {
    return jsonResponse({ error: "Forbidden" }, { status: 403 });
  }

  if (!isCohortInterestEnabled()) {
    return jsonResponse(
      { error: COHORT_INTEREST_UNAVAILABLE_MESSAGE },
      { status: 503, headers: { "Cache-Control": CACHE_CONTROL.noStore } },
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: "Invalid submission" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "Invalid submission" }, { status: 400 });
  }
  const fields = body as {
    accessNeeds?: unknown;
    availability?: unknown;
    communicationConsent?: unknown;
    company?: unknown;
    email?: unknown;
    groups?: unknown;
    experience?: unknown;
    exploration?: unknown;
    name?: unknown;
    participation?: unknown;
    planningToken?: unknown;
  };

  // Honeypot submissions get the same response as genuine and duplicate ones.
  if (typeof fields["company"] === "string" && fields["company"].length > 0) {
    return success();
  }

  const rawExploration = fields["exploration"];
  const exploration =
    typeof rawExploration === "string" && rawExploration.trim()
      ? rawExploration
      : undefined;
  const submission = {
    email: fields["email"],
    ...(fields["groups"] !== undefined ? { groups: fields["groups"] } : {}),
    communicationConsent: fields["communicationConsent"],
    ...(exploration ? { exploration } : {}),
    ...(typeof fields["accessNeeds"] === "string" &&
    fields["accessNeeds"].trim()
      ? { accessNeeds: fields["accessNeeds"] }
      : {}),
    ...(typeof fields["name"] === "string" ? { name: fields["name"] } : {}),
    ...(typeof fields["experience"] === "string"
      ? { experience: fields["experience"] }
      : {}),
    ...(typeof fields["participation"] === "string"
      ? { participation: fields["participation"] }
      : {}),
    ...(Array.isArray(fields["availability"])
      ? { availability: fields["availability"] }
      : {}),
  };
  const parsed = cohortInterestSubmissionSchema.safeParse(submission);
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid submission" }, { status: 400 });
  }

  const limited = await enforce(
    "api.cohort-interest-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  const planningToken = fields["planningToken"];
  if (typeof planningToken === "string") {
    try {
      // The response stays generic so the endpoint cannot reveal whether an
      // address is registered or whether a continuation receipt was valid.
      await saveCohortInterestPlanning(parsed.data, planningToken);
      return success();
    } catch (error) {
      logger.error("Failed to save cohort planning", error);
      return jsonResponse(
        { error: "Could not save right now" },
        { status: 500 },
      );
    }
  }

  return registerCohortInterest(parsed.data, source);
}

/**
 * Stores consented interest and sends the confirmation email. Shared by this
 * site's own form and by trusted partner sites, which authenticate differently.
 */
export async function registerCohortInterest(
  submission: CohortInterestSubmission,
  source: CohortInterestSource,
) {
  let result;
  try {
    result = await submitCohortInterest(submission, source);
    if (!result.ok) {
      return jsonResponse({ error: "Invalid submission" }, { status: 400 });
    }
  } catch (error) {
    logger.error("Failed to save cohort interest", error);
    return jsonResponse({ error: "Could not save right now" }, { status: 500 });
  }

  if (result.shouldSendVerification) {
    try {
      const delivery = await sendCohortInterestVerification({
        id: result.id,
        email: result.email,
      });
      if (!delivery.sent) {
        throw new Error(delivery.error ?? "delivery_failed");
      }
    } catch (error) {
      logger.error("Failed to send cohort interest verification", error);
      return jsonResponse(
        { error: "Could not send confirmation email" },
        { status: 503, headers: { "Cache-Control": CACHE_CONTROL.noStore } },
      );
    }
  }

  // Deliberately generic for first-time, duplicate, and resubmitted interest.
  return success(result.planningToken);
}
