import { z } from "zod";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { SpaceUseRequestV1 } from "@/spaces/contracts";

export const SPACE_CACHE_CONTROL = CACHE_CONTROL.privateNoStore;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Response serialization is the final JSON boundary for validated route data.
export function privateJson(body: unknown, status = 200): Response {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": SPACE_CACHE_CONTROL },
  });
}

/**
 * The Firebase subject is an internal authorization binding, not operator or
 * requester-facing identity. The supplied contact is the deliberate handoff.
 */
export function spaceRequestResponse(request: SpaceUseRequestV1) {
  const { requesterId: _requesterId, ...response } = request;
  return response;
}

/** Revalidation is best-effort outside a Next request cache context (e.g. unit tests). */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Route failures are normalized into a safe response at this boundary.
export function errorBody(error: unknown): {
  status: number;
  body: { error: string };
} {
  if (error instanceof z.ZodError) {
    return { status: 400, body: { error: "Invalid Space command" } };
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  if (code === "not-found" || code === "not_found") {
    return { status: 404, body: { error: "Space not found" } };
  }
  if (code === "conflict" || code === "revision_conflict") {
    return {
      status: 409,
      body: { error: "Space changed; reload before retrying" },
    };
  }
  if (code === "unauthorized") {
    return { status: 404, body: { error: "Space not found" } };
  }
  if (
    code === "policy" ||
    code === "not-ready" ||
    code === "invalid-transition"
  ) {
    return { status: 422, body: { error: "Space operation is not allowed" } };
  }
  return { status: 500, body: { error: "Space operation failed" } };
}
