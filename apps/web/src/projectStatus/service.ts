import "server-only";

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  MAX_TEAM_PROJECTS,
  type ProjectStatus,
  type TeamStatus,
} from "./contracts";
import {
  composeProjectStatus,
  sortByNeedsViewer,
  type StatusEntryInput,
  type StatusMemberInput,
  type StatusTaskInput,
} from "./core";

import type { AgentTask } from "@/agentDelegation/contracts";
import type { ProjectReference } from "@/building/contracts";
import { BuildForbidden, BuildInvalid } from "@/building/store";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import type { PresenceSession, ProjectModel } from "@/projectModel/contracts";
import {
  getMemberProjects,
  resolveReadableProject,
} from "@/projects/repository";
import type { Project, WorkEntry } from "@/types/domain";

/** Everything the status read needs, injectable for tests. */
export interface ProjectStatusDependencies {
  readonly resolveReadableProject: (
    projectId: string,
    viewerId: string,
  ) => Promise<{ project: Project; storageOwnerId: string } | null>;
  readonly getMemberProjects: (viewerId: string) => Promise<Project[]>;
  readonly readEntries: (
    viewerId: string,
    resolution: { storageOwnerId: string; project: Project },
  ) => Promise<WorkEntry[]>;
  readonly readBuilders: (
    ids: readonly string[],
  ) => Promise<Map<string, StoredMember>>;
  /** Which of these builders are on the Project model allowlist. */
  readonly modelEnabledBuilders: (
    ids: readonly string[],
  ) => Promise<ReadonlySet<string>>;
  readonly readModel: (
    viewerId: string,
    reference: ProjectReference,
  ) => Promise<ProjectModel>;
  readonly readPresence: (
    viewerId: string,
    reference: ProjectReference,
  ) => Promise<readonly PresenceSession[]>;
  readonly readTasks: (
    viewerId: string,
    reference: ProjectReference,
  ) => Promise<readonly AgentTask[]>;
  readonly now: () => Date;
}

export interface StoredMember {
  readonly name: string | null;
  readonly handle: string | null;
  readonly profilePublic: boolean;
  readonly disabled: boolean;
}

const storedBuilderSchema = z.object({
  name: z.string().trim().min(1).max(120).optional().catch(undefined),
  handle: z.string().trim().min(1).max(64).optional().catch(undefined),
  privacy: z.enum(["public", "link", "private"]).optional().catch(undefined),
  profilePublic: z.boolean().optional().catch(undefined),
  status: z.string().optional().catch(undefined),
  disabled: z.boolean().optional().catch(undefined),
});

/** Parse a builder document into only what status shows. */
export function storedMemberFrom(data: DocumentData | undefined): StoredMember {
  const parsed = storedBuilderSchema.parse(data ?? {});
  return {
    name: parsed.name ?? null,
    handle: parsed.handle ?? null,
    profilePublic:
      resolveBuilderPrivacy(parsed.privacy, parsed.profilePublic) === "public",
    disabled: isBuilderAccountDisabled(parsed),
  };
}

export async function readStoredMembers(
  database: Firestore,
  ids: readonly string[],
): Promise<Map<string, StoredMember>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return new Map();
  }
  const documents = await database.getAll(
    ...unique.map((id) => database.collection("builders").doc(id)),
  );
  return new Map(
    documents.map((document) => [
      document.id,
      document.exists
        ? storedMemberFrom(document.data())
        : { name: null, handle: null, profilePublic: false, disabled: true },
    ]),
  );
}

/** Owner and co-owners: the people whose allowlisting enrolls a Project. */
function projectOwnerIds(project: Project): string[] {
  return projectMembers(project)
    .filter((member) => member.role !== "collaborator")
    .map((member) => member.builderId);
}

/** Storage owner first, then co-owners, then collaborators; each once. */
export function projectMembers(
  project: Project,
): { builderId: string; role: StatusMemberInput["role"] }[] {
  const seen = new Set<string>();
  const out: { builderId: string; role: StatusMemberInput["role"] }[] = [];
  const add = (builderId: string, role: StatusMemberInput["role"]) => {
    if (!seen.has(builderId)) {
      seen.add(builderId);
      out.push({ builderId, role });
    }
  };
  add(project.builderId, "owner");
  for (const id of project.coOwnerIds ?? []) {
    add(id, "co_owner");
  }
  for (const id of [
    ...(project.collaboratorIds ?? []),
    ...(project.collaborators ?? []).map((item) => item.builderId),
  ]) {
    add(id, "collaborator");
  }
  return out;
}

function toTaskInput(task: AgentTask): StatusTaskInput {
  return {
    id: task.id,
    moveId: task.moveId,
    moveText: task.moveText,
    status: task.status,
    runner: task.runner,
    connectionOwnerId: task.connectionOwnerId,
    history: task.history,
  };
}

function toEntryInput(entry: WorkEntry): StatusEntryInput {
  return {
    id: entry.id,
    builderId: entry.builderId,
    title: entry.narrative?.shipped || entry.title,
    occurredAt: entry.occurredAt,
    agentDrafted: entry.agentDrafted === true,
  };
}

interface ModelParts {
  readonly model: ProjectModel | null;
  readonly presence: readonly PresenceSession[];
  readonly tasks: readonly StatusTaskInput[];
}

const NO_MODEL: ModelParts = { model: null, presence: [], tasks: [] };

