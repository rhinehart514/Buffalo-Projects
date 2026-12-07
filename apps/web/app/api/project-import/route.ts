import { z } from "zod";

import {
  listHandoffs,
  listPersonalAgents,
  siteUrl,
} from "@/agentDelegation/repositoryTasks";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { setGridChoice } from "@/projectImport/gridChoice";
import { projectImportRequest } from "@/projectImport/http";
import { projectChoiceSchema } from "@/projectImport/model";
import {
  listChecks,
  readGitHubImportToken,
  readImportState,
} from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/project-import: the latest import, the owner's choices and every check. */
export function GET(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const [state, checks, token, handoffs, agents] = await Promise.all([
      readImportState(uid),
      listChecks(uid),
      readGitHubImportToken(uid),
      listHandoffs(uid),
      listPersonalAgents(uid),
    ]);
    return buildJson({
      connected: Boolean(token),
      state,
      checks,
      handoffs,
      agents,
      shareUrl:
        publicProfilesOpen() && state?.shareToken
          ? `${siteUrl()}/grid/${state.shareToken}`
          : null,
      shareOpen: publicProfilesOpen(),
      siteUrl: siteUrl(),
    });
  });
}

const patchSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  // The address is the server's to keep: PUT /api/project-import/links sets it.
  choice: projectChoiceSchema.omit({ site: true }),
});

/**
 * PATCH /api/project-import: show or hide one project, rename it, or let it
 * out as far as a level. The Work Project it is changes in the same request,
 * and the reply says what it is now.
 */
export function PATCH(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, patchSchema);
    const { workProjectId, privacy } = await setGridChoice(
      uid,
      body.repo,
      body.choice,
    );
    return buildJson({ ok: true, workProjectId, privacy });
  });
}
