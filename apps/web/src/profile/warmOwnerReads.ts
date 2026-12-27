"use client";

import {
  agentHelpKey,
  agentsApi,
  agentsViewKey,
  readAgentHelp,
} from "@/profile/agents/agentsApi";
import {
  fetchYourProjects,
  fetchYourSources,
  PROJECTS,
  readReadings,
  SOURCES,
} from "@/profile/ownerData";
import { readOwner } from "@/stores/ownerReads";

// Apart from ownerData: agentsApi reads its help from there, so the reads
// there can't import agentsApi back.

/**
 * Everything a signed-in page may open next, read once in the background:
 * your projects and their readings, your sources, and your agents.
 */
export function warmOwnerReads(uid: string): Promise<void> {
  const projects = readOwner(uid, PROJECTS, fetchYourProjects).then(
    ({ value }) => {
      const ids = (value?.projects ?? [])
        .filter((item) => item.project.status !== "paused")
        .map((item) => item.project.id);
      return ids.length ? readReadings(uid, ids) : undefined;
    },
  );
  const sources = readOwner(uid, SOURCES, fetchYourSources);
  const agents = readOwner(uid, agentsViewKey(agentsApi), () =>
    agentsApi.read(),
  ).then(({ value }) => {
    const ids = value?.projects.map((project) => project.id) ?? [];
    return readOwner(uid, agentHelpKey(agentsApi, ids), () =>
      readAgentHelp(agentsApi, ids),
    );
  });
  return Promise.all([projects, sources, agents]).then(() => undefined);
}
