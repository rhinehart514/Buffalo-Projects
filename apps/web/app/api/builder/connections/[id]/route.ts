import { connectionMappingSchema } from "@buffalo/schema";
import { z } from "zod";

import { connectionsRequest } from "@/connections/http";
import {
  readConnection,
  removeConnection,
  updateConnection,
} from "@/connections/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";
import { findProject } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const patchSchema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  mappings: z.array(connectionMappingSchema).max(40).optional(),
});

type Context = { params: Promise<{ id: string }> };

/** PATCH /api/builder/connections/[id]: rename it, or choose where it posts. */
export function PATCH(request: Request, context: Context) {
  return connectionsRequest(request, async (uid) => {
    const { id } = await context.params;
    const body = await readBuildBody(request, patchSchema);
    const current = await readConnection(uid, id);
    if (!current) {
      return buildJson({ error: "That connection isn't there" }, 404);
    }
    if (body.mappings) {
      // Results post only into the person's own projects.
      const state = await readImportState(uid);
      for (const mapping of body.mappings) {
        if (!state || !findProject(state, mapping.repo)) {
          throw new BuildInvalid("Choose one of your own projects");
        }
      }
      if (current.provider === "stripe" && body.mappings.length > 1) {
        throw new BuildInvalid("A Stripe account posts into one project");
      }
    }
    const connection = await updateConnection(uid, id, body);
    return buildJson({ connection });
  });
}

/** DELETE /api/builder/connections/[id]: forget the credential and what it posted. */
export function DELETE(request: Request, context: Context) {
  return connectionsRequest(request, async (uid) => {
    const { id } = await context.params;
    await removeConnection(uid, id);
    return buildJson({ ok: true });
  });
}
