import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { profileGridRows } from "@/projectImport/profileGrid";
import { profileGridFinders } from "@/projectImport/profileGridFinders";
import { readImportState } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/project-import/profile-grid: the owner's view of their profile
 * grid, with every project they keep on the Grid, public or not, so they can
 * choose what the profile shows.
 */
export function GET(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const state = await readImportState(uid);
    const rows = state
      ? await profileGridRows(state, "owner", profileGridFinders)
      : [];
    return buildJson({
      rows,
      choices: state?.choices ?? {},
      imported: Boolean(state),
    });
  });
}
