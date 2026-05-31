#!/usr/bin/env node

import { createHash } from "node:crypto";
import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  checkDensity,
  createHttpProjectReadRepository,
  draftProject,
  scanCodebase,
  suggestEvidence,
  type CheckDensityInput,
  type DraftProjectInput,
  type SuggestEvidenceInput,
} from "@buffalo/core";
import { densityRubric } from "@buffalo/density";
import {
  appendMilestoneMarkdown,
  examplesForTemplate,
  projectExamples,
  projectFromMarkdown,
  projectTemplates,
} from "@buffalo/projectmd";
import {
  projectJsonSchema,
  projectSchema,
  type ProjectTemplateType,
} from "@buffalo/schema";

export const buffaloMcpPackage = {
  name: "buffalo-projects-mcp",
  status: "stdio-server",
} as const;

export const buffaloResources = {
  "buffalo://schema/project": projectJsonSchema,
  "buffalo://templates/{type}": projectTemplates,
  "buffalo://examples/{type}": projectExamples,
  "buffalo://rubric": densityRubric,
} as const;

const templateTypeSchema = z.enum([
  "engineering",
  "lab",
  "business-case",
  "creative",
  "community",
  "hackathon",
  "generic",
]);

const inlineProjectInputSchema = z.object({
  project: z.record(z.string(), z.unknown()).optional(),
  markdown: z.string().optional(),
});

const draftProjectInputSchema = z.object({
  description: z.string().min(1),
  templateType: templateTypeSchema.optional(),
  context: z.string().optional(),
  builderId: z.string().optional(),
});

const suggestEvidenceInputSchema = inlineProjectInputSchema.extend({
  context: z.string().optional(),
});

const logMilestoneInputSchema = z.object({
  markdown: z.string().min(1),
  title: z.string().min(1),
  note: z.string().optional(),
  date: z.string().optional(),
});

const lintSectionInputSchema = z.object({
  markdown: z.string().min(1),
  section: z.string().min(1),
});

const compareToExamplesInputSchema = inlineProjectInputSchema.extend({
  templateType: templateTypeSchema,
});

const hostedReadInputSchema = z.object({
  baseUrl: z.string().url().optional(),
  token: z.string().optional(),
});

const getProjectInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1),
});

const saveWorkInputSchema = hostedReadInputSchema.extend({
  title: z.string().min(1).max(200),
  note: z.string().max(4000).optional(),
  projectId: z.string().min(1).optional(),
  sourceUrl: z.string().url().optional(),
  operationId: z.string().min(1).optional(),
  visibility: z.enum(["private", "public"]).optional(),
});

const listWorkInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  source: z.enum(["manual", "github", "mcp", "cli", "agent"]).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

const velocityInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  days: z.number().int().min(1).max(90).optional(),
});

const requestVouchInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  note: z.string().max(200).optional(),
  expiresInDays: z.number().int().min(1).max(90).optional(),
});

const scanRepoInputSchema = hostedReadInputSchema.extend({
  cwd: z.string().optional(),
  sinceDays: z.number().int().positive().optional(),
  maxCandidates: z.number().int().positive().optional(),
});

const addProjectsInputSchema = hostedReadInputSchema.extend({
  projects: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        description: z.string().max(2000).optional(),
        primarySkills: z.array(z.string()).optional(),
        githubRepoUrl: z.string().url().optional(),
        evidenceUrls: z.array(z.string().url()).optional(),
        sourceKey: z.string().optional(),
      }),
    )
    .min(1)
    .max(25),
});

const updateProjectInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1),
  description: z.string().max(2000).optional(),
  primarySkills: z.array(z.string()).optional(),
  currentAsk: z.string().max(500).optional(),
  proofStatements: z.array(z.string()).optional(),
  githubRepoUrl: z.string().url().optional(),
  evidenceUrls: z.array(z.string().url()).optional(),
});

function jsonText(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

// Lead a tool result with a short, human-readable confirmation (the demo's
// "✓ page updated · live at …" register) and keep the structured JSON as a
// second block, so the co-pilot has something legible to relay AND the full
// data to act on. summary is optional — callers without one are unchanged.
function content(value: unknown, summary?: string) {
  const blocks: { type: "text"; text: string }[] = [];
  if (summary) {
    blocks.push({ type: "text" as const, text: summary });
  }
  blocks.push({ type: "text" as const, text: jsonText(value) });
  return { content: blocks };
}

function resourceContents(uri: string, value: unknown) {
  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: jsonText(value),
      },
    ],
  };
}

