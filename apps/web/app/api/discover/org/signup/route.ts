import { businessHiringBetaSubmissionSchema } from "@buffalo/schema";
import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { submitBusinessHiringBetaInterest } from "@/services/businessHiringBetaService";
import { logger } from "@/utils/logger";

const SUCCESS_BODY = { success: true } as const;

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

function isSameOrigin(request: Request): boolean {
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

/**
 * Capture beta interest only. This deliberately does not create an org,
 * issue an API key, or enable the dormant Discovery MCP.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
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
  if (typeof fields["faxNumber"] === "string" && fields["faxNumber"].length) {
    return NextResponse.json(SUCCESS_BODY);
  }

  const parsed = businessHiringBetaSubmissionSchema.safeParse({
    contactName: fields["contactName"],
    email: fields["email"],
    businessName: fields["businessName"],
    ...(typeof fields["website"] === "string" && fields["website"].trim()
      ? { website: fields["website"] }
      : {}),
    roleTitle: fields["roleTitle"],
    roleOutcome: fields["roleOutcome"],
    hiringTiming: fields["hiringTiming"],
    communicationConsent: fields["communicationConsent"],
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  const limited = await enforce(
    "api.business-hiring-beta-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  try {
    const result = await submitBusinessHiringBetaInterest(parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: "Invalid submission" },
        { status: 400 },
      );
    }
    return NextResponse.json(SUCCESS_BODY);
  } catch (error) {
    logger.error("Failed to save business hiring beta interest", error);
    return NextResponse.json(
      { error: "Could not save right now" },
      { status: 500 },
    );
  }
}
