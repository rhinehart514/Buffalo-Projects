import { linkPage } from "../../linkPage";

import { unsubscribeCohortInterest } from "@/incubator/interest";
import { verifyCohortInterestToken } from "@/incubator/interestToken";
import { getSiteUrl } from "@/lib/siteOrigin";
import { logger } from "@/utils/logger";

interface RouteParams {
  params: Promise<{ token: string }>;
}

function invalidTokenResponse(
  error: "invalid_format" | "invalid_signature" | "expired",
) {
  const expired = error === "expired";
  return linkPage(
    expired ? 410 : 400,
    expired ? "This link has expired" : "This link is not valid",
    expired
      ? "Register your interest again to receive a new removal link."
      : "No interest was changed.",
    `<a href="${getSiteUrl()}">Return to Buffalo Projects</a>`,
  );
}

/**
 * Email scanners frequently open GET links. Show a confirmation first and
 * reserve the state change for the explicit POST.
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { token } = await params;
  const result = verifyCohortInterestToken(token, "remove");
  if (!result.valid) {
    return invalidTokenResponse(result.error);
  }

  return linkPage(
    200,
    "Remove cohort interest?",
    "This removes your cohort interest. You will no longer receive event communications from this registration.",
    `<form method="post" action="/api/cohort-interest/unsubscribe/${encodeURIComponent(token)}"><button type="submit">Remove my interest</button></form>`,
  );
}

export async function POST(_request: Request, { params }: RouteParams) {
  const { token } = await params;
  const result = verifyCohortInterestToken(token, "remove");
  if (!result.valid) {
    return invalidTokenResponse(result.error);
  }

  try {
    await unsubscribeCohortInterest(result.interestId);
    return linkPage(
      200,
      "Interest removed",
      "You will not receive cohort event communications from this registration. You can register again anytime.",
      `<a href="${getSiteUrl()}">Return to Buffalo Projects</a>`,
    );
  } catch (error) {
    logger.error("Cohort interest unsubscribe failed", error);
    return linkPage(
      500,
      "We could not remove your interest",
      "Nothing changed. Open this link again in a minute.",
    );
  }
}
