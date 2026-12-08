import { BodyReadError, readTextBody } from "@/lib/http/body";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import {
  OAuthError,
  oauthErrorResponse,
  oauthJson,
  oauthPreflight,
  clientRegistrationSchema,
  parseClientRegistration,
} from "@/projectRecord/oauth";
import { registerOAuthClient } from "@/projectRecord/oauthStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Registrations an address may make a minute. A client registers once per install. */
const REGISTER_BUDGET = 10;

/**
 * RFC 7591 dynamic registration: an MCP client says its name and where to
 * send people back, and gets a public client id. Registering grants nothing;
 * a person still has to sign in and say yes.
 */
export async function POST(request: Request): Promise<Response> {
  const limit = await enforceApiRateLimit(request, undefined, {
    limit: REGISTER_BUDGET,
  });
  if (!limit.allowed) {
    return oauthJson({ error: "slow_down" }, 429);
  }
  let registration: ReturnType<typeof clientRegistrationSchema.safeParse>;
  try {
    registration = clientRegistrationSchema.safeParse(
      JSON.parse(
        await readTextBody(request, {
          maxBytes: 16_000,
          requireJson: true,
          requireBody: true,
          fatalUtf8: true,
        }),
      ),
    );
  } catch (error) {
    return oauthErrorResponse(
      new OAuthError(
        "invalid_client_metadata",
        error instanceof BodyReadError
          ? error.message
          : "Send JSON client metadata.",
      ),
    );
  }
  try {
    const client = await registerOAuthClient(
      adminDb,
      parseClientRegistration(registration),
      new Date(),
    );
    return oauthJson(
      {
        client_id: client.id,
        client_id_issued_at: Math.floor(Date.parse(client.createdAt) / 1000),
        client_name: client.name,
        redirect_uris: client.redirectUris,
        grant_types: ["authorization_code"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      201,
    );
  } catch (error) {
    if (error instanceof OAuthError) {
      return oauthErrorResponse(error);
    }
    throw error;
  }
}

export function OPTIONS(): Response {
  return oauthPreflight();
}
