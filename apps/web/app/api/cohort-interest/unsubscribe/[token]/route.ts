import { unsubscribeCohortInterest } from "@/incubator/interest";
import { verifyCohortInterestRemovalToken } from "@/incubator/interestToken";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { nextResponse } from "@/lib/http/response";
import { BUFFALO_BRAND, PUBLIC_EDITORIAL } from "@/tokens";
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

function page(title: string, message: string, action = ""): string {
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
