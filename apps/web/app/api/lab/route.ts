import { openKernel } from "@/capabilities/all";
import { cardOf } from "@/capabilities/finding";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";

/** GET /api/lab: every open capability, with its full input and output. */
export function GET(): Response {
  const open = openKernel().list();
  return open.length === 0
    ? jsonResponse({ error: "Not found" }, { status: 404 })
    : jsonResponse({
        capabilities: open.map((each) => cardOf(each, open, true)),
      });
}
