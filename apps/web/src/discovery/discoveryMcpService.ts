import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { getBuilder } from "@/builders/service";
import type { DiscoveryOrgIdentity } from "@/discovery/discoveryOrgService";
import {
  deleteDiscoverySavedSearch,
  listDiscoverySavedSearches,
  saveDiscoverySearch,
} from "@/discovery/discoverySavedSearchService";
import {
  DISCOVERY_PROJECT_STAGES,
  savedSearchFiltersSchema,
  searchBuildersInputSchema,
} from "@/discovery/discoverySearchContract";
import {
  filterVouchesToDiscoveryScope,
  getDiscoveryBuilderProfileByHandle,
  searchBuildersForDiscovery,
} from "@/discovery/discoverySearchService";
import { discoveryStageFor } from "@/discovery/discoveryStage";
import type { DiscoveryOrgType } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { ImportState } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";
import {
  getBuilderProjects,
  getProjectById,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { getWorkEntries } from "@/projects/workEntries";
import { getVouchesForBuilder } from "@/vouches/vouchService";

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

const saveSearchInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    filters: savedSearchFiltersSchema,
  })
  .strict();
const savedSearchIdInputSchema = z
  .object({ id: z.string().min(1).max(512) })
  .strict();

const savedSearchServices = {
  save: saveDiscoverySearch,
  list: listDiscoverySavedSearches,
  remove: deleteDiscoverySavedSearch,
};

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
          description:
            "The Stage read from each project's public evidence: idea, building or live.",
          items: { enum: [...DISCOVERY_PROJECT_STAGES] },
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
  {
    name: "save_builder_search",
    description:
      "Save Builder search criteria privately for the authenticated organization.",
    inputSchema: {
      type: "object",
      required: ["name", "filters"],
      properties: {
        name: { type: "string" },
        filters: { type: "object" },
      },
    },
  },
  {
    name: "list_saved_builder_searches",
    description:
      "List private saved searches for the authenticated organization.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "delete_saved_builder_search",
    description:
      "Delete one private saved search for the authenticated organization.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string" } },
    },
  },
] as const;

