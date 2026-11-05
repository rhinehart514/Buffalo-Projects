/**
 * Google Indexing API client: a service-account JWT signed with node:crypto,
 * exchanged for an access token, then one publish call per URL. No Google SDK.
 */
import { createSign } from "node:crypto";

import { z } from "zod";

import { type GoogleNotification } from "./notificationContract";

export const INDEXING_SCOPE = "https://www.googleapis.com/auth/indexing";
export const INDEXING_PUBLISH_URL =
  "https://indexing.googleapis.com/v3/urlNotifications:publish";
const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";

export const GOOGLE_INDEXING_ENV = "GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64";

const ServiceAccountSchema = z.object({
  client_email: z.email(),
  private_key: z.string().includes("PRIVATE KEY"),
  token_uri: z.url().optional(),
});
export type ServiceAccount = z.infer<typeof ServiceAccountSchema>;

const TokenResponseSchema = z.object({ access_token: z.string().min(1) });

export type Fetch = (
  input: string,
  init: { method: "POST"; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export type ServiceAccountRead =
  | { status: "missing" }
  | { status: "invalid"; message: string }
  | { status: "ok"; account: ServiceAccount };

const ServiceAccountJsonSchema = z
  .string()
  .transform((text, context) => {
    try {
      return z.json().parse(JSON.parse(text));
    } catch {
      context.addIssue({ code: "custom", message: "not JSON" });
      return z.NEVER;
    }
  })
  .pipe(ServiceAccountSchema);

/** The service account from base64 JSON, if the variable is set and valid. */
export function readServiceAccount(
  encoded: string | undefined,
): ServiceAccountRead {
  if (!encoded?.trim()) {
    return { status: "missing" };
  }
  const parsed = ServiceAccountJsonSchema.safeParse(
    Buffer.from(encoded, "base64").toString("utf8"),
  );
  return parsed.success
    ? { status: "ok", account: parsed.data }
    : { status: "invalid", message: z.prettifyError(parsed.error) };
}

function base64Url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

/** An RS256 JWT bearer assertion for the indexing scope, valid one hour. */
export function signAssertion(
  account: ServiceAccount,
  now: Date = new Date(),
): string {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: account.client_email,
      scope: INDEXING_SCOPE,
      aud: account.token_uri ?? DEFAULT_TOKEN_URI,
      iat: issuedAt,
      exp: issuedAt + 3600,
    }),
  );
  const signature = createSign("RSA-SHA256")
    .update(`${header}.${claims}`)
    .sign(account.private_key);
  return `${header}.${claims}.${base64Url(signature)}`;
}

export async function fetchAccessToken(
  account: ServiceAccount,
  fetchImpl: Fetch,
  now: Date = new Date(),
): Promise<string> {
  const response = await fetchImpl(account.token_uri ?? DEFAULT_TOKEN_URI, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: signAssertion(account, now),
    }).toString(),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(
      `Google token request failed (${response.status}): ${body.slice(0, 300)}`,
    );
  }
  return TokenResponseSchema.parse(JSON.parse(body)).access_token;
}

export interface GooglePublishResult {
  sent: number;
  /** The notifications Google accepted, in order. */
  accepted: GoogleNotification[];
  failed: Array<{ url: string; status: number; message: string }>;
  /** Set when a quota or permission error stopped the run early. */
  stoppedBy: string | null;
}

/**
 * Publishes each notification in order. A 429 (quota) or 403 (the account is
 * not a Search Console owner, or the API is disabled) stops the run, since
 * every later request would fail the same way; so does a network error.
 * `onAccepted` runs as each one is accepted, so progress survives a stop.
 */
export async function publishGoogleNotifications(
  notifications: readonly GoogleNotification[],
  accessToken: string,
  fetchImpl: Fetch,
  onAccepted?: (notification: GoogleNotification) => void,
): Promise<GooglePublishResult> {
  const result: GooglePublishResult = {
    sent: 0,
    accepted: [],
    failed: [],
    stoppedBy: null,
  };
  for (const notification of notifications) {
    let response: Awaited<ReturnType<Fetch>>;
    try {
      response = await fetchImpl(INDEXING_PUBLISH_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: notification.url,
          type: notification.type,
        }),
      });
    } catch (error) {
      result.failed.push({
        url: notification.url,
        status: 0,
        message: String(error),
      });
      result.stoppedBy = `network error: ${String(error)}`;
      break;
    }
    if (response.ok) {
      result.sent += 1;
      result.accepted.push(notification);
      onAccepted?.(notification);
      continue;
    }
    const message = (await response.text()).slice(0, 300);
    result.failed.push({
      url: notification.url,
      status: response.status,
      message,
    });
    if (response.status === 429 || response.status === 403) {
      result.stoppedBy = `HTTP ${response.status}: ${message}`;
      break;
    }
  }
  return result;
}
