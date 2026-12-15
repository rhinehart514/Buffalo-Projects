import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import {
  cardInputSchema,
  projectCardsOpen,
  readOwnCard,
  removeCard,
  saveCard,
} from "@/projectRecord/cards";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** Every card route answers 404 until PROJECT_CARDS_OPEN=1. */
function closed(): Response | null {
  return projectCardsOpen() ? null : buildJson({ error: "Not found" }, 404);
}

/** GET /api/projects/:id/card: the project's card, or null. */
export async function GET(request: Request, context: RouteContext) {
  return (
    closed() ??
    recordRoute(request, async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      return buildJson({
        card: await readOwnCard(adminDb, grant, projectId),
      });
    })
  );
}

/** PUT /api/projects/:id/card { line, charts }: an owner makes or changes it. */
export async function PUT(request: Request, context: RouteContext) {
  return (
    closed() ??
    recordRoute(
      request,
      async (grant) => {
        const projectId = recordIdSchema.parse(
          (await context.params).projectId,
        );
        const input = await readRecordBody(request, cardInputSchema);
        return buildJson({
          card: await saveCard(adminDb, grant, projectId, input, new Date()),
        });
      },
      { personOnly: true },
    )
  );
}

/** DELETE /api/projects/:id/card: an owner takes it down. */
export async function DELETE(request: Request, context: RouteContext) {
  return (
    closed() ??
    recordRoute(
      request,
      async (grant) => {
        const projectId = recordIdSchema.parse(
          (await context.params).projectId,
        );
        await removeCard(adminDb, grant, projectId);
        return buildJson({ ok: true });
      },
      { personOnly: true },
    )
  );
}
