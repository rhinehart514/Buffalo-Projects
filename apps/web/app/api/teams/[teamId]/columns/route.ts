import { recordIdSchema, teamColumnInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { defineColumn, removeColumn } from "@/teams/tableStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

/**
 * POST /api/teams/:id/columns { name, kind: "value", valueType } or
 * { name, kind: "formula", formula }: an owner adds a column. A formula is
 * checked when it is saved, and the error says what to fix.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const input = await readRecordBody(request, teamColumnInputSchema);
      return buildJson(
        { column: await defineColumn(adminDb, grant, teamId, input) },
        201,
      );
    },
    { personOnly: true },
  );
}

/** DELETE /api/teams/:id/columns?id=: an owner removes a column and what was written in it. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      const columnId = recordIdSchema.parse(
        new URL(request.url).searchParams.get("id"),
      );
      await removeColumn(adminDb, grant, teamId, columnId);
      return buildJson({ removed: true });
    },
    { personOnly: true },
  );
}
