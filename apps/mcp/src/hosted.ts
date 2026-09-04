import { HostedRequestError } from "@buffalo/core/hosted";
import { z } from "zod";

import {
  authInstructions,
  resolveBaseUrl,
  resolveToken,
  tokenSource,
} from "./context.js";
import { accountCapabilityBoundary } from "./constants.js";
import { createHttpProjectReadRepository } from "./hostedRepositories.js";
import { authStatusInputSchema } from "./schemas.js";

export function hostedReadConfig() {
  const baseUrl = resolveBaseUrl();
  const token = resolveToken();

  if (!token) {
    throw new Error(
      [
        "Buffalo hosted tools need a connected builder account.",
        "Run buffalo.auth_status for setup instructions, or set BUFFALO_TOKEN=bp_... in this MCP server's environment.",
        `Create an API key from ${baseUrl.replace(/\/+$/g, "")}/app/settings.`,
        "Local read-only tools such as buffalo.find_projects and buffalo.build_resume_brief work without login.",
        accountCapabilityBoundary.currentState,
      ].join(" "),
    );
  }

  return { baseUrl, token };
}

export async function authStatus(input: z.infer<typeof authStatusInputSchema>) {
  const baseUrl = resolveBaseUrl();
  const token = resolveToken();
  const tokenSourceValue = tokenSource();
  const host = baseUrl.replace(/\/+$/g, "");
  const instructions = authInstructions(host);
  const capabilityBoundary = accountCapabilityBoundary;

  if (!token) {
    return {
      ok: false,
      authenticated: false,
      baseUrl: host,
      tokenSource: tokenSourceValue,
      localTools: "ready",
      hostedTools: "needs-token",
      verification: {
        checked: false,
        reason:
          "No configured BUFFALO_TOKEN or HTTP session token was provided.",
      },
      instructions,
      capabilityBoundary,
    };
  }

  if (input.verify === false) {
    return {
      ok: true,
      authenticated: true,
      baseUrl: host,
      tokenSource: tokenSourceValue,
      localTools: "ready",
      hostedTools: "configured",
      verification: {
        checked: false,
        reason: "Verification was skipped by request.",
      },
      instructions,
      capabilityBoundary,
    };
  }

  try {
    const projects = await createHttpProjectReadRepository({
      baseUrl: host,
      token,
    }).list();
    return {
      ok: true,
      authenticated: true,
      baseUrl: host,
      tokenSource: tokenSourceValue,
      localTools: "ready",
      hostedTools: "verified",
      verification: {
        checked: true,
        ok: true,
        visibleProjectCount: projects.length,
      },
      instructions,
      capabilityBoundary,
    };
  } catch (error) {
    const kind = error instanceof HostedRequestError ? error.kind : "unknown";
    // Map the failure to a status the co-pilot can act on, instead of the old
    // ambiguous "token-present-but-not-verified" that hid firewall blocks behind
    // what looked like an auth problem.
    const hostedTools =
      kind === "firewall"
        ? "blocked-by-firewall"
        : kind === "unauthorized"
          ? "token-invalid"
          : kind === "rate_limited"
            ? "rate-limited"
            : "token-present-but-not-verified";
    return {
      // Only an explicit 401/403 proves the token itself is bad. A firewall
      // block or transient rate-limit means the request never reached the app —
      // the token may be perfectly valid — so don't report it as an auth error.
      ok: false,
      authenticated: false,
      baseUrl: host,
      tokenSource: tokenSourceValue,
      localTools: "ready",
      hostedTools,
      verification: {
        checked: true,
        ok: false,
        kind,
        error: error instanceof Error ? error.message : "Unknown auth error.",
      },
      instructions,
      capabilityBoundary,
    };
  }
}

export function hostedProjectRepository() {
  const config = hostedReadConfig();
  return createHttpProjectReadRepository({
    ...config,
    fetchImpl: (request, init) =>
      fetch(request, { ...init, redirect: "error" }),
  });
}

const DEFAULT_HTTP_TIMEOUT_MS = 15_000;

function hostedRequestTimeoutMs(): number {
  const configured = Number.parseInt(
    process.env["BUFFALO_HTTP_TIMEOUT_MS"] ?? "",
    10,
  );
  return Number.isSafeInteger(configured) && configured > 0
    ? configured
    : DEFAULT_HTTP_TIMEOUT_MS;
}

function boundedSignal(existing: AbortSignal | null | undefined): AbortSignal {
  const deadline = AbortSignal.timeout(hostedRequestTimeoutMs());
  return existing ? AbortSignal.any([existing, deadline]) : deadline;
}

/**
 * Send one authenticated request only to the configured Buffalo origin.
 * Redirects are refused so the bearer never follows a response to another
 * destination, even if an upstream deployment is misconfigured.
 */
export async function hostedFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const { baseUrl, token } = hostedReadConfig();
  const configured = new URL(baseUrl);
  if (
    (configured.protocol !== "https:" && configured.protocol !== "http:") ||
    configured.username ||
    configured.password
  ) {
    throw new Error(
      "BUFFALO_BASE_URL must be an HTTP(S) origin without credentials.",
    );
  }
  const target = new URL(path, `${configured.origin}/`);
  if (target.origin !== configured.origin) {
    throw new Error(
      "Hosted request path escaped the configured Buffalo origin.",
    );
  }

  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token}`);
  return fetch(target, {
    ...init,
    headers,
    redirect: "error",
    signal: boundedSignal(init.signal),
  });
}

export function maybeHostedReadConfig() {
  try {
    return hostedReadConfig();
  } catch {
    return null;
  }
}
