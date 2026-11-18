import { createClaimOutcomesHandler } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/organizations/claims: the signed-in person's requests to keep a page. */
export async function GET(request: Request) {
  return createClaimOutcomesHandler()(request);
}
