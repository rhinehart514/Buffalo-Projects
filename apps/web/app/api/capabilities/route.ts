import { openKernel } from "@/capabilities/all";
import { cardOf } from "@/capabilities/finding";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";

/** GET /api/capabilities: everything Buffalo Projects can do, in full. */
export function GET(): Response {
  const open = openKernel().list();
  return jsonResponse({
    capabilities: open.map((each) => cardOf(each, open, true)),
  });
}
