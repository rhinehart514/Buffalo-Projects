import { createHash, randomBytes } from "crypto";

import type { NextResponse } from "next/server";
import { z } from "zod";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import {
  CLI_AUTHORIZATION_CODE_LIFETIME_MS,
  isCliCodeChallenge,
  isCliLoginState,
  safeCliCallbackUrl,
} from "@/lib/cliLogin";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const CliAuthorizationRequest = z
  .object({
    codeChallenge: z.string().refine(isCliCodeChallenge),
    redirectUri: z
      .string()
      .refine((value) => safeCliCallbackUrl(value) !== null),
    state: z.string().refine(isCliLoginState),
  })
  .strict();

type CliAuthorizationResponse =
  | { error: string }
  | { authorizationCode: string; expiresAt: string };

function privateJson(
  body: CliAuthorizationResponse,
  status = 200,
): NextResponse<CliAuthorizationResponse> {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

/**
 * Start the browser half of the CLI login exchange. The browser receives only
 * a short-lived authorization code; the API key is generated after the CLI
 * proves possession of the matching PKCE verifier.
 */
export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const parsed = CliAuthorizationRequest.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return privateJson({ error: "Invalid CLI authorization request" }, 400);
  }

  const redirectUrl = safeCliCallbackUrl(parsed.data.redirectUri);
  if (!redirectUrl) {
    return privateJson({ error: "Invalid CLI authorization request" }, 400);
  }

  const authorizationCode = `bpc_${randomBytes(32).toString("base64url")}`;
  const authorizationCodeHash = createHash("sha256")
    .update(authorizationCode)
    .digest("hex");
  const expiresAt = new Date(
    Date.now() + CLI_AUTHORIZATION_CODE_LIFETIME_MS,
  ).toISOString();

  try {
    await adminDb.collection("builders").doc(decoded.uid).update({
      cliAuthorizationCodeHash: authorizationCodeHash,
      cliAuthorizationCodeChallenge: parsed.data.codeChallenge,
      cliAuthorizationRedirectUri: redirectUrl.toString(),
      cliAuthorizationState: parsed.data.state,
      cliAuthorizationExpiresAt: expiresAt,
    });
  } catch (error) {
    logger.error("Error starting CLI authorization:", error);
    return privateJson({ error: "Failed to start CLI authorization" }, 500);
  }

  return privateJson({ authorizationCode, expiresAt });
}
