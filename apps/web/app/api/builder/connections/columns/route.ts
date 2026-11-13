import { columnSharingSchema, CONNECTION_COLUMNS } from "@buffalo/schema";
import { z } from "zod";

import { connectionsRequest } from "@/connections/http";
import { readSharedColumns, setColumnSharing } from "@/connections/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  key: z.string().trim().min(1).max(40),
  sharing: columnSharingSchema,
});

/** GET /api/builder/connections/columns: the columns the owner has shared. */
export function GET(request: Request) {
  return connectionsRequest(request, async (uid) =>
    buildJson({ shared: await readSharedColumns(uid) }),
  );
}

/** PUT /api/builder/connections/columns: who may see one connection column. */
export function PUT(request: Request) {
  return connectionsRequest(request, async (uid) => {
    const body = await readBuildBody(request, bodySchema);
    if (!CONNECTION_COLUMNS.some((column) => column.key === body.key)) {
      throw new BuildInvalid("Only a connection's column has this setting");
    }
    await setColumnSharing(uid, body.key, body.sharing);
    return buildJson({ key: body.key, sharing: body.sharing });
  });
}
