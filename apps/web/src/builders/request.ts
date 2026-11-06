import {
  selectBuilderIdentity,
  type BuilderCredentialMode,
  type BuilderIdentityPorts,
} from "./requestIdentity";

import {
  operationErrorResponse,
  type OperationErrorPolicy,
} from "@/lib/http/operationError";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson } from "@/lib/http/response";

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
