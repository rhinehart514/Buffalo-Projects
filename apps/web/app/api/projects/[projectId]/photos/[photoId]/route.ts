import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { PHOTO_TYPE } from "@/projectRecord/photoImage";
import { deletePhoto, readPhotoFile } from "@/projectRecord/photoStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string; photoId: string }>;
}

const paramsSchema = z.object({
  projectId: recordIdSchema,
  photoId: z.uuid(),
});

/** GET /api/projects/:id/photos/:photoId: the picture, for its people only. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const { projectId, photoId } = paramsSchema.parse(await context.params);
    const picture = await readPhotoFile(adminDb, grant, projectId, photoId);
    return new Response(new Uint8Array(picture), {
      headers: {
        "Content-Type": PHOTO_TYPE,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  });
}

/** DELETE /api/projects/:id/photos/:photoId: whoever added it, or an owner. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const { projectId, photoId } = paramsSchema.parse(await context.params);
      await deletePhoto(adminDb, grant, projectId, photoId);
      return buildJson({ ok: true });
    },
    { personOnly: true },
  );
}
