import type { NextResponse } from "next/server";
import { z } from "zod";

import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_MS,
  signOAuthState,
} from "./oauthState";
import { jsonResponse, redirectResponse } from "./response";

/** Preserve the registered callback origin, including the existing local fallback. */
export function oauthSiteUrl(): string {
  return process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";
}

export function oauthRedirectUri(
  provider: "github" | "linear" | "linkedin",
  importCallback = false,
): string {
  const configured =
    provider === "github"
      ? process.env["GITHUB_REDIRECT_URI"]
      : provider === "linear"
        ? process.env["LINEAR_REDIRECT_URI"]
        : undefined;
  const path =
    provider === "linkedin"
      ? "/api/auth/linkedin/callback"
      : `/api/${provider}/callback`;
  return `${configured || `${oauthSiteUrl()}${path}`}${importCallback ? "/import" : ""}`;
}

export function oauthCookieOptions(maxAge = OAUTH_STATE_MAX_AGE_MS / 1000) {
  return {
    path: "/",
    maxAge,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  };
}

export function oauthConnectionResponse(
  request: Request,
  options: {
    provider: keyof typeof OAUTH_STATE_COOKIE;
    uid: string;
    returnTo?: string;
    endpoint: string;
    parameters: Record<string, string>;
    format?: "auto" | "json";
    private?: boolean;
  },
): NextResponse {
  const { state, nonce } = options.returnTo
    ? signOAuthState({ uid: options.uid, returnTo: options.returnTo })
    : signOAuthState({ uid: options.uid });
  const url = `${options.endpoint}?${new URLSearchParams({ ...options.parameters, state }).toString()}`;
  const json =
    options.format === "json" ||
    request.headers.get("Accept")?.includes("application/json") ||
    request.headers.get("Authorization");
  const response = json ? jsonResponse({ url }) : redirectResponse(url);
  response.cookies.set(
    OAUTH_STATE_COOKIE[options.provider],
    nonce,
    oauthCookieOptions(),
  );
  if (options.private) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

const githubTokenSchema = z.object({
  access_token: z.string().min(1),
  scope: z.string().optional(),
});

/** Provider exchanges share a deadline while callbacks keep their existing status/landing policy. */
export function oauthRequest(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const deadline = AbortSignal.timeout(10_000);
  return fetch(url, {
    ...init,
    signal: init.signal ? AbortSignal.any([init.signal, deadline]) : deadline,
  });
}

export async function exchangeGitHubCode(
  code: string,
  clientId: string,
  clientSecret: string,
): Promise<z.infer<typeof githubTokenSchema> | null> {
  const response = await oauthRequest(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    },
  );
  const parsed = githubTokenSchema.safeParse(await response.json());
  return response.ok && parsed.success ? parsed.data : null;
}
