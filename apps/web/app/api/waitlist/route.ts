import { createWaitlistHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// Signed-in, with a verified email. Reads ride the read budget; POST, PATCH
// and DELETE ride the write budget (30 a minute).

const handlers = createWaitlistHandlers();

/** GET /api/waitlist: my entry and my place in line. */
export function GET(request: Request) {
  return handlers.read(request);
}

/** POST /api/waitlist: join the line. Joining again changes nothing. */
export function POST(request: Request) {
  return handlers.join(request);
}

/** PATCH /api/waitlist: what I'm making, or that I haven't started, and my organization. */
export function PATCH(request: Request) {
  return handlers.update(request);
}

/** DELETE /api/waitlist: take myself out of the line. */
export function DELETE(request: Request) {
  return handlers.remove(request);
}