function densityInput(
  input: z.infer<typeof inlineProjectInputSchema>,
): CheckDensityInput {
  return {
    markdown: input.markdown,
    project: input.project ? projectSchema.parse(input.project) : undefined,
  };
}

function evidenceInput(
  input: z.infer<typeof suggestEvidenceInputSchema>,
): SuggestEvidenceInput {
  return {
    markdown: input.markdown,
    context: input.context,
    project: input.project ? projectSchema.parse(input.project) : undefined,
  };
}

function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function sectionMarkdown(markdown: string, section: string): string {
  const lines = markdown.split(/\r?\n/);
  const heading = section
    .trim()
    .replace(/^#+\s*/, "")
    .toLowerCase();
  const start = lines.findIndex(
    (line) =>
      line
        .replace(/^#+\s*/, "")
        .trim()
        .toLowerCase() === heading,
  );

  if (start === -1) {
    return "";
  }

  const end = lines.findIndex(
    (line, index) => index > start && /^#{1,3}\s+\S/.test(line.trim()),
  );

  return lines.slice(start, end === -1 ? undefined : end).join("\n");
}

function compareToExamples(
  input: z.infer<typeof compareToExamplesInputSchema>,
) {
  const project = input.project
    ? projectSchema.parse(input.project)
    : projectFromMarkdown(input.markdown ?? "", {
        id: "inline-project",
        builderId: "inline-builder",
      });
  const examples = examplesForTemplate(
    input.templateType as ProjectTemplateType,
  );
  const report = checkDensity({
    project,
    markdown: input.markdown,
  });

  return {
    templateType: input.templateType,
    examples: examples.slice(0, 3).map((example) => ({
      id: example.id,
      title: example.title,
      summary: example.summary,
      markdown: example.markdown,
    })),
    comparison: {
      projectScore: report.score,
      projectStrengths: report.dimensions
        .filter((dimension) => dimension.status === "strong")
        .map((dimension) => dimension.label),
      missing: report.gapItems.map((gap) => ({
        dimension: gap.dimension,
        message: gap.message,
        suggestedFix: gap.suggestedFix,
      })),
      examplePattern:
        "High-density examples name concrete outcomes, attach inspectable evidence, and connect skills to artifacts.",
    },
  };
}

function hostedReadConfig(input: z.infer<typeof hostedReadInputSchema>) {
  const baseUrl = input.baseUrl ?? process.env["BUFFALO_BASE_URL"];
  const token = input.token ?? process.env["BUFFALO_TOKEN"];

  if (!baseUrl) {
    throw new Error("baseUrl is required unless BUFFALO_BASE_URL is set.");
  }

  if (!token) {
    throw new Error("token is required unless BUFFALO_TOKEN is set.");
  }

  return { baseUrl, token };
}

function hostedProjectRepository(input: z.infer<typeof hostedReadInputSchema>) {
  return createHttpProjectReadRepository(hostedReadConfig(input));
}

function stableWorkOperationId(input: z.infer<typeof saveWorkInputSchema>) {
  if (input.operationId?.trim()) {
    return input.operationId.trim();
  }
  const day = localDateString();
  const stable = [
    "mcp",
    day,
    input.projectId ?? "unlinked",
    input.title.trim(),
    input.note?.trim() ?? "",
    input.sourceUrl ?? "",
  ].join("\n");
  return `mcp:${createHash("sha256").update(stable).digest("hex").slice(0, 24)}`;
}

function sourceBucket(source: string | undefined): string {
  if (source === "github_commit" || source === "github_release") {
    return "github";
  }
  if (source === "mcp" || source === "cli" || source === "agent") {
    return source;
  }
  return "manual";
}

function entryDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value && typeof value === "object" && "seconds" in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    return Number.isFinite(seconds) ? new Date(seconds * 1000) : null;
  }
  return null;
}

