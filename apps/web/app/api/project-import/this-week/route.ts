import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { readImportState } from "@/projectImport/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  note: z.string().trim().max(280).optional(),
});

/**
 * POST /api/project-import/this-week: the owner suggests one of their public
 * projects for the next This Week in Buffalo post in the WNY Slack. Nothing
 * posts automatically; whoever writes the week reads these.
 */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, bodySchema);
    const state = await readImportState(uid);
    const project = state?.projects.find((item) => item.fullName === body.repo);
    const choice = state?.choices[body.repo];
    if (!state || !project || choice?.public !== true) {
      return buildJson(
        { error: "Make the project public before suggesting it." },
        409,
      );
    }
    const id = `${uid}~${body.repo.replace("/", "~")}`;
    await adminDb
      .collection("thisWeekSuggestions")
      .doc(id)
      .set({
        uid,
        login: state.login,
        repo: body.repo,
        title: choice.title ?? project.name,
        liveUrl: project.liveUrl,
        note: body.note ?? null,
        suggestedAt: new Date().toISOString(),
        status: "new",
      });
    return buildJson({ ok: true });
  });
}
