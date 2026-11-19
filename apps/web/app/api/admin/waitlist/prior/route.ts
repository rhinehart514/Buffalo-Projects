import { createAdminPriorHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const handlers = createAdminPriorHandlers();

/**
 * POST /api/admin/waitlist/prior: count the people who were here before the
 * waitlist opened, or with `{ confirm: true }` put them at the front of the line.
 */
export function POST(request: Request) {
  return handlers.seed(request);
}
