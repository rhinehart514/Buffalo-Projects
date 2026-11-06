import { unsubscribeCohortInterest } from "@/incubator/interest";
import { renderInterestPage as page } from "@/incubator/interestPage";
import { verifyCohortInterestRemovalToken } from "@/incubator/interestToken";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { nextResponse } from "@/lib/http/response";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

interface RouteParams {
  params: Promise<{ token: string }>;
}

const responseHeaders = {
  "Cache-Control": CACHE_CONTROL.noStore,
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "no-referrer",
};

function invalidTokenResponse(
  error: "invalid_format" | "invalid_signature" | "expired",
) {
  const expired = error === "expired";
  return nextResponse(
    page(
      expired ? "This link has expired" : "This link is not valid",
      expired
        ? "Register your interest again to receive a new removal link."
        : "No cohort interest was changed.",
      `<a href="${getSiteUrl()}">Return to Buffalo Projects</a>`,
    ),
    { status: expired ? 410 : 400, headers: responseHeaders },
  );
}

/**
 * Email scanners frequently open GET links. Show a confirmation first and
 * reserve the state change for the explicit POST.
 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { token } = await params;
  const result = verifyCohortInterestRemovalToken(token);
  if (!result.valid) {
    return invalidTokenResponse(result.error);
  }

  return nextResponse(
    page(
      "Remove cohort interest?",
      "This removes your cohort interest. You will no longer receive event communications from this registration.",
      `<form method="post" action="/api/cohort-interest/unsubscribe/${encodeURIComponent(token)}"><button type="submit">Remove my interest</button></form>`,
    ),
    { status: 200, headers: responseHeaders },
  );
}

export async function POST(_request: Request, { params }: RouteParams) {
  const { token } = await params;
  const result = verifyCohortInterestRemovalToken(token);
  if (!result.valid) {
    return invalidTokenResponse(result.error);
  }

  try {
    await unsubscribeCohortInterest(result.interestId);
    return nextResponse(
      page(
        "Interest removed",
        "You will not receive cohort event communications from this registration. You can register again anytime.",
        `<a href="${getSiteUrl()}">Return to Buffalo Projects</a>`,
      ),
      { status: 200, headers: responseHeaders },
    );
  } catch (error) {
    logger.error("Cohort interest unsubscribe failed", error);
    return nextResponse(
      page(
        "We could not remove your interest",
        "Nothing changed. Please try this link again in a moment.",
      ),
      { status: 500, headers: responseHeaders },
    );
  }
}
