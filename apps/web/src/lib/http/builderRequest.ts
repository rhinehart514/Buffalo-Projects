import { z } from "zod";

import { BodyReadError } from "./body";
import {
  selectBuilderIdentity,
  type BuilderCredentialMode,
  type BuilderIdentityPorts,
} from "./identity";
import { enforceApiRateLimit } from "./requestRateLimit";
import { buildJson } from "./response";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";

export interface OperationErrorPolicy {
  readonly discloseForbidden?: boolean;
  readonly invalidMessage: string;
  readonly unavailableMessage: string;
  readonly logPrefix: string;
}

export function operationErrorResponse(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This HTTP failure boundary classifies caught exceptions and conceals unexpected details.
  error: unknown,
  policy: OperationErrorPolicy,
): Response {
  if (error instanceof BuildConflict) {
    return buildJson({ error: error.message }, 409);
  }
  if (error instanceof BuildForbidden) {
    return buildJson(
      {
        error: policy.discloseForbidden
          ? error.message || "This record is unavailable"
          : "This record is unavailable",
      },
      403,
    );
  }
  if (
    error instanceof BuildInvalid ||
    error instanceof BodyReadError ||
    error instanceof z.ZodError
  ) {
    return buildJson(
      {
        error:
          error instanceof z.ZodError ? policy.invalidMessage : error.message,
      },
      400,
    );
  }
  console.error(
    policy.logPrefix,
    error instanceof Error ? error.name : "UnknownError",
  );
  return buildJson({ error: policy.unavailableMessage }, 503);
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
  } = {},
): Promise<Response> {
  const limit = await (ports.limit ?? enforceApiRateLimit)(request);
  if (!limit.allowed) {
    return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);
  }
  const identity = await selectBuilderIdentity(
    request,
    policy.credentials,
    { requireBuilder: true },
    ports,
  );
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
