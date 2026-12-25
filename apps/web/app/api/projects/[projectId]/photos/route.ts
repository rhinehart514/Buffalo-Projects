import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { readBytes } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { recordRoute } from "@/projectRecord/http";
import { readPeople } from "@/projectRecord/people";
import { PHOTO_MAX_BYTES } from "@/projectRecord/photo";
import { addPhoto, readPhotos } from "@/projectRecord/photoStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** The day, the words and the form's own lines around the picture. */
const FORM_BYTES = 16_384;

/** GET /api/projects/:id/photos: the photos its people added, newest day first. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const photos = await readPhotos(adminDb, grant, projectId);
    return buildJson({
      photos,
      people: await readPeople(photos.map((photo) => photo.addedBy)),
    });
  });
}

/** The form a photo is sent as, bounded as it arrives. */
async function readPhotoForm(request: Request) {
  const type = request.headers.get("Content-Type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) {
    throw new RecordRuleBroken("invalid", "Send the photo as a form");
  }
  const body = await readBytes(request, PHOTO_MAX_BYTES + FORM_BYTES);
  const form = await new Response(body, { headers: { "Content-Type": type } })
    .formData()
    .catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof Blob) || !file.size) {
    throw new RecordRuleBroken("invalid", "Choose a photo");
  }
  if (file.size > PHOTO_MAX_BYTES) {
    throw new RecordRuleBroken("invalid", "Use a photo under 9 MB");
  }
  const text = (name: string) => z.string().catch("").parse(form.get(name));
  return {
    file: new Uint8Array(await file.arrayBuffer()),
    day: text("day"),
    words: text("words"),
  };
}

/** POST /api/projects/:id/photos (a form: file, day, words): a person adds one. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      const given = await readPhotoForm(request);
      return buildJson({
        photo: await addPhoto(adminDb, grant, projectId, given, new Date()),
      });
    },
    { personOnly: true },
  );
}