function summarizeVelocity(
  entries: Array<Record<string, unknown>>,
  days: number,
) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const recent = entries.filter((entry) => {
    const date =
      entryDate(entry["occurredAt"]) ?? entryDate(entry["createdAt"]);
    return date ? date.getTime() >= cutoff : true;
  });
  const bySource: Record<string, number> = {
    github: 0,
    mcp: 0,
    cli: 0,
    agent: 0,
    manual: 0,
  };
  const byDay: Record<string, number> = {};
  for (const entry of recent) {
    const bucket = sourceBucket(String(entry["source"] ?? "manual"));
    bySource[bucket] = (bySource[bucket] ?? 0) + 1;
    const date =
      typeof entry["dateKey"] === "string"
        ? entry["dateKey"]
        : (entryDate(entry["occurredAt"]) ?? entryDate(entry["createdAt"]))
            ?.toISOString()
            .slice(0, 10);
    if (date) {
      byDay[date] = (byDay[date] ?? 0) + 1;
    }
  }
  const activeDays = Object.keys(byDay).length;
  return {
    days,
    totalEntries: recent.length,
    activeDays,
    averagePerActiveDay: activeDays
      ? Number((recent.length / activeDays).toFixed(2))
      : 0,
    bySource,
    latest: recent.slice(0, 5).map((entry) => ({
      id: entry["id"],
      title: entry["title"],
      source: entry["source"],
      projectId: entry["projectId"],
      visibility: entry["visibility"],
      dateKey: entry["dateKey"],
    })),
  };
}

export function readBuffaloResource(uri: string): unknown {
  if (uri === "buffalo://schema/project") {
    return projectJsonSchema;
  }

  if (uri === "buffalo://rubric") {
    return densityRubric;
  }

  const templateMatch = /^buffalo:\/\/templates\/([^/]+)$/.exec(uri);

  if (templateMatch) {
    const templateType = templateMatch[1] as keyof typeof projectTemplates;

    return projectTemplates[templateType] ?? null;
  }

  const examplesMatch = /^buffalo:\/\/examples\/([^/]+)$/.exec(uri);

  if (examplesMatch) {
    return examplesForTemplate(
      examplesMatch[1] as keyof typeof projectTemplates,
    );
  }

  return null;
}

export const buffaloPrompts = {
  "buffalo:intake":
    "Guide a student from rough notes to a Buffalo project draft. Ask for evidence before polish.",
  "buffalo:post-hackathon":
    "Capture the minimum durable project record after an event: what shipped, who did what, and what proof survived.",
  "buffalo:prep-for-recruiter":
    "Strengthen an existing project for external review by improving clarity, evidence, outcomes, and current ask.",
  "buffalo:weekly-update":
    "Ask what shipped, what changed, what evidence appeared, and what milestone should be logged.",
} as const;

