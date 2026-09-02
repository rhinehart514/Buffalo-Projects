import { z } from "zod";

import {
  getBuilderProjects,
  getProjectById,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import type { DiscoveryOrgIdentity } from "@/services/discoveryOrgService";
import {
  filterVouchesToDiscoveryScope,
  getDiscoveryBuilderProfileByHandle,
  searchBuildersForDiscovery,
  type DiscoveryProjectStage,
} from "@/services/discoverySearchService";
import { getBuilder } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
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

const getProjectInputSchema = z
  .object({
    handle: z.string().min(1).optional(),
    // Compatibility for already-issued clients. New tool descriptions and
    // responses use the public handle and never disclose this storage id.
    builderId: z.string().min(1).optional(),
    projectId: z.string().min(1),
  })
  .refine((input) => input.handle || input.builderId, {
    message: "handle is required",
    path: ["handle"],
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
    description: "Get a consented discovery profile and public projects.",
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
      required: ["projectId"],
      anyOf: [{ required: ["handle"] }, { required: ["builderId"] }],
      properties: {
        handle: {
          type: "string",
          description: "Public Builder handle returned by discovery search.",
        },
        builderId: {
          type: "string",
          description:
            "Deprecated compatibility input. Use the public Builder handle.",
        },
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
  const evidence: Record<string, string | number | boolean> = {
    revenue: Boolean(
      `${project.metricLabel ?? ""} ${project.metricValue ?? ""}`
        .toLowerCase()
        .includes("revenue") || project.metricValue?.includes("$"),
    ),
    vouches: vouchCount,
  };
  if (project.githubRepoUrl) {
    evidence["githubUrl"] = project.githubRepoUrl;
  }
  if (project.projectUrl) {
    evidence["liveUrl"] = project.projectUrl;
  }
  if (project.metricValue || project.metricLabel) {
    evidence["metric"] = [project.metricLabel, project.metricValue]
      .filter(Boolean)
      .join(": ");
  }
  return evidence;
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
  const payload: Record<string, unknown> = {
    id: project.id,
    title: project.title,
    description: project.description,
    skills: project.primarySkills ?? [],
  };
  const optionalFields = [
    "slug",
    "stage",
    "category",
    "currentAsk",
    "projectUrl",
    "githubRepoUrl",
    "projectUrlStatus",
    "coverImageUrl",
    "metricLabel",
    "metricValue",
  ] as const;
  for (const field of optionalFields) {
    const value = project[field];
    if (value) {
      payload[field] = value;
    }
  }
  if (project.proofStatements?.length) {
    payload["proofStatements"] = project.proofStatements;
  }
  if (project.openRoles?.length) {
    payload["openRoles"] = project.openRoles;
  }
  return payload;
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

    const [projects, vouches] = await Promise.all([
      getBuilderProjects(profile.id),
      getVouchesForBuilder(profile.id),
    ]);
    const publicProjects = projects.filter((project) =>
      isPublicProjectForBuilder(project, profile.id),
    );
    const publicVouches = filterVouchesToDiscoveryScope(
      vouches,
      publicProjects,
    );

    return {
      handle: profile.handle,
      name: profile.name,
      bio: profile.oneLiner,
      school: profile.school,
      graduationYear: profile.graduationYear,
      location: profile.location,
      skills: profile.skills,
      projects: publicProjects.map((project) => {
        const projectVouches = publicVouches.filter(
          (vouch) => vouch.projectId === project.id,
        );
        return {
          ...publicProjectPayload(project),
          evidence: projectEvidence(project, projectVouches.length),
        };
      }),
      vouches: publicVouches.map((vouch) => ({
        relationship: vouch.relationship,
        contribution: vouch.contribution,
        outcome: vouch.outcome,
      })),
    };
  }

  if (name === "get_project") {
    const input = getProjectInputSchema.parse(args ?? {});
    let profile = input.handle
      ? await getDiscoveryBuilderProfileByHandle(input.handle, orgType)
      : null;

    // Preserve already-issued clients without keeping the raw storage id in
    // the advertised contract or any response. The id is resolved immediately
    // back to the Builder's current public handle and current consent.
    if (!profile && input.builderId) {
      const legacyBuilder = await getBuilder(input.builderId);
      if (legacyBuilder?.handle) {
        const legacyProfile = await getDiscoveryBuilderProfileByHandle(
          legacyBuilder.handle,
          orgType,
        );
        profile = legacyProfile?.id === input.builderId ? legacyProfile : null;
      }
    }
    if (!profile) {
      throw new Error("Builder not found or not discoverable for this org.");
    }

    const project = await getProjectById(profile.id, input.projectId);
    if (!project || !isPublicProjectForBuilder(project, profile.id)) {
      throw new Error("Project not found or not public.");
    }

    const [workEntries, vouches] = await Promise.all([
      getWorkEntries(profile.id, {
        projectId: project.id,
        publicOnly: true,
      }),
      getVouchesForBuilder(profile.id),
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
