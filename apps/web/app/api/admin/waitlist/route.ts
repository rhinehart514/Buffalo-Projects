import { createAdminWaitlistHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const handlers = createAdminWaitlistHandlers();

/** GET /api/admin/waitlist: the line in order, with everything the owner decides on. */
export function GET(request: Request) {
  return handlers.list(request);
}

/** POST /api/admin/waitlist: let one or several people in, or undo it. */
export function POST(request: Request) {
  return handlers.act(request);
}