export const buffaloTools = {
  "buffalo.draft_project": {
    description:
      "Create a structured Buffalo project draft from a conversational description and optional context.",
    handler: (input: DraftProjectInput) => draftProject(input),
  },
  "buffalo.check_density": {
    description:
      "Return structured density dimensions and addressable gaps for a project or project.md body.",
    handler: (input: CheckDensityInput) => checkDensity(input),
  },
  "buffalo.suggest_evidence": {
    description:
      "Suggest inspectable evidence from agent context without attaching or publishing anything.",
    handler: (input: SuggestEvidenceInput) => suggestEvidence(input),
  },
  "buffalo.log_milestone": {
    description:
      "Return project.md with a dated milestone appended, for preview. Show the edit to the builder, then persist it with buffalo.save_work.",
    handler: (input: z.infer<typeof logMilestoneInputSchema>) => ({
      markdown: appendMilestoneMarkdown(input.markdown, {
        title: input.title,
        note: input.note,
        date: input.date ?? localDateString(),
      }),
    }),
  },
  "buffalo.save_work": {
    description:
      "Persist a logged work entry to the authenticated builder's Buffalo work log. Includes retry-safe idempotency and optional sourceUrl. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof saveWorkInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const response = await fetch(
        `${baseUrl.replace(/\/+$/g, "")}/api/builder/work-entries`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: input.title,
            annotation: input.note,
            projectId: input.projectId,
            source: "mcp",
            operationId: stableWorkOperationId(input),
            sourceUrl: input.sourceUrl,
            visibility: input.visibility,
          }),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          detail || `Saving work entry failed with ${response.status}.`,
        );
      }
      const data = (await response.json()) as {
        entry: unknown;
        handle?: string | null;
      };
      const host = baseUrl.replace(/^https?:\/\//, "").replace(/\/+$/g, "");
      return {
        entry: data.entry,
        handle: data.handle ?? null,
        url: data.handle ? `${host}/b/${data.handle}` : null,
      };
    },
  },
  "buffalo.list_work": {
    description:
      "Read the authenticated builder's recent work log entries. Use this before deciding what to update, summarize, or ask validation for.",
    handler: async (input: z.infer<typeof listWorkInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const params = new URLSearchParams();
      params.set("limit", String(input.limit ?? 50));
      if (input.projectId) {
        params.set("projectId", input.projectId);
      }
      const response = await fetch(
        `${baseUrl.replace(/\/+$/g, "")}/api/builder/work-entries?${params.toString()}`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          detail || `Reading work entries failed with ${response.status}.`,
        );
      }
      const data = (await response.json()) as {
        entries: Array<Record<string, unknown>>;
      };
      const entries = input.source
        ? data.entries.filter(
            (entry) => sourceBucket(String(entry["source"])) === input.source,
          )
        : data.entries;
      return { entries, count: entries.length };
    },
  },
  "buffalo.get_velocity": {
    description:
      "Summarize recent work velocity by source, active day, and latest entries from the authenticated builder's work log.",
    handler: async (input: z.infer<typeof velocityInputSchema>) => {
      const listed = await buffaloTools["buffalo.list_work"].handler({
        ...input,
        limit: 100,
      });
      return summarizeVelocity(
        listed.entries as Array<Record<string, unknown>>,
        input.days ?? 30,
      );
    },
  },
  "buffalo.request_vouch": {
    description:
      "Create a vouch request link for the authenticated builder or a specific project. Use after meaningful work is logged and the builder wants external validation.",
    handler: async (input: z.infer<typeof requestVouchInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const response = await fetch(
        `${baseUrl.replace(/\/+$/g, "")}/api/builder/me/vouch-tokens`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            projectId: input.projectId,
            note: input.note,
            expiresInDays: input.expiresInDays,
          }),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          detail || `Creating vouch link failed with ${response.status}.`,
        );
      }
      return (await response.json()) as {
        token: string;
        url: string;
        expiresAt: string;
      };
    },
  },
  "buffalo.lint_section": {
    description:
      "Run density feedback against one project.md section and return addressable gaps.",
    handler: (input: z.infer<typeof lintSectionInputSchema>) => {
      const section = sectionMarkdown(input.markdown, input.section);

      return {
        section: input.section,
        found: Boolean(section),
        report: checkDensity({
          markdown: section || input.markdown,
        }),
      };
    },
  },
  "buffalo.compare_to_examples": {
    description:
      "Return high-density examples for a project type plus a structured comparison to the current draft.",
    handler: (input: z.infer<typeof compareToExamplesInputSchema>) =>
      compareToExamples(input),
  },
  "buffalo.list_projects": {
    description:
      "Read the authenticated student's Buffalo projects from the hosted API. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof hostedReadInputSchema>) => ({
      projects: await hostedProjectRepository(input).list(),
    }),
  },
  "buffalo.get_project": {
    description:
      "Read one authenticated Buffalo project by ID from the hosted API. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof getProjectInputSchema>) => ({
      project: await hostedProjectRepository(input).get(input.projectId),
    }),
  },
  "buffalo.scan_repo": {
    description:
      "Scan a local codebase and propose the distinct projects worth adding to the builder's Buffalo page. Read-only. Detects coherent efforts (monorepo packages, standalone tools, subprojects); does NOT judge quality. cwd resolves from the cwd arg, BUFFALO_SCAN_CWD, or the server's working directory.",
    handler: async (input: z.infer<typeof scanRepoInputSchema>) => {
      const cwd = input.cwd ?? process.env["BUFFALO_SCAN_CWD"] ?? process.cwd();
      let existingRepoUrls: string[] = [];
      let existingTitles: string[] = [];
      try {
        const projects = await hostedProjectRepository(input).list();
        existingRepoUrls = projects
          .map((p) => p.githubRepoUrl)
          .filter((u): u is string => Boolean(u));
        existingTitles = projects.map((p) => p.title);
      } catch {
        // Dedupe is best-effort: no creds or fetch failed → scan without it.
      }
      return scanCodebase({
        cwd,
        sinceDays: input.sinceDays,
        maxCandidates: input.maxCandidates,
        existingRepoUrls,
        existingTitles,
      });
    },
  },
  "buffalo.add_projects": {
    description:
      "Persist chosen scan candidates as link-only Buffalo projects (publishing stays explicit). Accepts free-form title/description so the co-pilot can refine the scan output. Returns new project IDs and the workspace URL to finish + publish each. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof addProjectsInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const host = baseUrl.replace(/\/+$/g, "");
      const created: { title: string; projectId: string; url: string }[] = [];
      for (const project of input.projects) {
        const response = await fetch(`${host}/api/builder/projects`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: project.title,
            description: project.description,
            privacy: "link",
            primarySkills: project.primarySkills,
            githubRepoUrl: project.githubRepoUrl,
            evidenceBindings: project.evidenceUrls
              ? { customUrls: project.evidenceUrls }
              : undefined,
          }),
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => "");
          throw new Error(
            detail ||
              `Creating "${project.title}" failed with ${response.status}.`,
          );
        }
        const data = (await response.json()) as { project: { id: string } };
        created.push({
          title: project.title,
          projectId: data.project.id,
          url: `${host}/app/${data.project.id}`,
        });
      }
      return { created };
    },
  },
  "buffalo.update_project": {
    description:
      "Add builder-provided detail to an existing Buffalo project — description, skills, current ask, proof statements, evidence links, repo URL. Nothing is scored or gated. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof updateProjectInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const host = baseUrl.replace(/\/+$/g, "");
      const body: Record<string, unknown> = {};
      if (input.description !== undefined) {
        body["description"] = input.description;
      }
      if (input.primarySkills) {
        body["primarySkills"] = input.primarySkills;
      }
      if (input.currentAsk !== undefined) {
        body["currentAsk"] = input.currentAsk;
      }
      if (input.proofStatements) {
        body["proofStatements"] = input.proofStatements;
      }
      if (input.githubRepoUrl) {
        body["githubRepoUrl"] = input.githubRepoUrl;
      }
      if (input.evidenceUrls) {
        body["evidenceBindings"] = { customUrls: input.evidenceUrls };
      }
      const response = await fetch(
        `${host}/api/builder/projects/${input.projectId}`,
        {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          detail || `Updating project failed with ${response.status}.`,
        );
      }
      return (await response.json()) as { project: unknown };
    },
  },
} as const;

