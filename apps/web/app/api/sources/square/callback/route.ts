import type { NextRequest } from "next/server";

import { oauthCookieOptions } from "@/lib/http/oauthConnection";
import { redirectResponse } from "@/lib/http/response";
import { oauthSiteUrl } from "@/lib/siteOrigin";
import { connectLink } from "@/projectRecord/connectors/connect";
import {
  finishSquare,
  SQUARE_COOKIE,
} from "@/projectRecord/connectors/squareSignIn";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/sources/square/callback: Square's return, after the person said
 * yes or no there. Lands them on Sources with how it went; what Square's
 * address carried goes no further.
 */
export async function GET(request: NextRequest) {
  const { outcome, projectId } = await finishSquare(
    adminDb,
    request.cookies.get(SQUARE_COOKIE)?.value,
    request.nextUrl.searchParams,
    new Date(),
  );
  const back = new URL(connectLink(oauthSiteUrl(), projectId ?? "", "square"));
  back.searchParams.set("done", outcome);
  const response = redirectResponse(back);
  response.cookies.set(SQUARE_COOKIE, "", oauthCookieOptions(0));
  return response;
}
