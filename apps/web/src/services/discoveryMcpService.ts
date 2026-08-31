import { z } from "zod";

import type { DiscoveryOrgIdentity } from "@/services/discoveryOrgService";
import {
  getDiscoveryBuilderProfileByHandle,
  searchBuildersForDiscovery,
  type DiscoveryProjectStage,
} from "@/services/discoverySearchService";
import {
  getBuilder,
  getBuilderProjects,
  getProjectById,
  getVouchesForBuilder,
  isProjectVisibleOnBuilderPage,
} from "@/services/domainService";
import { getWorkEntries } from "@/services/workEntryService";
import type { DiscoveryOrgType, Project } from "@/types/domain";

const discoveryProjectStageSchema = z.enum([
  "idea",
  "building",
  "launched",
  "scaling",
]);

const searchBuildersInputSchema = z.object({
  query: z.string().optional(),
  skills: z.array(z.string()).optional(),
  graduationYear: z.number().int().optional(),
  location: z.string().optional(),
  school: z.string().optional(),
  projectStage: z.array(discoveryProjectStageSchema).optional(),
  evidenceTypes: z.array(z.string()).optional(),
  minVouches: z.number().int().positive().optional(),
  minProjects: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
});

const getBuilderInputSchema = z.object({
  handle: z.string().min(1),
});

const getProjectInputSchema = z.object({
  builderId: z.string().min(1),
  projectId: z.string().min(1),
});

export const discoveryMcpTools = [
  {
    name: "search_builders",
    description:
      "Search for builders matching criteria. Returns builders who have opted into discovery for your org type.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        skills: { type: "array", items: { type: "string" } },
        graduationYear: { type: "number" },
        location: { type: "string" },
        school: { type: "string" },
        projectStage: {
          type: "array",
          items: { enum: ["idea", "building", "launched", "scaling"] },
        },
        evidenceTypes: { type: "array", items: { type: "string" } },
        minVouches: { type: "number" },
        minProjects: { type: "number" },
        limit: { type: "number", default: 20, maximum: 100 },
        offset: { type: "number", default: 0 },
      },
    },
  },
  {
    name: "get_builder",
    description: "Get full profile and public projects for a builder.",
    inputSchema: {
      type: "object",
      required: ["handle"],
      properties: {
        handle: { type: "string" },
      },
    },
  },
  {
    name: "get_project",
    description: "Get full details for a specific public project.",
    inputSchema: {
      type: "object",
      required: ["builderId", "projectId"],
      properties: {
        builderId: { type: "string" },
        projectId: { type: "string" },
      },
    },
  },
] as const;

function orgTypeForDiscovery(identity: DiscoveryOrgIdentity): DiscoveryOrgType {
  if (identity.org.type === "other") {
    throw new Error(
      "Organization type is not supported by this compatibility endpoint.",
    );
  }
  return identity.org.type;
}

function evidenceSummary(project: { evidenceTypes?: string[] }): string {
  return project.evidenceTypes?.length
    ? project.evidenceTypes.join(", ")
    : "public project evidence";
}

function projectEvidence(project: Project, vouchCount: number) {
  return {
    ...(project.githubRepoUrl ? { githubUrl: project.githubRepoUrl } : {}),
    ...(project.projectUrl ? { liveUrl: project.projectUrl } : {}),
    ...(project.metricValue || project.metricLabel
      ? {
          metric: [project.metricLabel, project.metricValue]
            .filter(Boolean)
            .join(": "),
        }
      : {}),
    revenue: Boolean(
      `${project.metricLabel ?? ""} ${project.metricValue ?? ""}`
        .toLowerCase()
        .includes("revenue") || project.metricValue?.includes("$"),
    ),
    vouches: vouchCount,
  };
}

function isPublicProjectForBuilder(project: Project, builderId: string) {
  return (
    project.privacy === "public" &&
    isProjectVisibleOnBuilderPage(project, builderId)
  );
}

/**
 * MCP is a public discovery boundary. Project documents contain storage,
 * collaboration, and link-sharing controls that are meaningful to the owner
 * but not part of an organization's discovery result. Keep the response as a
 * deliberate projection instead of spreading the Firestore-backed Project.
 */