export function createBuffaloMcpServer(): McpServer {
  const server = new McpServer({
    name: "buffalo-mcp",
    version: "0.1.0",
  });

  server.registerTool(
    "buffalo.draft_project",
    {
      title: "Draft Buffalo project",
      description: buffaloTools["buffalo.draft_project"].description,
      inputSchema: draftProjectInputSchema,
    },
    async (input) => {
      const drafted = draftProject(input);
      const title = drafted.project?.title ?? "your project";
      return content(
        drafted,
        `✓ drafted "${title}" (${drafted.project?.templateType ?? "generic"} template). Show it to the builder, then persist with buffalo.save_work.`,
      );
    },
  );

  server.registerTool(
    "buffalo.check_density",
    {
      title: "Check Buffalo project density",
      description: buffaloTools["buffalo.check_density"].description,
      inputSchema: inlineProjectInputSchema,
    },
    async (input) => {
      const report = checkDensity(densityInput(input));
      return content(
        report,
        `Density ${report.score}/100 · ${report.gapItems.length} gap(s) to address.`,
      );
    },
  );

  server.registerTool(
    "buffalo.suggest_evidence",
    {
      title: "Suggest Buffalo evidence",
      description: buffaloTools["buffalo.suggest_evidence"].description,
      inputSchema: suggestEvidenceInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => content(suggestEvidence(evidenceInput(input))),
  );

  server.registerTool(
    "buffalo.log_milestone",
    {
      title: "Log Buffalo milestone",
      description: buffaloTools["buffalo.log_milestone"].description,
      inputSchema: logMilestoneInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) =>
      content(
        buffaloTools["buffalo.log_milestone"].handler(input),
        `✓ milestone "${input.title}" added to the project draft. Show the edit to the builder, then persist with buffalo.save_work.`,
      ),
  );

  server.registerTool(
    "buffalo.save_work",
    {
      title: "Save Buffalo work entry",
      description: buffaloTools["buffalo.save_work"].description,
      inputSchema: saveWorkInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const saved = await buffaloTools["buffalo.save_work"].handler(input);
      return content(
        saved,
        saved.url
          ? `✓ saved to your work log — live at ${saved.url}`
          : "✓ saved to your work log. Your page is updated.",
      );
    },
  );

  server.registerTool(
    "buffalo.list_work",
    {
      title: "List Buffalo work entries",
      description: buffaloTools["buffalo.list_work"].description,
      inputSchema: listWorkInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const listed = await buffaloTools["buffalo.list_work"].handler(input);
      return content(listed, `${listed.count} work entries found.`);
    },
  );

  server.registerTool(
    "buffalo.get_velocity",
    {
      title: "Get Buffalo work velocity",
      description: buffaloTools["buffalo.get_velocity"].description,
      inputSchema: velocityInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const velocity =
        await buffaloTools["buffalo.get_velocity"].handler(input);
      return content(
        velocity,
        `${velocity.totalEntries} work entries across ${velocity.activeDays} active day(s).`,
      );
    },
  );

  server.registerTool(
    "buffalo.request_vouch",
    {
      title: "Request Buffalo vouch",
      description: buffaloTools["buffalo.request_vouch"].description,
      inputSchema: requestVouchInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.request_vouch"].handler(input);
      return content(result, `✓ vouch link created — ${result.url}`);
    },
  );

  server.registerTool(
    "buffalo.lint_section",
    {
      title: "Lint Buffalo section",
      description: buffaloTools["buffalo.lint_section"].description,
      inputSchema: lintSectionInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) =>
      content(buffaloTools["buffalo.lint_section"].handler(input)),
  );

  server.registerTool(
    "buffalo.compare_to_examples",
    {
      title: "Compare Buffalo project to examples",
      description: buffaloTools["buffalo.compare_to_examples"].description,
      inputSchema: compareToExamplesInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => content(compareToExamples(input)),
  );

  server.registerTool(
    "buffalo.list_projects",
    {
      title: "List Buffalo projects",
      description: buffaloTools["buffalo.list_projects"].description,
      inputSchema: hostedReadInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const listed = await buffaloTools["buffalo.list_projects"].handler(input);
      return content(
        listed,
        `${listed.projects.length} project(s) on your Buffalo page.`,
      );
    },
  );

  server.registerTool(
    "buffalo.get_project",
    {
      title: "Get Buffalo project",
      description: buffaloTools["buffalo.get_project"].description,
      inputSchema: getProjectInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) =>
      content(await buffaloTools["buffalo.get_project"].handler(input)),
  );

  server.registerTool(
    "buffalo.scan_repo",
    {
      title: "Scan codebase for projects",
      description: buffaloTools["buffalo.scan_repo"].description,
      inputSchema: scanRepoInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.scan_repo"].handler(input);
      const workspaces = result.candidates.filter(
        (c) => c.groupingKind === "workspace-package",
      ).length;
      return content(
        result,
        `✓ found ${result.candidates.length} candidate project(s)${
          workspaces ? ` (${workspaces} workspace packages)` : ""
        } in ${result.cwd}. Review with the builder, then add the chosen ones with buffalo.add_projects.`,
      );
    },
  );

  server.registerTool(
    "buffalo.add_projects",
    {
      title: "Add Buffalo projects",
      description: buffaloTools["buffalo.add_projects"].description,
      inputSchema: addProjectsInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.add_projects"].handler(input);
      const lines = result.created
        .map((c) => `  • ${c.title} → ${c.url}`)
        .join("\n");
      return content(
        result,
        `✓ added ${result.created.length} project(s) (link-only — finish + publish in your workspace):\n${lines}`,
      );
    },
  );

  server.registerTool(
    "buffalo.update_project",
    {
      title: "Add detail to a Buffalo project",
      description: buffaloTools["buffalo.update_project"].description,
      inputSchema: updateProjectInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) =>
      content(
        await buffaloTools["buffalo.update_project"].handler(input),
        `✓ updated project ${input.projectId}.`,
      ),
  );

  server.registerResource(
    "project-schema",
    "buffalo://schema/project",
    {
      title: "Buffalo project JSON Schema",
      description: "Current Buffalo project data shape.",
      mimeType: "application/json",
    },
    async (uri) => resourceContents(uri.href, projectJsonSchema),
  );

  server.registerResource(
    "density-rubric",
    "buffalo://rubric",
    {
      title: "Buffalo density rubric",
      description: "Machine-readable density dimensions and suggested fixes.",
      mimeType: "application/json",
    },
    async (uri) => resourceContents(uri.href, densityRubric),
  );

  server.registerResource(
    "project-template",
    new ResourceTemplate("buffalo://templates/{type}", {
      list: async () => ({
        resources: Object.keys(projectTemplates).map((type) => ({
          name: `template-${type}`,
          uri: `buffalo://templates/${type}`,
          title: `Buffalo ${type} template`,
          mimeType: "application/json",
        })),
      }),
    }),
    {
      title: "Buffalo project template",
      description: "Template definition for a project discipline.",
      mimeType: "application/json",
    },
    async (uri, variables) =>
      resourceContents(
        uri.href,
        projectTemplates[variables["type"] as keyof typeof projectTemplates] ??
          null,
      ),
  );

  server.registerResource(
    "project-examples",
    new ResourceTemplate("buffalo://examples/{type}", {
      list: async () => ({
        resources: Object.keys(projectExamples).map((type) => ({
          name: `examples-${type}`,
          uri: `buffalo://examples/${type}`,
          title: `Buffalo ${type} examples`,
          mimeType: "application/json",
        })),
      }),
    }),
    {
      title: "Buffalo project examples",
      description: "Curated high-density example projects for a discipline.",
      mimeType: "application/json",
    },
    async (uri, variables) =>
      resourceContents(
        uri.href,
        examplesForTemplate(variables["type"] as keyof typeof projectTemplates),
      ),
  );

  server.registerPrompt(
    "buffalo:intake",
    {
      title: "Buffalo intake",
      description: buffaloPrompts["buffalo:intake"],
      argsSchema: {
        templateType: templateTypeSchema.optional(),
        notes: z.string().optional(),
      },
    },
    ({ templateType, notes }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Help me draft a Buffalo project page from scratch.",
              templateType
                ? `Template type: ${templateType}.`
                : "Start by choosing the best template type.",
              notes
                ? `Existing notes: ${notes}`
                : "Ask for the minimum details needed before drafting.",
              "Do not publish or attach evidence without explicit confirmation.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:post-hackathon",
    {
      title: "Post-hackathon capture",
      description: buffaloPrompts["buffalo:post-hackathon"],
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Capture a hackathon project quickly: what shipped, what I did, what proof exists, and what milestone should be preserved. Keep it forgiving and do not publish.",
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:prep-for-recruiter",
    {
      title: "Prep project for recruiter",
      description: buffaloPrompts["buffalo:prep-for-recruiter"],
      argsSchema: {
        projectMarkdown: z.string().optional(),
      },
    },
    ({ projectMarkdown }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Strengthen this Buffalo project for recruiter review.",
              "Focus on clarity, inspectable evidence, outcomes, skills backed by evidence, and a concrete current ask.",
              projectMarkdown
                ? `Project markdown:\n${projectMarkdown}`
                : "Ask me for the current project draft first.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:weekly-update",
    {
      title: "Weekly Buffalo update",
      description: buffaloPrompts["buffalo:weekly-update"],
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Help me log a weekly Buffalo project update: what shipped, what changed, what evidence appeared, what is stuck, and what milestone should be added.",
          },
        },
      ],
    }),
  );

  return server;
}

export async function runStdioServer(): Promise<void> {
  const server = createBuffaloMcpServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);
}

// Run when invoked as a bin. A raw `import.meta.url === file://argv[1]` check
// breaks under a global/npx symlink (e.g. Claude Code launching the server via
// `npx buffalo-projects-mcp@latest`), so compare real paths.
function invokedAsBin(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return realpathSync(entry) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (invokedAsBin()) {
  await runStdioServer();
}
