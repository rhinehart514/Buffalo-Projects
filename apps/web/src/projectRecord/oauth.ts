import { createHash } from "node:crypto";

import { z } from "zod";

/**
 * Sign in from an agent: OAuth 2.1 for the hosted builder MCP, the shape MCP
 * clients (Claude, ChatGPT, Cursor, VS Code) discover on their own. The
 * access token is an ordinary agent key, minted when the person says yes, so
 * it is listed, labeled and revoked like any other key and every record rule
 * still applies. No refresh token: the key lasts until its owner revokes it.
 */

export const AGENT_MCP_PATH = "/api/agent/mcp";
/** The one public server: a key or a sign-in there reaches the same tools. */
export const PUBLIC_MCP_PATH = "/mcp";
/** Both addresses serve the same server and take the same tokens. */
export const MCP_PATHS = [PUBLIC_MCP_PATH, AGENT_MCP_PATH] as const;
export type McpPath = (typeof MCP_PATHS)[number];
export const AUTHORIZE_PATH = "/oauth/authorize";
export const TOKEN_PATH = "/api/oauth/token";
export const REGISTER_PATH = "/api/oauth/register";
export const PROTECTED_RESOURCE_METADATA_PATH = `/.well-known/oauth-protected-resource${AGENT_MCP_PATH}`;

/** RFC 9728 puts each resource's metadata under its own path. */
export function protectedResourceMetadataPath(
  path: McpPath = AGENT_MCP_PATH,
): string {
  return `/.well-known/oauth-protected-resource${path}`;
}

/** Which of the two addresses a request came in on; anything else is the builder one. */
export function mcpPathOf(url: string): McpPath {
  return new URL(url).pathname.replace(/\/+$/u, "") === PUBLIC_MCP_PATH
    ? PUBLIC_MCP_PATH
    : AGENT_MCP_PATH;
}

/** A code is good for five minutes and one exchange. */
export const CODE_TTL_MS = 5 * 60_000;

/** What a signed-in agent may do: the same default every new agent key gets. */
export const OAUTH_SCOPES = ["read", "record", "sources", "team"] as const;

export function resourceUrl(
  site: string,
  path: McpPath = AGENT_MCP_PATH,
): string {
  return `${site}${path}`;
}

/** RFC 9728: what protects the MCP at this address and who issues its tokens. */
export function protectedResourceMetadata(
  site: string,
  path: McpPath = AGENT_MCP_PATH,
) {
  return {
    resource: resourceUrl(site, path),
    authorization_servers: [site],
    bearer_methods_supported: ["header"],
    scopes_supported: [...OAUTH_SCOPES],
    resource_name: "Buffalo Projects",
    resource_documentation: `${site}/agents.md`,
  };
}

/** RFC 8414: where to register, sign in and trade a code for a key. */
export function authorizationServerMetadata(site: string) {
  return {
    issuer: site,
    authorization_endpoint: `${site}${AUTHORIZE_PATH}`,
    token_endpoint: `${site}${TOKEN_PATH}`,
    registration_endpoint: `${site}${REGISTER_PATH}`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...OAUTH_SCOPES],
    service_documentation: `${site}/agents.md`,
  };
}

export class OAuthError extends Error {
  constructor(
    readonly code:
      | "invalid_request"
      | "invalid_client"
      | "invalid_grant"
      | "unsupported_grant_type"
      | "invalid_redirect_uri"
      | "invalid_client_metadata"
      | "invalid_target"
      | "access_denied",
    message: string,
  ) {
    super(message);
  }
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BLOCKED_SCHEMES = new Set([
  "javascript:",
  "data:",
  "file:",
  "blob:",
  "vbscript:",
  "about:",
]);

/**
 * Where a code may be sent: https anywhere, http only back to this machine
 * (RFC 8252), or an app's own scheme (cursor://, vscode://). Never a URL
 * with a fragment, and never a scheme a browser would run.
 */
export function acceptableRedirectUri(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash || value.includes("#") || BLOCKED_SCHEMES.has(url.protocol)) {
    return false;
  }
  if (url.protocol === "https:") {
    return Boolean(url.hostname);
  }
  if (url.protocol === "http:") {
    return LOOPBACK.has(url.hostname);
  }
  // A private-use scheme names the app it opens: reverse-DNS or a plain name.
  return /^[a-z][a-z0-9+.-]*:$/u.test(url.protocol);
}

/**
 * A request's redirect must be one the client registered. On loopback the
 * port may differ (RFC 8252 §7.3): native apps pick a free port each time.
 */
export function redirectMatches(
  registered: string,
  requested: string,
): boolean {
  if (registered === requested) {
    return true;
  }
  try {
    const a = new URL(registered);
    const b = new URL(requested);
    return (
      a.protocol === "http:" &&
      b.protocol === "http:" &&
      LOOPBACK.has(a.hostname) &&
      a.hostname === b.hostname &&
      a.pathname === b.pathname &&
      a.search === b.search
    );
  } catch {
    return false;
  }
}

/** What a person reads before saying yes: the app's own name, and where it sends them back. */
export function redirectLabel(redirectUri: string): string {
  try {
    const url = new URL(redirectUri);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return LOOPBACK.has(url.hostname) ? "an app on this computer" : url.host;
    }
    return `the ${url.protocol.slice(0, -1)} app`;
  } catch {
    return "an unknown address";
  }
}

const clientNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine(
    (value) =>
      ![...value].some((c) => c.charCodeAt(0) < 32 || c === "\u007f") &&
      !/[<>]/u.test(value),
  );

/** RFC 7591, the part we keep. Unknown fields are ignored, as the RFC allows. */
export const clientRegistrationSchema = z.object({
  redirect_uris: z.array(z.string().max(2000)).min(1).max(10),
  client_name: clientNameSchema.optional(),
  client_uri: z.string().max(2000).optional(),
});

export interface RegisteredClient {
  readonly id: string;
  readonly name: string;
  readonly redirectUris: readonly string[];
  readonly createdAt: string;
}

export function parseClientRegistration(
  parsed: ReturnType<typeof clientRegistrationSchema.safeParse>,
): {
  name: string;
  redirectUris: string[];
} {
  if (!parsed.success) {
    throw new OAuthError(
      "invalid_client_metadata",
      "Send redirect_uris (1 to 10) and an optional client_name of up to 80 characters.",
    );
  }
  const redirectUris = [...new Set(parsed.data.redirect_uris)];
  if (!redirectUris.every(acceptableRedirectUri)) {
    throw new OAuthError(
      "invalid_redirect_uri",
      "Redirect URIs must be https, http to localhost, or an app's own scheme, with no fragment.",
    );
  }
  return { name: parsed.data.client_name ?? "An MCP client", redirectUris };
}

export interface AuthorizeRequest {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly state: string | null;
  readonly resource: string | null;
}

const challengeSchema = z.string().regex(/^[A-Za-z0-9_-]{43,128}$/u);

/**
 * The parts of an authorize request we can check before knowing the client.
 * Problems here are shown on our page, never sent to a redirect we can't trust.
 */
export function parseAuthorizeRequest(
  params: URLSearchParams | Record<string, string | undefined>,
  site: string,
): AuthorizeRequest {
  const get = (name: string) =>
    params instanceof URLSearchParams
      ? params.get(name)
      : (params[name] ?? null);
  const clientId = get("client_id");
  const redirectUri = get("redirect_uri");
  if (!clientId || !redirectUri) {
    throw new OAuthError(
      "invalid_request",
      "This link is missing client_id or redirect_uri.",
    );
  }
  if (get("response_type") !== "code") {
    throw new OAuthError(
      "invalid_request",
      "Only response_type=code works here.",
    );
  }
  if (get("code_challenge_method") !== "S256") {
    throw new OAuthError(
      "invalid_request",
      "Send a PKCE code_challenge with code_challenge_method=S256.",
    );
  }
  const challenge = challengeSchema.safeParse(get("code_challenge"));
  if (!challenge.success) {
    throw new OAuthError("invalid_request", "The code_challenge is malformed.");
  }
  const resource = get("resource");
  if (resource && !sameResource(resource, site)) {
    throw new OAuthError(
      "invalid_target",
      `Tokens from here only work at ${resourceUrl(site, PUBLIC_MCP_PATH)} or ${resourceUrl(site)}.`,
    );
  }
  const state = get("state");
  return {
    clientId,
    redirectUri,
    codeChallenge: challenge.data,
    state: state && state.length <= 2000 ? state : null,
    resource: resource || null,
  };
}

/** A token is good at either address; a listing's ?via= tag doesn't change which. */
export function sameResource(value: string, site: string): boolean {
  const bare = value.split(/[?#]/u)[0]?.replace(/\/+$/u, "") ?? "";
  return MCP_PATHS.some((path) => bare === resourceUrl(site, path));
}

/** RFC 7636 S256: base64url(sha256(verifier)) must equal the stored challenge. */
export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/u.test(verifier)) {
    return false;
  }
  return (
    createHash("sha256").update(verifier).digest("base64url") === challenge
  );
}

/** Where the person goes after deciding: the client's redirect with code or error, and state. */
export function redirectWith(
  redirectUri: string,
  values: Record<string, string | null>,
): string {
  const url = new URL(redirectUri);
  for (const [name, value] of Object.entries(values)) {
    if (value !== null) {
      url.searchParams.set(name, value);
    }
  }
  return url.toString();
}

/** The label the minted key carries in the person's key list. */
export function keyLabelFor(clientName: string): string {
  return `${clientName} (signed in)`.slice(0, 60);
}

export const tokenRequestSchema = z.object({
  grant_type: z.string(),
  code: z.string().min(1).max(200).optional(),
  redirect_uri: z.string().max(2000).optional(),
  client_id: z.string().min(1).max(100).optional(),
  code_verifier: z.string().max(200).optional(),
  resource: z.string().max(2000).optional(),
});

/**
 * Discovery, registration and the token trade answer any origin: browser
 * based MCP clients call them directly, and none of them reads a cookie.
 */
export const OAUTH_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
} as const;

export function oauthJson<T>(
  body: T,
  status = 200,
  cache = "no-store",
): Response {
  return Response.json(body, {
    status,
    headers: {
      ...OAUTH_CORS,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function oauthErrorResponse(error: OAuthError, status = 400): Response {
  return oauthJson(
    { error: error.code, error_description: error.message },
    status,
  );
}

export function oauthPreflight(): Response {
  return new Response(null, { status: 204, headers: OAUTH_CORS });
}
