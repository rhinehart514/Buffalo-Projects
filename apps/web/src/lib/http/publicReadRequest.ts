import { recordIdSchema } from "@buffalo/schema";

import { enforceApiRateLimit } from "./requestRateLimit";
import { buildJson } from "./response";

/** Transport admission shared by the public owned-record lists; domain filtering stays with the caller. */
export async function publicReadRequest(
  request: Request,
  policy: {
    invalidMessage: string;
    unavailableMessage: string;
    queryMax?: number;
  },
  operation: (
    params: URLSearchParams,
    id: string | null,
    cursor: string | null,
  ) => Promise<Response>,
): Promise<Response> {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed) {
    return rate.response ?? buildJson({ error: "Rate limited" }, 429);
  }
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const cursor = params.get("cursor");
  if (
    (id && !recordIdSchema.safeParse(id).success) ||
    (cursor && !recordIdSchema.safeParse(cursor).success) ||
    (policy.queryMax !== undefined &&
      (params.get("query") ?? "").length > policy.queryMax)
  ) {
    return buildJson({ error: policy.invalidMessage }, 400);
  }
  try {
    return await operation(params, id, cursor);
  } catch (error) {
    console.error(
      "[public-read] operation failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return buildJson({ error: policy.unavailableMessage }, 503);
  }
}
