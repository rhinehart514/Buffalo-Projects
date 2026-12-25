import { orderMarkSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { orderPagesClosed } from "@/projectRecord/orderHttp";
import { deleteOrder, markOrder } from "@/projectRecord/orderStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string; orderId: string }>;
}

/** PATCH /api/projects/:id/orders/:orderId { state }: someone who can add to the project marks it. */
export async function PATCH(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(
      request,
      async (grant) => {
        const { projectId, orderId } = await context.params;
        const { state } = await readRecordBody(request, orderMarkSchema);
        return buildJson({
          order: await markOrder(
            adminDb,
            grant,
            recordIdSchema.parse(projectId),
            orderId,
            state,
            new Date(),
          ),
        });
      },
      { personOnly: true },
    )
  );
}

/** DELETE /api/projects/:id/orders/:orderId: an owner deletes it, with who sent it. */
export async function DELETE(request: Request, context: RouteContext) {
  return (
    orderPagesClosed() ??
    recordRoute(
      request,
      async (grant) => {
        const { projectId, orderId } = await context.params;
        await deleteOrder(
          adminDb,
          grant,
          recordIdSchema.parse(projectId),
          orderId,
        );
        return buildJson({ ok: true });
      },
      { personOnly: true },
    )
  );
}
