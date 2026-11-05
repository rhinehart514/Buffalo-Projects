import type { CohortInterestConfirmationTokenResult } from "@/incubator/interestConfirmationToken";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { nextResponse } from "@/lib/http/response";
import { BUFFALO_BRAND, PUBLIC_EDITORIAL } from "@/tokens";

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

function page(title: string, message: string, action = "") {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · Buffalo Projects</title>
    <style>
      :root { color-scheme: light; }
      a { color: ${BUFFALO_BRAND.accent.dark}; text-underline-offset: .2em; }
      a:focus-visible, button:focus-visible { outline: 3px solid ${BUFFALO_BRAND.accent.primary}; outline-offset: 3px; }
      button { border: 1px solid ${BUFFALO_BRAND.accent.primary}; border-radius: 10px; background: ${BUFFALO_BRAND.accent.primary}; color: ${BUFFALO_BRAND.accent.foreground}; padding: 11px 16px; font: inherit; font-weight: 600; cursor: pointer; }
      button:hover { border-color: ${BUFFALO_BRAND.accent.hover}; background: ${BUFFALO_BRAND.accent.hover}; }
    </style>
  </head>
  <body style="margin:0;background:${PUBLIC_EDITORIAL.canvas};color:${PUBLIC_EDITORIAL.ink};font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${title}</h1>
      <p style="margin:0 0 28px;color:${PUBLIC_EDITORIAL.muted}">${message}</p>
      ${action}
    </main>
  </body>
</html>`;
}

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
        `<a href="${dependencies.siteUrl}/cohorts/interest">Explore cohorts</a>`,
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
            `<a href="${dependencies.siteUrl}/cohorts/interest">Explore cohorts</a>`,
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
