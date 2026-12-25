import { orderInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import type { OpenPageAnswer } from "@/projectRecord/orderContract";
import { buyerRoute, readBuyerBody } from "@/projectRecord/orderHttp";
import { pageByToken } from "@/projectRecord/orderPageStore";
import { placeOrder } from "@/projectRecord/orderStore";
import { adminDb } from "@/services/firebaseAdmin";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ token: string }>;
}

/** GET /api/order/:token: an order page by the link its maker sent. No sign-in. */
export function GET(request: Request, context: RouteContext) {
  return buyerRoute(request, async () => {
    const found = await pageByToken(adminDb, (await context.params).token);
    if (!found) {
      return buildJson({ error: "This link isn’t open" }, 404);
    }
    const open =
      found === "closed"
        ? null
        : { projectName: found.projectName, page: found.page };
    return buildJson({ open } satisfies OpenPageAnswer);
  });
}

/** POST /api/order/:token: a buyer sends an order. Their own link is the key they made. */
export function POST(request: Request, context: RouteContext) {
  return buyerRoute(request, async () => {
    const limited = await enforce("api.order-public", ipIdentifier(request));
    if (limited) {
      return limited;
    }
    const input = await readBuyerBody(request, orderInputSchema);
    // A box people never see was filled in: answer as if it was sent, keep nothing.
    if (!input.website) {
      await placeOrder(
        adminDb,
        (await context.params).token,
        input,
        new Date(),
      );
    }
    return buildJson({ ok: true });
  });
}
