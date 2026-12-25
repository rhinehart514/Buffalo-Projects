import { linkPage } from "../../linkPage";

import type { CohortInterestTokenResult } from "@/incubator/interestToken";

interface RouteParams {
  params: Promise<{ token: string }>;
}

interface ConfirmationDependencies {
  confirmInterest: (interestId: string) => Promise<boolean>;
  logError: (message: string, error: unknown) => void;
  siteUrl: string;
  verifyToken: (token: string) => CohortInterestTokenResult;
}

export function createCohortInterestConfirmationHandlers(
  dependencies: ConfirmationDependencies,
) {
  const invalidTokenResponse = (
    error: "invalid_format" | "invalid_signature" | "expired",
  ) => {
    const expired = error === "expired";
    return linkPage(
      expired ? 410 : 400,
      expired ? "This link has expired" : "This link is not valid",
      expired
        ? "Submit your email again to request a new confirmation."
        : "No interest was activated.",
      `<a href="${dependencies.siteUrl}/tuesdays">About Tuesday nights</a>`,
    );
  };

  const GET = async (_request: Request, { params }: RouteParams) => {
    const { token } = await params;
    const result = dependencies.verifyToken(token);
    if (!result.valid) {
      return invalidTokenResponse(result.error);
    }
    return linkPage(
      200,
      "Confirm your interest?",
      "Confirm that you own this email address and want updates about the group you registered interest in.",
      `<form method="post" action="/api/cohort-interest/confirm/${encodeURIComponent(token)}"><button type="submit">Confirm my interest</button></form>`,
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
        return linkPage(
          409,
          "Interest was not activated",
          "This request is no longer pending. Submit your email again if you still want to register.",
          `<a href="${dependencies.siteUrl}/tuesdays">About Tuesday nights</a>`,
        );
      }
      return linkPage(
        200,
        "Interest confirmed",
        "Your email is verified. We will contact you only about the group you registered interest in and its next steps.",
        `<a href="${dependencies.siteUrl}">Return to Buffalo Projects</a>`,
      );
    } catch (error) {
      dependencies.logError("Cohort interest confirmation failed", error);
      return linkPage(
        500,
        "We could not confirm your interest",
        "Nothing changed. Open this link again in a minute.",
      );
    }
  };

  return { GET, POST };
}
