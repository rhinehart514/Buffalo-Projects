import { createHash, randomBytes } from "crypto";

import { FieldValue, type DocumentReference } from "firebase-admin/firestore";
import type { NextResponse } from "next/server";
import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  isCliAuthorizationCode,
  isCliCodeChallenge,
  isCliLoginState,
  safeCliCallbackUrl,
} from "@/lib/cliLogin";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { API_KEY_LIFETIME_MS } from "@/services/http/apiKeyAuth";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

const CliExchangeRequest = z
  .object({
    code: z.string().refine(isCliAuthorizationCode),
    codeVerifier: z.string().refine(isCliCodeChallenge),
    redirectUri: z
      .string()
      .refine((value) => safeCliCallbackUrl(value) !== null),
    state: z.string().refine(isCliLoginState),
  })
  .strict();

type CliExchangeResponse =
  | { error: string }
  | { apiKey: string; expiresAt: string };

class InvalidCliAuthorizationError extends Error {
  constructor() {
    super("Invalid or expired CLI authorization.");
    this.name = "InvalidCliAuthorizationError";
  }
}

function privateJson(
  body: CliExchangeResponse,
  status = 200,
): NextResponse<CliExchangeResponse> {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isUnexpired(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) > Date.now()
  );
}

/**
 * Exchange a one-time, PKCE-bound browser authorization code for the API key.
 * The bearer is generated only after the CLI proves possession of its local
 * verifier, and the authorization fields are consumed in the same transaction.
 */
export async function POST(request: Request) {
  const parsed = CliExchangeRequest.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return privateJson({ error: "Invalid CLI exchange request" }, 400);
  }

  const { code, codeVerifier, redirectUri, state } = parsed.data;
  const redirectUrl = safeCliCallbackUrl(redirectUri);
  if (!redirectUrl) {
    return privateJson({ error: "Invalid CLI exchange request" }, 400);
  }

  // This endpoint is intentionally unauthenticated: the short-lived code is
  // the credential. Bound valid-shaped guesses before the Firestore lookup so
  // invalid codes cannot amplify database reads.
  const rateLimitResponse = await enforce(
    "api.cli-exchange",
    ipIdentifier(request),
  );
  if (rateLimitResponse) {
    return rateLimitResponse;
  }

  let candidate:
    | {
        ref: DocumentReference;
      }
    | undefined;

  try {
    const snapshot = await adminDb
      .collection("builders")
      .where("cliAuthorizationCodeHash", "==", hash(code))
      .limit(2)
      .get();
    if (snapshot.docs.length !== 1) {
      return privateJson(
        { error: "Invalid or expired CLI authorization" },
        400,
      );
    }
    const doc = snapshot.docs[0]!;
    candidate = { ref: doc.ref };
  } catch (error) {
    logger.error("Error finding CLI authorization:", error);
    return privateJson({ error: "Failed to exchange CLI authorization" }, 500);
  }

  const candidateRef = candidate?.ref;
  if (!candidateRef) {
    return privateJson({ error: "Invalid or expired CLI authorization" }, 400);
  }

  let apiKey = "";
  let expiresAt = "";

  try {
    await adminDb.runTransaction(async (transaction) => {
      const builderSnapshot = await transaction.get(candidateRef);
      if (!builderSnapshot.exists) {
        throw new InvalidCliAuthorizationError();
      }

      const rawData: unknown = builderSnapshot.data();
      const data = isRecord(rawData) ? rawData : {};
      const storedRedirectUri = data["cliAuthorizationRedirectUri"];
      const storedState = data["cliAuthorizationState"];
      const storedChallenge = data["cliAuthorizationCodeChallenge"];
      const storedCodeHash = data["cliAuthorizationCodeHash"];
      const storedExpiresAt = data["cliAuthorizationExpiresAt"];

      if (
        isBuilderAccountDisabled(data) ||
        storedCodeHash !== hash(code) ||
        storedChallenge !== pkceChallenge(codeVerifier) ||
        storedRedirectUri !== redirectUrl.toString() ||
        storedState !== state ||
        !isUnexpired(storedExpiresAt)
      ) {
        throw new InvalidCliAuthorizationError();
      }

      apiKey = `bp_${randomBytes(16).toString("hex")}`;
      expiresAt = new Date(Date.now() + API_KEY_LIFETIME_MS).toISOString();
      transaction.update(candidateRef, {
        apiKeyHash: hash(apiKey),
        apiKeyExpiresAt: expiresAt,
        cliAuthorizationCodeHash: FieldValue.delete(),
        cliAuthorizationCodeChallenge: FieldValue.delete(),
        cliAuthorizationRedirectUri: FieldValue.delete(),
        cliAuthorizationState: FieldValue.delete(),
        cliAuthorizationExpiresAt: FieldValue.delete(),
      });
    });
  } catch (error) {
    if (error instanceof InvalidCliAuthorizationError) {
      return privateJson({ error: error.message }, 400);
    }
    logger.error("Error exchanging CLI authorization:", error);
    return privateJson({ error: "Failed to exchange CLI authorization" }, 500);
  }

  return privateJson({ apiKey, expiresAt });
}
