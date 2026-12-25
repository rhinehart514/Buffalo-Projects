import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { buyerRoute, readBuyerBody } from "@/projectRecord/orderHttp";
import {
  cancelYourOrder,
  deleteYourOrder,
  readYourOrder,
} from "@/projectRecord/orderStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ token: string }>;
}

const cancelSchema = z.object({ state: z.literal("cancelled") }).strict();

async function answer(context: RouteContext) {
  const { token } = await context.params;
  const order = await readYourOrder(adminDb, token, new Date());
  return order
    ? buildJson({ order })
    : buildJson({ error: "This link isn’t open" }, 404);
}

/** GET /api/order/yours/:token: one buyer's order, by the private link only they have. */
export function GET(request: Request, context: RouteContext) {
  return buyerRoute(request, () => answer(context));
}

/** POST /api/order/yours/:token { state: "cancelled" }: the buyer cancels it. */
export function POST(request: Request, context: RouteContext) {
  return buyerRoute(request, async () => {
    await readBuyerBody(request, cancelSchema);
    await cancelYourOrder(adminDb, (await context.params).token, new Date());
    return answer(context);
  });
}

/** DELETE /api/order/yours/:token: the buyer deletes it, with their name and contact. */
export function DELETE(request: Request, context: RouteContext) {
  return buyerRoute(request, async () => {
    await deleteYourOrder(adminDb, (await context.params).token);
    return buildJson({ ok: true });
  });
}
