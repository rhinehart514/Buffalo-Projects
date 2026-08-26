import { NextResponse } from "next/server";

import type { VerifyResult } from "@/lib/unsubscribeToken";

interface RouteParams {
  params: Promise<{ token: string }>;
}

interface UnsubscribeDependencies {
  siteUrl: string;
  updatePreference: (builderId: string, templateKey: string) => Promise<void>;
  verifyToken: (token: string) => VerifyResult;
}

const responseHeaders = {
  "Cache-Control": "no-store",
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
  </head>
  <body style="margin:0;background:#f7f3e8;color:#101a2b;font:16px/1.5 system-ui,-apple-system,sans-serif">
    <main style="box-sizing:border-box;max-width:640px;margin:0 auto;padding:64px 24px">
      <h1 style="margin:0 0 16px;font-size:28px">${title}</h1>
      <p style="margin:0 0 28px;color:#495365">${message}</p>
      ${action}
    </main>
  </body>
</html>`;
}

export function createNotificationUnsubscribeHandlers(
  dependencies: UnsubscribeDependencies,
) {
  const verifiedToken = (token: string) => {
    const result = dependencies.verifyToken(token);
    if (!result.valid) {
      const expired = result.error === "expired";
      return {
        response: NextResponse.json(
          {
            error: expired
              ? "This unsubscribe link has expired"
              : "Invalid unsubscribe link",
            code: `UNSUBSCRIBE_${result.error.toUpperCase()}`,
          },
          { status: expired ? 410 : 400 },
        ),
      };
    }
    return { data: result.data };
  };

  const GET = async (_request: Request, { params }: RouteParams) => {
    const { token } = await params;
    const result = verifiedToken(token);
    if ("response" in result) {
      return result.response;
    }
    return new NextResponse(
      page(
        "Stop these emails?",
        "This will turn off the selected Buffalo Projects notification emails.",
        `<form method="post" action="/api/notifications/unsubscribe/${encodeURIComponent(token)}"><button type="submit" style="border:1px solid #101a2b;background:#101a2b;color:#fff;padding:11px 16px;font:inherit;font-weight:600;cursor:pointer">Unsubscribe</button></form>`,
      ),
      { status: 200, headers: responseHeaders },
    );
  };

  const POST = async (_request: Request, { params }: RouteParams) => {
    const { token } = await params;
    const result = verifiedToken(token);
    if ("response" in result) {
      return result.response;
    }
    await dependencies.updatePreference(
      result.data.builderId,
      result.data.templateKey,
    );
    return new NextResponse(
      page(
        "Email preference updated",
        "The selected notification emails are now off.",
        `<a href="${dependencies.siteUrl}" style="color:#075dff">Return to Buffalo Projects</a>`,
      ),
      { status: 200, headers: responseHeaders },
    );
  };

  return { GET, POST };
}
