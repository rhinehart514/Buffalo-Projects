import "server-only";

import { gridProjects } from "./profileGrid";
import { readImportState } from "./store";

export async function readBringableProjects(uid: string) {
  const state = await readImportState(uid);
  return state
    ? gridProjects(state, "owner").map(({ project, title }) => ({
        repo: project.fullName,
        title,
        url: project.liveUrl,
      }))
    : [];
}
