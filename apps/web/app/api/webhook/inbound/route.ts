import { POST as postWithPathToken } from "./[token]/route";

import { noStoreJson } from "@/lib/noStoreJson";

/**
 * POST /api/webhook/inbound
 * The same inbound aggregator as /api/webhook/inbound/[token], authenticated
 * by `Authorization: Bearer <token>` so the credential stays out of URLs,
 * proxy logs, and browser history. The path form keeps working.
 */
export async function POST(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  if (!token) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }
  return postWithPathToken(request, { params: Promise.resolve({ token }) });
}
