import { recordIdSchema, sharedNoteInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import {
  sharedNotesOf,
  shareNote,
  turnOffSharedNote,
  type SharedNoteRead,
} from "@/projectRecord/shareLinks";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** A note with the address its owner sends. */
function withLink(note: SharedNoteRead) {
  return { ...note, link: `${getSiteUrl()}/s/${note.token}` };
}

/** GET /api/projects/:id/shared-notes: the notes shared from this project, newest first (owners only; others get none). */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const notes = await sharedNotesOf(adminDb, grant, projectId);
    return buildJson({ notes: notes.map(withLink) });
  });
}

/**
 * POST /api/projects/:id/shared-notes { text, links? }: share one note about
 * the project by an unlisted link, without the project. An owner or their
 * agent (record scope); the link is returned to send themselves.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, sharedNoteInputSchema);
    const note = await shareNote(adminDb, grant, projectId, input, new Date());
    return buildJson({ note: withLink(note) }, 201);
  });
}

/** DELETE /api/projects/:id/shared-notes?token=: turn one shared note off. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const token = new URL(request.url).searchParams.get("token") ?? "";
    await turnOffSharedNote(adminDb, grant, projectId, token);
    return buildJson({ off: true });
  });
}
