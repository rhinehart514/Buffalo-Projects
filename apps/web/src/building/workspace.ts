import "server-only";

import {
  buildWorkspaceSchema,
  workspaceProjectSchema,
} from "./workspaceContracts";

import { listBuildCycles } from "@/buildCycles/service";
import { getBuilder } from "@/builders/service";
import { responseView } from "@/exchanges/projectCore";
import {
  listIncomingResponses,
  listSentResponses,
} from "@/exchanges/projectStore";
import { listOwnedExhibits } from "@/exhibits/service";
import { listOwnedAsks } from "@/projectAsks/service";
import { getBuilderProjects } from "@/projects/repository";
import { getCollaboratingProjects } from "@/projects/repository";
import { listOwnedOutputs } from "@/weeklyProduction/service";

export async function loadBuildWorkspace(
  actorId: string,
  teamOperator: boolean,
) {
  const [
    builder,
    owned,
    collaborations,
    cycles,
    asks,
    exhibits,
    sent,
    received,
    outputs,
  ] = await Promise.all([
    getBuilder(actorId),
    getBuilderProjects(actorId),
    getCollaboratingProjects(actorId),
    listBuildCycles(actorId),
    listOwnedAsks(actorId),
    listOwnedExhibits(actorId),
    listSentResponses(actorId),
    listIncomingResponses(actorId),
    teamOperator ? listOwnedOutputs(actorId) : Promise.resolve([]),
  ]);
  if (!builder) {
    throw new Error("Builder account is unavailable");
  }
  const projects = new Map(
    owned.map((project) => [
      JSON.stringify([project.builderId, project.id]),
      project,
    ]),
  );
  for (const project of collaborations) {
    if (project) {
      projects.set(JSON.stringify([project.builderId, project.id]), project);
    }
  }
  return buildWorkspaceSchema.parse({
    builder: {
      uid: actorId,
      name: builder.name,
      handle: builder.handle,
      teamOperator,
    },
    projects: [...projects.values()].map((project) =>
      workspaceProjectSchema.parse(project),
    ),
    cycles,
    asks,
    exhibits,
    outputs,
    responses: {
      sent: sent.map(responseView),
      received: received.map(responseView),
    },
    loadedAt: new Date().toISOString(),
    recordLimit: 100,
  });
}