export function createProjectStatusService(deps: ProjectStatusDependencies) {
  /**
   * Model-derived parts for one viewer. On when an owner or co-owner is on
   * the allowlist (the Project is enrolled), whoever the viewer is. A model
   * the viewer cannot read degrades to off rather than failing the status.
   */
  async function modelParts(
    viewerId: string,
    reference: ProjectReference,
    enabled: boolean,
  ): Promise<ModelParts> {
    if (!enabled) {
      return NO_MODEL;
    }
    try {
      const [model, presence, tasks] = await Promise.all([
        deps.readModel(viewerId, reference),
        deps.readPresence(viewerId, reference),
        deps.readTasks(viewerId, reference),
      ]);
      return { model, presence, tasks: tasks.map(toTaskInput) };
    } catch (error) {
      if (error instanceof BuildForbidden || error instanceof BuildInvalid) {
        return NO_MODEL;
      }
      throw error;
    }
  }

  async function statusFor(
    viewerId: string,
    project: Project,
    storageOwnerId: string,
    enabled: boolean,
    builders: ReadonlyMap<string, StoredMember>,
  ): Promise<ProjectStatus> {
    const reference = { ownerId: storageOwnerId, projectId: project.id };
    const [entries, parts] = await Promise.all([
      deps.readEntries(viewerId, { storageOwnerId, project }),
      modelParts(viewerId, reference, enabled),
    ]);
    const members: StatusMemberInput[] = projectMembers(project).map(
      ({ builderId, role }) => {
        const stored = builders.get(builderId);
        return {
          builderId,
          role,
          name: stored?.name ?? null,
          handle: stored?.handle ?? null,
          profilePublic: stored?.profilePublic ?? false,
          disabled: stored?.disabled ?? false,
        };
      },
    );
    return composeProjectStatus({
      project: {
        id: project.id,
        ownerId: storageOwnerId,
        title: project.title,
      },
      viewerId,
      members,
      entries: entries.map(toEntryInput),
      model: parts.model,
      presence: parts.presence,
      tasks: parts.tasks,
      now: deps.now(),
    });
  }

  /** One Project's status, or null when the viewer is not a member. */
  async function readProjectStatus(
    viewerId: string,
    projectId: string,
  ): Promise<ProjectStatus | null> {
    const resolution = await deps.resolveReadableProject(projectId, viewerId);
    if (!resolution) {
      return null;
    }
    const [enabledBuilders, builders] = await Promise.all([
      deps.modelEnabledBuilders(projectOwnerIds(resolution.project)),
      deps.readBuilders(
        projectMembers(resolution.project).map((item) => item.builderId),
      ),
    ]);
    return statusFor(
      viewerId,
      resolution.project,
      resolution.storageOwnerId,
      enabledBuilders.size > 0,
      builders,
    );
  }

  /** Every Project the viewer is a member of, ordered by what needs them. */
  async function readTeamStatus(viewerId: string): Promise<TeamStatus> {
    // A membership that changed after the index read is skipped, not fatal.
    const all = (await deps.getMemberProjects(viewerId)).filter((project) =>
      projectMembers(project).some((item) => item.builderId === viewerId),
    );
    const projects = all.slice(0, MAX_TEAM_PROJECTS);
    const [enabledBuilders, builders] = await Promise.all([
      deps.modelEnabledBuilders(projects.flatMap(projectOwnerIds)),
      deps.readBuilders(
        projects.flatMap((project) =>
          projectMembers(project).map((item) => item.builderId),
        ),
      ),
    ]);
    const statuses = await Promise.all(
      projects.map((project) =>
        statusFor(
          viewerId,
          project,
          project.builderId,
          projectOwnerIds(project).some((id) => enabledBuilders.has(id)),
          builders,
        ),
      ),
    );
    return {
      projects: sortByNeedsViewer(statuses),
      omitted: all.length - projects.length,
    };
  }

  return { readProjectStatus, readTeamStatus };
}

export type ProjectStatusService = ReturnType<
  typeof createProjectStatusService
>;

let defaultService: ProjectStatusService | null = null;

/** Lazily wired so importing a route never needs credentials. */
export async function projectStatusService(): Promise<ProjectStatusService> {
  if (!defaultService) {
    const [
      { adminDb },
      { getMemberProjectWorkEntries },
      { projectModelEnabledBuilders, readProjectModel, readPresence },
      { delegation },
    ] = await Promise.all([
      import("@/services/firebaseAdmin"),
      import("@/services/workEntryService"),
      import("@/projectModel/service"),
      import("@/agentDelegation/service"),
    ]);
    defaultService = createProjectStatusService({
      resolveReadableProject,
      getMemberProjects,
      readEntries: (viewerId, resolution) =>
        getMemberProjectWorkEntries(viewerId, resolution, { limit: 100 }),
      readBuilders: (ids) => readStoredMembers(adminDb, ids),
      modelEnabledBuilders: (ids) => projectModelEnabledBuilders(ids),
      readModel: async (viewerId, reference) =>
        (await readProjectModel(viewerId, reference)).model,
      readPresence: async (viewerId, reference) =>
        (await readPresence(viewerId, reference)).sessions,
      readTasks: async (viewerId, reference) =>
        (await delegation()).listAgentTasks(viewerId, reference),
      now: () => new Date(),
    });
  }
  return defaultService;
}
