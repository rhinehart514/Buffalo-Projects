import { createInterestMatchHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/interest/matches: new listings for what this person asked to hear about. */
export function GET(request: Request) {
  return createInterestMatchHandlers().read(request);
}