function publicProjectPayload(project: Project) {
  return {
    id: project.id,
    ...(project.slug ? { slug: project.slug } : {}),
    title: project.title,
    description: project.description,
    ...(project.stage ? { stage: project.stage } : {}),
    ...(project.category ? { category: project.category } : {}),
    skills: project.primarySkills ?? [],
    ...(project.currentAsk ? { currentAsk: project.currentAsk } : {}),
    ...(project.proofStatements?.length
      ? { proofStatements: project.proofStatements }
      : {}),
    ...(project.projectUrl ? { projectUrl: project.projectUrl } : {}),
    ...(project.githubRepoUrl ? { githubRepoUrl: project.githubRepoUrl } : {}),
    ...(project.projectUrlStatus
      ? { projectUrlStatus: project.projectUrlStatus }
      : {}),
    ...(project.coverImageUrl ? { coverImageUrl: project.coverImageUrl } : {}),
    ...(project.metricLabel ? { metricLabel: project.metricLabel } : {}),
    ...(project.metricValue ? { metricValue: project.metricValue } : {}),
    ...(project.openRoles?.length ? { openRoles: project.openRoles } : {}),
  };
}

export async function callDiscoveryMcpTool(
  identity: DiscoveryOrgIdentity,
  name: string,
  args: unknown,
): Promise<unknown> {
  const orgType = orgTypeForDiscovery(identity);

  if (name === "search_builders") {
    const input = searchBuildersInputSchema.parse(args ?? {});
    const results = await searchBuildersForDiscovery({
      ...input,
      projectStage: input.projectStage as DiscoveryProjectStage[] | undefined,
      orgType,
    });
    return {
      total: results.total,
      builders: results.builders.map((builder) => ({
        id: builder.id,
        handle: builder.handle,
        name: builder.name,
        school: builder.school,
        graduationYear: builder.graduationYear,
        location: builder.location,
        skills: builder.skills,
        projectCount: builder.projectCount,
        topProject: builder.projects[0]
          ? {
              title: builder.projects[0].title,
              stage: builder.projects[0].stage,
              evidenceSummary: evidenceSummary(builder.projects[0]),
            }
          : null,
        matchReasons: builder.matchReasons,
      })),
      parsedFilters: results.parsedFilters,
    };
  }

  if (name === "get_builder") {
    const input = getBuilderInputSchema.parse(args ?? {});
    const profile = await getDiscoveryBuilderProfileByHandle(
      input.handle,
      orgType,
    );
    if (!profile) {
      throw new Error("Builder not found or not discoverable for this org.");
    }

    const [builder, projects, vouches] = await Promise.all([
      getBuilder(profile.id),
      getBuilderProjects(profile.id),
      getVouchesForBuilder(profile.id),
    ]);
    const publicProjects = projects.filter((project) =>
      isPublicProjectForBuilder(project, profile.id),
    );

    return {
      id: profile.id,
      handle: profile.handle,
      name: profile.name,
      bio: builder?.bio ?? profile.oneLiner,
      school: profile.school,
      major: builder?.major,
      graduationYear: profile.graduationYear,
      location: profile.location,
      skills: profile.skills,
      projects: publicProjects.map((project) => {
        const projectVouches = vouches.filter(
          (vouch) => vouch.projectId === project.id,
        );
        return {
          ...publicProjectPayload(project),
          evidence: projectEvidence(project, projectVouches.length),
        };
      }),
      vouches: vouches.map((vouch) => ({
        relationship: vouch.relationship,
        contribution: vouch.contribution,
        outcome: vouch.outcome,
      })),
    };
  }

  if (name === "get_project") {
    const input = getProjectInputSchema.parse(args ?? {});
    const project = await getProjectById(input.builderId, input.projectId);
    if (!project || !isPublicProjectForBuilder(project, input.builderId)) {
      throw new Error("Project not found or not public.");
    }

    const builder = await getBuilder(input.builderId);
    if (!builder?.handle) {
      throw new Error("Builder not found.");
    }

    const profile = await getDiscoveryBuilderProfileByHandle(
      builder.handle,
      orgType,
    );
    if (!profile) {
      throw new Error("Builder not discoverable for this org.");
    }

    const [workEntries, vouches] = await Promise.all([
      getWorkEntries(input.builderId, {
        projectId: project.id,
        publicOnly: true,
      }),
      getVouchesForBuilder(input.builderId),
    ]);
    const projectVouches = vouches.filter(
      (vouch) => vouch.projectId === project.id,
    );

    return {
      ...publicProjectPayload(project),
      evidence: projectEvidence(project, projectVouches.length),
      // Milestone-grade entries are work entries carrying a narrative (storage
      // convergence). Surface those as the project's top updates for agents.
      topMilestones: workEntries
        .filter((entry) => entry.narrative)
        .slice(0, 5)
        .map((entry) => ({
          title: entry.narrative?.shipped || entry.title,
          date:
            entry.occurredAt instanceof Date
              ? entry.occurredAt.toISOString()
              : String(entry.occurredAt),
          source: entry.source ?? "manual",
        })),
      vouches: projectVouches.map((vouch) => ({
        relationship: vouch.relationship,
        contribution: vouch.contribution,
        outcome: vouch.outcome,
      })),
    };
  }

  throw new Error(`Unknown discovery MCP tool: ${name}`);
}
