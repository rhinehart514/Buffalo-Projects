import { HostedRequestError } from "@buffalo/core";
import { z } from "zod";

import {
  authInstructions,
  resolveBaseUrl,
  resolveToken,
  tokenSource,
} from "./context.js";
import { opportunityBoundary } from "./constants.js";
import { createHttpProjectReadRepository } from "./hostedRepositories.js";
import { authStatusInputSchema, hostedReadInputSchema } from "./schemas.js";

export function hostedReadConfig(input: z.infer<typeof hostedReadInputSchema>) {
  const baseUrl = resolveBaseUrl(input.baseUrl);
  const token = resolveToken(input.token);

  if (!token) {
    throw new Error(
      [
        "Buffalo hosted tools need a connected builder account.",
        "Run buffalo.auth_status for setup instructions, or set BUFFALO_TOKEN=bp_... in this MCP server's environment.",
        `Create an API key from ${baseUrl.replace(/\/+$/g, "")}/app/settings.`,
        "Local read-only tools such as buffalo.find_projects and buffalo.build_resume_brief work without login.",
        opportunityBoundary.currentState,
      ].join(" "),
    );
  }

  return { baseUrl, token };
}

export async function authStatus(input: z.infer<typeof authStatusInputSchema>) {
  const baseUrl = resolveBaseUrl(input.baseUrl);
  const token = resolveToken(input.token);
  const tokenSourceValue = tokenSource(input.token);
  const host = baseUrl.replace(/\/+$/g, "");
  const instructions = authInstructions(host);
  const capabilityBoundary = opportunityBoundary;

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
        reason: "No BUFFALO_TOKEN or input token was provided.",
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

export function hostedProjectRepository(
  input: z.infer<typeof hostedReadInputSchema>,
) {
  return createHttpProjectReadRepository(hostedReadConfig(input));
}

export function maybeHostedReadConfig(
  input: z.infer<typeof hostedReadInputSchema>,
) {
  try {
    return hostedReadConfig(input);
  } catch {
    return null;
  }
}
