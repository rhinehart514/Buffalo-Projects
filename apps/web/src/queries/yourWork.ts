import {
  defineQueryProjection,
  type ProjectionEvidence,
  type QueryProjection,
} from "@buffalo/projection-contracts";
import type { WorkEntrySource, WorkEntryVisibility } from "@buffalo/schema";

export type ProjectWorkAccess = "owner" | "co_owner" | "collaborator";

export interface ProjectWorkSource {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly description: string;
  readonly slug: string | null;
  readonly privacy: "private" | "link" | "public" | "encrypted";
  readonly order: number;
  readonly projectUrl: string | null;
  readonly githubRepoUrl: string | null;
  readonly coverImageUrl: string | null;
  readonly currentAsk: string | null;
  readonly proofStatements: readonly string[];
  readonly metricLabel: string | null;
  readonly metricValue: string | null;
  readonly lastActiveAt: Date | string;
}

export interface ProjectWorkEntrySource {
  readonly id: string;
  readonly projectId: string | null;
  readonly title: string;
  readonly source: WorkEntrySource;
  readonly visibility: WorkEntryVisibility;
  readonly occurredAt: Date | string;
  readonly evidenceLinks: readonly string[];
  readonly githubMessage: string | null;
}

export interface ProjectWorkProject {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly description: string;
  readonly slug: string | null;
  readonly privacy: ProjectWorkSource["privacy"];
  readonly access: ProjectWorkAccess;
  readonly canEdit: boolean;
  readonly order: number;
  readonly projectUrl: string | null;
  readonly githubRepoUrl: string | null;
  readonly coverImageUrl: string | null;
  readonly currentAsk: string | null;
  readonly proofStatements: readonly string[];
  readonly metricLabel: string | null;
  readonly metricValue: string | null;
  readonly lastActiveAt: string;
}

export interface ProjectWorkEntry {
  readonly id: string;
  readonly title: string;
  readonly source: WorkEntrySource;
  readonly visibility: WorkEntryVisibility;
  readonly occurredAt: string;
  readonly evidenceLinks: readonly string[];
  readonly githubMessage: string | null;
}

export interface ProjectWorkSibling {
  readonly id: string;
  readonly title: string;
  readonly order: number;
}

export interface ProjectWorkProjectionData {
  readonly project: ProjectWorkProject;
  readonly entries: readonly ProjectWorkEntry[];
  readonly siblings: readonly ProjectWorkSibling[];
}

export type ProjectWorkProjection = QueryProjection<
  "your-work",
  ProjectWorkProjectionData
>;

export interface CompileProjectWorkProjectionInput {
  readonly authorized: {
    readonly project: ProjectWorkSource;
    readonly access: ProjectWorkAccess;
    readonly canEdit: boolean;
  };
  readonly entries: readonly ProjectWorkEntrySource[];
  readonly siblingProjects: readonly Pick<
    ProjectWorkSource,
    "id" | "title" | "order"
  >[];
  readonly generatedAt?: string;
}

function isoDate(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function evidenceFor(
  project: ProjectWorkSource,
  entries: readonly ProjectWorkEntrySource[],
): readonly ProjectionEvidence[] {
  const evidence: ProjectionEvidence[] = [
    {
      sourceId: `project:${project.id}`,
      observedAt: isoDate(project.lastActiveAt),
    },
  ];
  for (const entry of entries) {
    evidence.push({
      sourceId: `work-entry:${entry.source}`,
      observedAt: isoDate(entry.occurredAt),
    });
  }
  return [
    ...new Map(
      evidence.map((item) => [`${item.sourceId}:${item.observedAt}`, item]),
    ).values(),
  ];
}

function projectData(
  authorized: CompileProjectWorkProjectionInput["authorized"],
): ProjectWorkProject {
  const { project } = authorized;
  return {
    id: project.id,
    ownerId: project.ownerId,
    title: project.title,
    description: project.description,
    slug: project.slug,
    privacy: project.privacy,
    access: authorized.access,
    canEdit: authorized.canEdit,
    order: project.order,
    projectUrl: project.projectUrl,
    githubRepoUrl: project.githubRepoUrl,
    coverImageUrl: project.coverImageUrl,
    currentAsk: project.currentAsk,
    proofStatements: project.proofStatements.filter(Boolean),
    metricLabel: project.metricLabel,
    metricValue: project.metricValue,
    lastActiveAt: isoDate(project.lastActiveAt),
  };
}

/** Compile rebuildable Project read state without changing canonical Project data. */
export function compileProjectWorkProjection({
  authorized,
  entries,
  siblingProjects,
  generatedAt = new Date().toISOString(),
}: CompileProjectWorkProjectionInput): ProjectWorkProjection {
  const projectEntries = entries
    .filter(({ projectId }) => projectId === authorized.project.id)
    .sort(
      (left, right) =>
        new Date(right.occurredAt).getTime() -
        new Date(left.occurredAt).getTime(),
    );
  const siblings = [...siblingProjects]
    .sort((left, right) => left.order - right.order)
    .map((project) => ({
      id: project.id,
      title: project.title,
      order: project.order,
    }));

  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "private.your-work",
    kind: "your-work",
    version: "1.0.0",
    generatedAt,
    scope: {
      kind: "project",
      projectId: authorized.project.id,
      retention: "owner-controlled",
    },
    evidence: evidenceFor(authorized.project, projectEntries),
    data: {
      project: projectData(authorized),
      entries: projectEntries.map((entry) => ({
        id: entry.id,
        title: entry.title,
        source: entry.source,
        visibility: entry.visibility,
        occurredAt: isoDate(entry.occurredAt),
        evidenceLinks: entry.evidenceLinks,
        githubMessage: entry.githubMessage,
      })),
      siblings,
    },
  });
}
