import { buildJson } from "./response";

/** Legacy injected ports are normalized before an adapter can continue. */
export function rateLimitResponse(verdict: {
  allowed: boolean;
  response?: Response;
}): Response | null {
  return verdict.allowed
    ? null
    : (verdict.response ?? buildJson({ error: "Rate limit exceeded" }, 429));
}
