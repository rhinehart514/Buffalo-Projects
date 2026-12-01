import type { CohortInterestConfirmationTokenResult } from "@/incubator/interestConfirmationToken";
import { renderInterestPage as page } from "@/incubator/interestPage";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { nextResponse } from "@/lib/http/response";

interface RouteParams {
  params: Promise<{ token: string }>;
}

interface ConfirmationDependencies {
  confirmInterest: (interestId: string) => Promise<boolean>;
  logError: (message: string, error: unknown) => void;
  siteUrl: string;
  verifyToken: (token: string) => CohortInterestConfirmationTokenResult;
}

const responseHeaders = {
  "Cache-Control": CACHE_CONTROL.noStore,
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export function createCohortInterestConfirmationHandlers(
  dependencies: ConfirmationDependencies,
) {
  const invalidTokenResponse = (
    error: "invalid_format" | "invalid_signature" | "expired",
  ) => {
    const expired = error === "expired";
    return nextResponse(
      page(
        expired ? "This link has expired" : "This link is not valid",
        expired
          ? "Submit your email again to request a new confirmation."
          : "No cohort interest was activated.",
        `<a href="${dependencies.siteUrl}/cohorts/october-13">See every Tuesday</a>`,
      ),
      { status: expired ? 410 : 400, headers: responseHeaders },
    );
  };

  const GET = async (_request: Request, { params }: RouteParams) => {
    const { token } = await params;
    const result = dependencies.verifyToken(token);
    if (!result.valid) {
      return invalidTokenResponse(result.error);
    }
    return nextResponse(
      page(
        "Confirm your interest?",
        "Confirm that you own this email address and want updates about the group you registered interest in.",
        `<form method="post" action="/api/cohort-interest/confirm/${encodeURIComponent(token)}"><button type="submit">Confirm my interest</button></form>`,
      ),
      { status: 200, headers: responseHeaders },
    );
  };

  const POST = async (_request: Request, { params }: RouteParams) => {
    const { token } = await params;
    const result = dependencies.verifyToken(token);
    if (!result.valid) {
      return invalidTokenResponse(result.error);
    }
    try {
      const confirmed = await dependencies.confirmInterest(result.interestId);
      if (!confirmed) {
        return nextResponse(
          page(
            "Interest was not activated",
            "This request is no longer pending. Submit your email again if you still want to register.",
            `<a href="${dependencies.siteUrl}/cohorts/october-13">See every Tuesday</a>`,
          ),
          { status: 409, headers: responseHeaders },
        );
      }
      return nextResponse(
        page(
          "Interest confirmed",
          "Your email is verified. We will contact you only about the group you registered interest in and its next steps.",
          `<a href="${dependencies.siteUrl}">Return to Buffalo Projects</a>`,
        ),
        { status: 200, headers: responseHeaders },
      );
    } catch (error) {
      dependencies.logError("Cohort interest confirmation failed", error);
      return nextResponse(
        page(
          "We could not confirm your interest",
          "Nothing changed. Please try this link again in a moment.",
        ),
        { status: 500, headers: responseHeaders },
      );
    }
  };

  return { GET, POST };
}