function orgTypeForDiscovery(identity: DiscoveryOrgIdentity): DiscoveryOrgType {
  if (identity.org.type === "other") {
    throw new Error(
      "Organization type is not supported by this Discovery endpoint.",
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
function publicProjectPayload(project: Project, grid: ImportState | null) {
  const payload: Record<string, unknown> = {
    id: project.id,
    title: project.title,
    description: project.description,
    skills: project.primarySkills ?? [],
  };
  // Read from the Grid's evidence, never from a typed field.
  const stage = discoveryStageFor(project, grid);
  if (stage) {
    payload["stage"] = stage;
  }
  const optionalFields = [
    "slug",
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

/** The owner's Grid; an outage drops Stages, never the answer. */
function readGrid(builderId: string): Promise<ImportState | null> {
  return readImportState(builderId).catch(() => null);
}

export async function callDiscoveryMcpTool(
  identity: DiscoveryOrgIdentity,
  name: string,
  args: unknown,
  savedSearchOverrides: Partial<typeof savedSearchServices> = {},
) {
  const savedSearch = { ...savedSearchServices, ...savedSearchOverrides };
  if (name === "save_builder_search") {
    const input = saveSearchInputSchema.parse(args ?? {});
    return {
      savedSearch: await savedSearch.save(identity.orgId, input),
    };
  }

  if (name === "list_saved_builder_searches") {
    z.object({})
      .strict()
      .parse(args ?? {});
    return { savedSearches: await savedSearch.list(identity.orgId) };
  }

  if (name === "delete_saved_builder_search") {
    const input = savedSearchIdInputSchema.parse(args ?? {});
    return {
      id: input.id,
      deleted: await savedSearch.remove(identity.orgId, input.id),
    };
  }

  const orgType = orgTypeForDiscovery(identity);

  if (name === "search_builders") {
    const input = searchBuildersInputSchema.parse(args ?? {});
    const results = await searchBuildersForDiscovery({
      ...input,
      projectStage: input.projectStage,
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
    const subject = await getDiscoveryBuilderProfileByHandle(
      input.handle,
      orgType,
    );
    if (!subject) {
      throw new Error("Builder not found or not discoverable for this org.");
    }
    const { builderId, profile } = subject;

    const [projects, vouches, grid] = await Promise.all([
      getBuilderProjects(builderId),
      getVouchesForBuilder(builderId),
      readGrid(builderId),
    ]);
    const publicProjects = projects.filter((project) =>
      isPublicProjectForBuilder(project, builderId),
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
          ...publicProjectPayload(project, grid),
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
    let subject = input.handle
      ? await getDiscoveryBuilderProfileByHandle(input.handle, orgType)
      : null;

    // Preserve already-issued clients without keeping the raw storage id in
    // the advertised contract or any response. The id is resolved immediately
    // back to the Builder's current public handle and current consent.
    if (!subject && input.builderId) {
      const legacyBuilder = await getBuilder(input.builderId);
      if (legacyBuilder?.handle) {
        const legacySubject = await getDiscoveryBuilderProfileByHandle(
          legacyBuilder.handle,
          orgType,
        );
        subject =
          legacySubject?.builderId === input.builderId ? legacySubject : null;
      }
    }
    if (!subject) {
      throw new Error("Builder not found or not discoverable for this org.");
    }
    const { builderId } = subject;

    const project = await getProjectById(builderId, input.projectId);
    if (!project || !isPublicProjectForBuilder(project, builderId)) {
      throw new Error("Project not found or not public.");
    }

    const [workEntries, vouches, grid] = await Promise.all([
      getWorkEntries(builderId, {
        projectId: project.id,
        publicOnly: true,
      }),
      getVouchesForBuilder(builderId),
      readGrid(builderId),
    ]);
    const projectVouches = vouches.filter(
      (vouch) => vouch.projectId === project.id,
    );

    return {
      ...publicProjectPayload(project, grid),
      evidence: projectEvidence(project, projectVouches.length),
      // Agent-drafted entries await the Builder's approval; never surface them.
      topMilestones: workEntries
        .filter((entry) => entry.narrative && entry.agentDrafted !== true)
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

interface DiscoveryMcpServerOptions {
  callTool?: typeof callDiscoveryMcpTool;
}

function discoveryToolResult(
  result: Awaited<ReturnType<typeof callDiscoveryMcpTool>>,
) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  };
}

function resourceVariable(
  variables: Record<string, string | string[]>,
  name: string,
) {
  const value = z.string().min(1).safeParse(variables[name]);
  if (!value.success) {
    throw new Error("Discovery resource identifier is required.");
  }
  return decodeURIComponent(value.data);
}

type DiscoveryToolInput =
  | z.input<typeof searchBuildersInputSchema>
  | z.input<typeof saveSearchInputSchema>
  | z.input<typeof savedSearchIdInputSchema>
  | z.input<typeof getBuilderInputSchema>
  | z.input<typeof getProjectInputSchema>;

async function callDiscoveryToolSafely(
  callTool: typeof callDiscoveryMcpTool,
  identity: DiscoveryOrgIdentity,
  name: string,
  input: DiscoveryToolInput,
) {
  try {
    return discoveryToolResult(await callTool(identity, name, input));
  } catch {
    return {
      content: [{ type: "text" as const, text: "Discovery tool failed." }],
      isError: true,
    };
  }
}

export function createDiscoveryMcpServer(
  identity: DiscoveryOrgIdentity,
  options: DiscoveryMcpServerOptions = {},
): McpServer {
  const callTool = options.callTool ?? callDiscoveryMcpTool;
  const server = new McpServer(
    { name: "buffalo-discovery", version: "1.0.0" },
    {
      instructions:
        "Use the discovery tools to find Builders and public Projects who explicitly consented to discovery by this organization type. Saved-search tools only manage this organization's private search criteria. Never infer consent, expose storage identifiers, or treat a result as permission to contact someone.",
    },
  );
  const annotations = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  } as const;

  server.registerTool(
    "search_builders",
    {
      title: "Search consented Builders",
      description: discoveryMcpTools[0].description,
      inputSchema: searchBuildersInputSchema,
      annotations,
    },
    async (input) =>
      callDiscoveryToolSafely(callTool, identity, "search_builders", input),
  );

  server.registerResource(
    "discovery-builder",
    new ResourceTemplate("buffalo://discovery/builders/{handle}", {
      list: undefined,
    }),
    {
      title: "Consented Builder profile",
      description:
        "A Builder profile and public Projects within this organization's consent scope.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      try {
        const result = await callTool(identity, "get_builder", {
          handle: resourceVariable(variables, "handle"),
        });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch {
        throw new Error("Discovery Builder resource is unavailable.");
      }
    },
  );

  server.registerResource(
    "discovery-project",
    new ResourceTemplate(
      "buffalo://discovery/builders/{handle}/projects/{projectId}",
      { list: undefined },
    ),
    {
      title: "Public Builder Project",
      description:
        "A public Project owned by a Builder within this organization's consent scope.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      try {
        const result = await callTool(identity, "get_project", {
          handle: resourceVariable(variables, "handle"),
          projectId: resourceVariable(variables, "projectId"),
        });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch {
        throw new Error("Discovery Project resource is unavailable.");
      }
    },
  );

  server.registerPrompt(
    "plan_builder_search",
    {
      title: "Plan a consent-aware Builder search",
      description:
        "Turn an organization need into a narrow Builder search while preserving consent and contact boundaries.",
      argsSchema: {
        need: z.string().min(1).max(500),
      },
    },
    ({ need }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `Find Builders for this need: ${need}`,
              "Use search_builders with the narrowest supported filters.",
              "Explain why each result matches using only returned evidence.",
              "Consent to discovery is not permission to contact. Do not expose storage identifiers or infer private details.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerTool(
    "save_builder_search",
    {
      title: "Save a Builder search",
      description: discoveryMcpTools[3].description,
      inputSchema: saveSearchInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) =>
      callDiscoveryToolSafely(callTool, identity, "save_builder_search", input),
  );
  server.registerTool(
    "list_saved_builder_searches",
    {
      title: "List saved Builder searches",
      description: discoveryMcpTools[4].description,
      inputSchema: z.object({}).strict(),
      annotations,
    },
    async (input) =>
      callDiscoveryToolSafely(
        callTool,
        identity,
        "list_saved_builder_searches",
        input,
      ),
  );
  server.registerTool(
    "delete_saved_builder_search",
    {
      title: "Delete a saved Builder search",
      description: discoveryMcpTools[5].description,
      inputSchema: savedSearchIdInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) =>
      callDiscoveryToolSafely(
        callTool,
        identity,
        "delete_saved_builder_search",
        input,
      ),
  );
  server.registerTool(
    "get_builder",
    {
      title: "Get a consented Builder",
      description: discoveryMcpTools[1].description,
      inputSchema: getBuilderInputSchema,
      annotations,
    },
    async (input) =>
      callDiscoveryToolSafely(callTool, identity, "get_builder", input),
  );
  server.registerTool(
    "get_project",
    {
      title: "Get a public Builder project",
      description: discoveryMcpTools[2].description,
      inputSchema: getProjectInputSchema,
      annotations,
    },
    async (input) =>
      callDiscoveryToolSafely(callTool, identity, "get_project", input),
  );

  return server;
}
