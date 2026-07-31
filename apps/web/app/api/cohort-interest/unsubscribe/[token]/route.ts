import { NextResponse } from "next/server";

import { verifyCohortInterestRemovalToken } from "@/lib/cohortInterestToken";
import { unsubscribeCohortInterest } from "@/services/cohortInterestService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

interface RouteParams {
  params: Promise<{ token: string }>;
}

const responseHeaders = {
  "Cache-Control": "no-store",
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
  </head>
  <body style="margin:0;background:#000;color:#fff;font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${title}</h1>
      <p style="margin:0 0 28px;color:#b3b3b3">${message}</p>
      ${action}
    </main>
  </body>
</html>`;
}

function invalidTokenResponse(
  error: "invalid_format" | "invalid_signature" | "expired",
) {
  const expired = error === "expired";
  return new NextResponse(
    page(
      expired ? "This link has expired" : "This link is not valid",
      expired
        ? "Register your interest again to receive a new removal link."
        : "No cohort interest was changed.",
      `<a href="${getSiteUrl()}" style="color:#fff">Return to Buffalo Projects</a>`,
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

  return new NextResponse(
    page(
      "Remove cohort interest?",
      "This removes your cohort interest. You will no longer receive event communications from this registration.",
      `<form method="post" action="/api/cohort-interest/unsubscribe/${encodeURIComponent(token)}"><button type="submit" style="border:1px solid #fff;background:#fff;color:#000;padding:11px 16px;font:inherit;font-weight:600;cursor:pointer">Remove my interest</button></form>`,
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
    return new NextResponse(
      page(
        "Interest removed",
        "You will not receive cohort event communications from this registration. You can register again anytime.",
        `<a href="${getSiteUrl()}" style="color:#fff">Return to Buffalo Projects</a>`,
      ),
      { status: 200, headers: responseHeaders },
    );
  } catch (error) {
    logger.error("Cohort interest unsubscribe failed", error);
    return new NextResponse(
      page(
        "We could not remove your interest",
        "Nothing changed. Please try this link again in a moment.",
      ),
      { status: 500, headers: responseHeaders },
    );
  }
}
