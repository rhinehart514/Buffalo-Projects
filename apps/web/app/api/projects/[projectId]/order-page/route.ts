import {
  orderPageInputSchema,
  orderPageMoveSchema,
  recordIdSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import type { OrderPageAnswer } from "@/projectRecord/orderContract";
import { orderPagesClosed } from "@/projectRecord/orderHttp";
import {
  deleteOrderPage,
  moveOrderPage,
  readOrderPage,
  saveOrderPageDraft,
} from "@/projectRecord/orderPageStore";
import { readOrders } from "@/projectRecord/orderStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const projectOf = async (context: RouteContext) =>
  recordIdSchema.parse((await context.params).projectId);

/**
 * GET /api/projects/:id/order-page: the page, its link for an owner, and the
 * orders newest first. Who sent an order is there only for someone who can
 * add to the project.
 */
export async function GET(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(request, async (grant) => {
      const projectId = await projectOf(context);
      const [page, orders] = await Promise.all([
        readOrderPage(adminDb, grant, projectId),
        readOrders(adminDb, grant, projectId, new Date()),
      ]);
      return buildJson({ ...page, orders } satisfies OrderPageAnswer);
    })
  );
}

/**
 * PUT /api/projects/:id/order-page: an owner, or their agent, writes the
 * draft. Buyers see nothing new until an owner opens it.
 */
export async function PUT(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(request, async (grant) => {
      const projectId = await projectOf(context);
      const input = await readRecordBody(request, orderPageInputSchema);
      return buildJson(
        await saveOrderPageDraft(adminDb, grant, projectId, input, new Date()),
      );
    })
  );
}

/** POST /api/projects/:id/order-page { move }: an owner opens it, closes it or makes a new link. */
export async function POST(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(
      request,
      async (grant) => {
        const projectId = await projectOf(context);
        const move = await readRecordBody(request, orderPageMoveSchema);
        return buildJson(
          await moveOrderPage(adminDb, grant, projectId, move, new Date()),
        );
      },
      { personOnly: true },
    )
  );
}

/** DELETE /api/projects/:id/order-page: an owner deletes the page and every order sent to it. */
export async function DELETE(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(
      request,
      async (grant) => {
        await deleteOrderPage(adminDb, grant, await projectOf(context));
        return buildJson({ ok: true });
      },
      { personOnly: true },
    )
  );
}
