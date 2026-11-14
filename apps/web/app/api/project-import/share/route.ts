import { publicProfilesOpen } from "@/domain/publicProfiles";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { createShare, revokeShare } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/project-import/share: make (or replace) the public read-only link. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    if (!publicProfilesOpen()) {
      return buildJson({ error: "Shared links are off for now." }, 403);
    }
    const token = await createShare(uid);
    return buildJson({ token, url: `${linkOrigin(request)}/grid/${token}` });
  });
}

/** DELETE /api/project-import/share: turn the link off. */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    await revokeShare(uid);
    return buildJson({ ok: true });
  });
}
