import { verifyBuilderSubject } from "./requestAuth";
import {
  selectBuilderIdentity,
  type BuilderCredentialMode,
  type BuilderIdentityPorts,
} from "./requestIdentity";

import {
  operationErrorResponse,
  type OperationErrorPolicy,
} from "@/lib/http/operationError";
import { buildJson } from "@/lib/http/response";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

/**
 * The signed-in app reads its shell (you, your teams, your access) on every
 * page; the site-wide ten a minute per address throttled someone moving
 * quickly, and founders sharing an office throttled each other. Reads get a
 * screen's budget; writes keep the site-wide one.
 */
const SIGNED_IN_READ_BUDGET = 120;

function screenLimit(request: Request) {
  return enforceApiRateLimit(
    request,
    undefined,
    request.method === "GET" ? { limit: SIGNED_IN_READ_BUDGET } : {},
  );
}

export async function builderRequest(
  request: Request,
  operation: (uid: string, actor: "owner" | "agent") => Promise<Response>,
  policy: OperationErrorPolicy & {
    readonly credentials: BuilderCredentialMode;
    readonly unauthorizedMessage?: string;
  },
  ports: Partial<BuilderIdentityPorts> & {
    readonly limit?: (
      request: Request,
    ) => Promise<{ allowed: boolean; response?: Response }>;
    /** Makes the minimal Builder for a signed-in account that has none. */
    readonly ensureBuilder?: (subject: {
      uid: string;
      email?: string | null;
      emailVerified?: boolean;
    }) => Promise<boolean>;
    readonly subject?: typeof verifyBuilderSubject;
  } = {},
): Promise<Response> {
  const limit = await (ports.limit ?? screenLimit)(request);
  if (!limit.allowed) {
    return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);
  }
  const identity =
    (await selectBuilderIdentity(
      request,
      policy.credentials,
      { requireBuilder: true },
      ports,
    )) ?? (await firstBuilderFromSession(request, ports));
  if (!identity) {
    return buildJson(
      { error: policy.unauthorizedMessage ?? "Sign in to continue" },
      401,
    );
  }
  try {
    return await operation(identity.uid, identity.actor);
  } catch (error) {
    return operationErrorResponse(error, policy);
  }
}

/**
 * A signed-in person with no Builder yet (an account made outside /beta) becomes
 * one on their first Builder action, instead of being told to sign in while
 * signed in. Agent keys always belong to an existing Builder, so only a
 * browser session takes this path; a disabled or deleting account stays out
 * because its Builder record exists.
 */
async function firstBuilderFromSession(
  request: Request,
  ports: {
    readonly ensureBuilder?: (subject: {
      uid: string;
      email?: string | null;
      emailVerified?: boolean;
    }) => Promise<boolean>;
    readonly subject?: typeof verifyBuilderSubject;
  },
): Promise<{ uid: string; actor: "owner" } | null> {
  if (request.headers.get("Authorization")?.startsWith("Bearer bp_")) {
    return null;
  }
  const subject = await (ports.subject ?? verifyBuilderSubject)(request);
  if (!subject) {
    return null;
  }
  const ensure =
    ports.ensureBuilder ??
    (async (who) => (await import("./workflow")).ensureMinimalBuilder(who));
  const made = await ensure(subject).catch(() => false);
  return made ? { uid: subject.uid, actor: "owner" } : null;
}
