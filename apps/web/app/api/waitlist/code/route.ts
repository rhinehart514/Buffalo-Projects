import { createWaitlistHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// Signed-in, with a verified email. Ten tries an hour per account.

const handlers = createWaitlistHandlers();

/** POST /api/waitlist/code: get in now with a room code. */
export function POST(request: Request) {
  return handlers.redeem(request);
}
