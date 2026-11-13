import { connectionsRequest } from "@/connections/http";
import { ProviderError } from "@/connections/providerHttp";
import { openCredential } from "@/connections/store";
import { listVercelProjects, suggestProject } from "@/connections/vercel";
import { buildJson } from "@/lib/http/response";
import { readImportState } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/builder/connections/[id]/targets: the Vercel projects the token can
 * see, each with the one of the person's projects it most likely is.
 */
export function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return connectionsRequest(request, async (uid) => {
    const { id } = await context.params;
    const opened = await openCredential(uid, id);
    if (!opened || opened.view.provider !== "vercel") {
      return buildJson({ error: "That connection isn't there" }, 404);
    }
    try {
      const [remote, state] = await Promise.all([
        listVercelProjects(opened.secret, opened.view.teamId),
        readImportState(uid),
      ]);
      const mine = [...(state?.projects ?? []), ...(state?.linked ?? [])].map(
        (project) => ({ id: project.fullName, liveUrl: project.liveUrl }),
      );
      return buildJson({
        targets: remote.map((project) => ({
          id: project.id,
          name: project.name,
          suggested: suggestProject(project, mine),
        })),
      });
    } catch (error) {
      if (error instanceof ProviderError) {
        return buildJson(
          {
            error:
              error.kind === "rejected"
                ? "Vercel didn't accept the token. Connect it again."
                : "Vercel couldn't be reached. Try again.",
          },
          502,
        );
      }
      throw error;
    }
  });
}
