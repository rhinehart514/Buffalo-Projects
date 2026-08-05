import {
  cohortInterestSubmissionSchema,
  type CohortInterestSource,
} from "@buffalo/schema";
import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { sendCohortInterestConfirmation } from "@/services/cohortInterestNotificationService";
import { submitCohortInterest } from "@/services/cohortInterestService";
import { logger } from "@/utils/logger";

const SUCCESS_BODY = { success: true } as const;

function success() {
  return NextResponse.json(SUCCESS_BODY);
}

function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host") || url.host;
  const protocol = forwardedProto || url.protocol.replace(":", "");
  return `${protocol}://${host}`;
}

function isSameOriginCohortInterestRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  try {
    return new URL(origin).origin === requestOrigin(request);
  } catch {
    return false;
  }
}

interface HandlerOptions {
  source: CohortInterestSource;
  acceptLegacyBuilding?: boolean;
}

export async function handleCohortInterestPost(
  request: Request,
  options: HandlerOptions,
) {
  if (!isSameOriginCohortInterestRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }
  const fields = body as Record<string, unknown>;

  // Honeypot submissions get the same response as genuine and duplicate ones.
  if (typeof fields["company"] === "string" && fields["company"].length > 0) {
    return success();
  }

  const rawExploration =
    fields["exploration"] ??
    (options.acceptLegacyBuilding ? fields["building"] : undefined);
  const exploration =
    typeof rawExploration === "string" && rawExploration.trim()
      ? rawExploration
      : undefined;
  const submission = {
    email: fields["email"],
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
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  const limited = await enforce(
    "api.cohort-interest-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  let result;
  try {
    result = await submitCohortInterest(parsed.data, options.source);
    if (!result.ok) {
      return NextResponse.json(
        { error: "Invalid submission" },
        { status: 400 },
      );
    }
  } catch (error) {
    logger.error("Failed to save cohort interest", error);
    return NextResponse.json(
      { error: "Could not save right now" },
      { status: 500 },
    );
  }

  if (result.isNew || result.resubscribed) {
    try {
      await sendCohortInterestConfirmation({
        id: result.id,
        email: result.email,
        resubscribed: result.resubscribed,
      });
    } catch (error) {
      // Persistence succeeded. A notification transport issue must not invite
      // repeat submissions or misrepresent the saved consent state.
      logger.warn("Cohort interest saved without confirmation", error);
    }
  }

  // Deliberately generic for first-time, duplicate, and resubmitted interest.
  return success();
}
