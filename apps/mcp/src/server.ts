import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { densityRubric } from "@buffalo/density";
import {
  examplesForTemplate,
  projectExamples,
  projectTemplates,
} from "@buffalo/projectmd";
import { projectJsonSchema } from "@buffalo/schema";
import { z } from "zod";

import { profileCardHtml } from "./generated/profile-card-html.js";
import { content, evidenceInput, resourceContents } from "./format.js";
import { profileCardResourceUri } from "./constants.js";
import { buffaloPrompts } from "./resources.js";
import {
  renderProjectStatus,
  renderTeamStatus,
  type ProjectStatus,
  type TeamStatus,
} from "./status.js";
import {
  addProjectsInputSchema,
  agentTaskDecideInputSchema,
  agentTaskListInputSchema,
  agentTaskRequestInputSchema,
  authStatusInputSchema,
  buildEvidenceGraphInputSchema,
  buildResumeBriefInputSchema,
  draftProjectInputSchema,
  findProjectsInputSchema,
  getProjectInputSchema,
  hostedReadInputSchema,
  ignoreProjectsInputSchema,
  listWorkInputSchema,
  previewProjectWritesInputSchema,
  previewWorkEntryInputSchema,
  projectBriefInputSchema,
  projectFocusInputSchema,
  projectModelChangeInputSchema,
  projectModelReadInputSchema,
  projectStatusInputSchema,
  refreshProjectsInputSchema,
  requestVouchInputSchema,
  saveWorkInputSchema,
  scanRepoInputSchema,
  suggestEvidenceInputSchema,
  templateTypeSchema,
  updateProjectInputSchema,
  workSummaryInputSchema,
} from "./schemas.js";
import { buffaloTools } from "./tools.js";

// Server-level instructions: surfaced to the connecting agent on initialize.
// Keep the record useful without allowing an agent to silently claim work for
// the builder: reads are ambient context, while writes require approval.
const SERVER_INSTRUCTIONS = [
  "Buffalo Projects can preserve this Builder's private WorkEntry evidence across sessions.",
  "",
  "AT THE START of a coding or work session, call buffalo.list_work (and/or buffalo.get_work_summary) to load what this builder has already shipped. Build on their real history; do not start cold or redo work they've already solved.",
  "",
  "WHEN the Builder explicitly approves recording a shipped unit of work, call buffalo.log_work with a one-line summary of what THEY accomplished (their contribution and judgment, not raw diffs). Each WorkEntry is private activity evidence by default; the Builder chooses what to make public.",
  "",
  "Do not log trivial or in-progress steps, never fabricate work, and always ask for explicit owner approval before calling buffalo.log_work. A WorkEntry records reported activity; it does not prove an external Result.",
  "",
  "ON A SHARED Project, call buffalo.project_status (or buffalo.projects_status for every Project) to see what is waiting on this Builder and what is blocked before starting. When the Builder agrees, keep it current: buffalo.project_model_change with assignMove or setMoveBlocked, and buffalo.log_work with visibility \"project\" for work only the Project's members should see.",
].join("\n");

type ToolResult = ReturnType<typeof content> &
  Pick<CallToolResult, "structuredContent">;

function toolRegistration<Schema extends z.ZodObject<z.ZodRawShape>, Result>({
  name,
  title,
  schema,
  readOnly,
  destructive,
  localOnly = false,
  structured,
  run,
  summary,
}: {
  name: keyof typeof buffaloTools;
  title: string;
  schema: Schema;
  readOnly?: boolean;
  destructive?: boolean;
  localOnly?: boolean;
  /** Also return the result as structuredContent for hosts that read it. */
  structured?: (
    result: Awaited<Result>,
  ) => CallToolResult["structuredContent"];
  run: (input: z.output<Schema>) => Result | Promise<Result>;
  summary?: (result: Awaited<Result>, input: z.output<Schema>) => string;
}) {
  return {
    localOnly,
    register(server: McpServer) {
      server.registerTool(
        name,
        {
          title,
          description: buffaloTools[name].description,
          inputSchema: schema.shape,
          annotations:
            readOnly === undefined
              ? undefined
              : destructive === undefined
                ? { readOnlyHint: readOnly }
                : { readOnlyHint: readOnly, destructiveHint: destructive },
        },
        async (rawInput): Promise<ToolResult> => {
          const input = schema.parse(rawInput);
          const result = await run(input);
          const text = content(result, summary?.(result, input));
          return structured
            ? { ...text, structuredContent: structured(result) }
            : text;
        },
      );
    },
  };
}

// Tool metadata and presentation live beside the tool-table handlers. The
// localOnly flag is the HTTP boundary: network mode never registers scanners.
const toolRegistrations = [
  toolRegistration({
    name: "buffalo.auth_status", title: "Check Buffalo account connection",
    schema: authStatusInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.auth_status"].handler(input),
    summary: (result) => result.authenticated
      ? "✓ Buffalo account connection is ready for hosted tools."
      : "Buffalo local tools are ready; hosted tools need BUFFALO_TOKEN.",
  }),
  toolRegistration({
    name: "buffalo.draft_project", title: "Draft Buffalo Project",
    schema: draftProjectInputSchema,
    run: (input) => buffaloTools["buffalo.draft_project"].handler(input),
    summary: (result) => `✓ drafted "${result.project?.title ?? "your project"}" (${result.project?.templateType ?? "generic"} template). Show it to the Builder. This is not a WorkEntry; preview the exact Project fields and create it only after explicit approval.`,
  }),
  toolRegistration({
    name: "buffalo.suggest_evidence", title: "Suggest Buffalo evidence",
    schema: suggestEvidenceInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.suggest_evidence"].handler(evidenceInput(input)),
  }),
  toolRegistration({
    name: "buffalo.preview_work_entry", title: "Preview Buffalo milestone",
    schema: previewWorkEntryInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.preview_work_entry"].handler(input),
    summary: (_, input) => `✓ milestone "${input.title}" previewed — appended to the project.md draft. Nothing saved yet; persist a real work unit with buffalo.log_work.`,
  }),
  toolRegistration({
    name: "buffalo.log_work", title: "Log Buffalo work entry",
    schema: saveWorkInputSchema, readOnly: false,
    run: (input) => buffaloTools["buffalo.log_work"].handler(input),
    summary: (result) => result.url
      ? `✓ logged to your work log — live at ${result.url}`
      : "✓ logged to your work log. Your page is updated.",
  }),
  toolRegistration({
    name: "buffalo.list_work", title: "List Buffalo work entries",
    schema: listWorkInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.list_work"].handler(input),
    summary: (result) => `${result.count} work entries found.`,
  }),
  toolRegistration({
    name: "buffalo.request_vouch", title: "Request Buffalo vouch",
    schema: requestVouchInputSchema, readOnly: false,
    run: (input) => buffaloTools["buffalo.request_vouch"].handler(input),
    summary: (result) => `✓ vouch link created — ${result.url}`,
  }),
  toolRegistration({
    name: "buffalo.list_projects", title: "List Buffalo Projects",
    schema: hostedReadInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.list_projects"].handler(input),
    summary: (result) => `${result.projects.length} project(s) on your Buffalo page.`,
  }),
  toolRegistration({
    name: "buffalo.get_project", title: "Get Buffalo Project",
    schema: getProjectInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.get_project"].handler(input),
  }),
  toolRegistration({
    name: "buffalo.scan_repo", title: "Scan codebase for Projects",
    schema: scanRepoInputSchema, readOnly: true, localOnly: true,
    run: async (input) => {
      const result = await buffaloTools["buffalo.scan_repo"].handler(input);
      return { ...result, cwd: "." };
    },
    summary: (result) => {
      const workspaces = result.candidates.filter((candidate) => candidate.groupingKind === "workspace-package").length;
      return `✓ found ${result.candidates.length} candidate Project(s)${workspaces ? ` (${workspaces} workspace packages)` : ""}. Review with the builder, then add the chosen ones with buffalo.add_projects.`;
    },
  }),
  toolRegistration({
    name: "buffalo.find_projects", title: "Find Buffalo Projects on machine",
    schema: findProjectsInputSchema, readOnly: true, localOnly: true,
    run: (input) => buffaloTools["buffalo.find_projects"].handler(input),
    summary: (result) => `✓ found ${result.candidates.length} candidate Project(s) across ${result.approval.scannedRoots.length} approved root(s). Show the preview before adding anything.`,
  }),
  toolRegistration({
    name: "buffalo.preview_project_writes", title: "Preview Buffalo Project writes",
    schema: previewProjectWritesInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.preview_project_writes"].handler(input),
    summary: (result) => `Preview ready: ${result.count} link-only Project(s), no local paths or file contents included.`,
  }),
  toolRegistration({
    name: "buffalo.refresh_projects", title: "Refresh Buffalo Projects",
    schema: refreshProjectsInputSchema, readOnly: true, localOnly: true,
    run: (input) => buffaloTools["buffalo.refresh_projects"].handler(input),
    summary: (result) => `✓ matched ${result.matches.length} existing Project(s); review suggestions before saving.`,
  }),
  toolRegistration({
    name: "buffalo.build_resume_brief", title: "Build Buffalo resume brief",
    schema: buildResumeBriefInputSchema, readOnly: true, localOnly: true,
    run: (input) => buffaloTools["buffalo.build_resume_brief"].handler(input),
    summary: (result) => `Resume brief ready: ${result.projectHighlights.length} Project highlight(s), ${result.coreSkills.length} core skill(s), no raw file contents.`,
  }),
  toolRegistration({
    name: "buffalo.build_evidence_graph", title: "Build Buffalo evidence graph",
    schema: buildEvidenceGraphInputSchema, readOnly: true, localOnly: true,
    run: (input) => buffaloTools["buffalo.build_evidence_graph"].handler(input),
    summary: (result) => `Evidence graph ready: ${result.summary.projectCount} Project(s), ${result.summary.skillCount} skill(s), ${result.summary.proofGapCount} proof gap(s).`,
  }),
  toolRegistration({
    name: "buffalo.ignore_projects", title: "Ignore Buffalo Project candidates",
    schema: ignoreProjectsInputSchema, readOnly: false,
    run: (input) => buffaloTools["buffalo.ignore_projects"].handler(input),
    summary: (_, input) => `✓ ignored ${input.keys.length} candidate key(s) for future scans.`,
  }),
  toolRegistration({
    name: "buffalo.add_projects", title: "Add Buffalo Projects",
    schema: addProjectsInputSchema, readOnly: false,
    run: (input) => buffaloTools["buffalo.add_projects"].handler(input),
    summary: (result) => {
      const lines = result.created.map((created) => `  • ${created.title} → ${created.url}`).join("\n");
      return `Added ${result.created.length} Project(s); ${result.failed.length} failed. Created Projects are link-only — finish and publish in your workspace.\n${lines}`;
    },
  }),
  toolRegistration({
    name: "buffalo.update_project", title: "Add detail to a Buffalo Project",
    schema: updateProjectInputSchema, readOnly: false,
    run: (input) => buffaloTools["buffalo.update_project"].handler(input),
    summary: (_, input) => `✓ updated Project ${input.projectId}.`,
  }),
  toolRegistration({
    name: "buffalo.project_brief", title: "Read Buffalo Project brief",
    schema: projectBriefInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.project_brief"].handler(input),
    summary: (result) => result.text,
  }),
  toolRegistration({
    name: "buffalo.project_status", title: "Read Buffalo Project status",
    schema: projectStatusInputSchema, readOnly: true,
    structured: (result: ProjectStatus) => result,
    run: (input) => buffaloTools["buffalo.project_status"].handler(input),
    summary: (result) => renderProjectStatus(result),
  }),
  toolRegistration({
    name: "buffalo.projects_status", title: "Read status of all your Buffalo Projects",
    schema: hostedReadInputSchema, readOnly: true,
    structured: (result: TeamStatus) => result,
    run: (input) => buffaloTools["buffalo.projects_status"].handler(input),
    summary: (result) => renderTeamStatus(result),
  }),
  toolRegistration({
    name: "buffalo.project_model_read", title: "Read Buffalo Project model",
    schema: projectModelReadInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.project_model_read"].handler(input),
  }),
  toolRegistration({
    name: "buffalo.project_model_change", title: "Change Buffalo Project model",
    schema: projectModelChangeInputSchema, readOnly: false, destructive: false,
    run: (input) => buffaloTools["buffalo.project_model_change"].handler(input),
    summary: (result, input) => `✓ applied ${input.changes.length} change(s); Project model is now at revision ${result.model.revision}.`,
  }),
  toolRegistration({
    name: "buffalo.project_focus", title: "Report Buffalo Project focus",
    schema: projectFocusInputSchema, readOnly: false, destructive: false,
    run: (input) => buffaloTools["buffalo.project_focus"].handler(input),
    summary: (result) => `${result.sessions.length} active session(s) on this Project; ${result.overlaps.length} overlapping path(s).`,
  }),
  toolRegistration({
    name: "buffalo.agent_task_list", title: "List Buffalo agent tasks",
    schema: agentTaskListInputSchema, readOnly: true,
    run: (input) => buffaloTools["buffalo.agent_task_list"].handler(input),
    summary: (result) => `${result.tasks.length} agent task(s) on this Project.`,
  }),
  toolRegistration({
    name: "buffalo.agent_task_request", title: "Propose Buffalo agent task",
    schema: agentTaskRequestInputSchema, readOnly: false, destructive: false,
    run: (input) => buffaloTools["buffalo.agent_task_request"].handler(input),
    summary: (result) => `✓ proposed agent task ${result.task.id} (${result.task.status}). Nothing runs until the connecting owner starts it.`,
  }),
  toolRegistration({
    name: "buffalo.agent_task_decide", title: "Decide Buffalo agent task",
    schema: agentTaskDecideInputSchema, readOnly: false, destructive: true,
    run: (input) => buffaloTools["buffalo.agent_task_decide"].handler(input),
    summary: (result) => `✓ agent task ${result.task.id} is now ${result.task.status}.`,
  }),
];

export function createBuffaloMcpServer(
  options: { localTools?: boolean } = {},
): McpServer {
  const localTools = options.localTools ?? true;
  const server = new McpServer(
    {
      name: "buffalo-projects-mcp",
      version: "0.1.0",
    },
    { instructions: SERVER_INSTRUCTIONS },
  );

  for (const registration of toolRegistrations) {
    if (!registration.localOnly || localTools) {
      registration.register(server);
    }
  }

  // MCP Apps adds an inline profile card while retaining the text response.
  registerAppTool(
    server,
    "buffalo.get_work_summary",
    {
      title: "Get Buffalo work velocity",
      description: buffaloTools["buffalo.get_work_summary"].description,
      inputSchema: workSummaryInputSchema,
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: profileCardResourceUri, visibility: ["model", "app"] } },
    },
    async (input) => {
      const velocity = await buffaloTools["buffalo.get_work_summary"].handler(
        workSummaryInputSchema.parse(input ?? {}),
      );
      return {
        ...content(velocity, `${velocity.totalEntries} work entries across ${velocity.activeDays} active day(s).`),
        structuredContent: velocity,
      };
    },
  );

  registerAppResource(
    server,
    "buffalo-profile-card",
    profileCardResourceUri,
    {
      title: "Buffalo Projects profile card",
      description:
        "Inline profile card for buffalo.get_work_summary: builder identity, work-velocity heatmap, latest entry, vouches, and a link to the public record.",
      mimeType: RESOURCE_MIME_TYPE,
      _meta: {
        ui: {
          // Self-contained view: no external scripts, styles, or network.
          csp: { connectDomains: [], resourceDomains: [] },
          prefersBorder: false,
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: profileCardResourceUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: profileCardHtml,
        },
      ],
    }),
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
    "buffalo:first-run-inventory",
    {
      title: "First-run machine inventory",
      description: buffaloPrompts["buffalo:first-run-inventory"],
      argsSchema: {
        roots: z.string().optional(),
      },
    },
    ({ roots }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Help me find existing work on this machine and organize it into Buffalo Projects.",
              roots?.trim()
                ? `Approved roots: ${roots}.`
                : "First ask me which local roots are approved to scan, such as ~/Projects, ~/Developer, or a specific repo.",
              "Run buffalo.find_projects only on approved roots.",
              "Show the redacted preview and what would be sent before creating anything.",
              "Create link-only projects only after I approve specific candidates.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:first-work-record",
    {
      title: "First private work record",
      description: buffaloPrompts["buffalo:first-work-record"],
      argsSchema: {
        root: z.string().optional(),
      },
    },
    ({ root }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Buffalo to turn this repo into a private work-record preview.",
              root
                ? `Approved root: ${root}.`
                : "First confirm the approved repo/root to scan.",
              "Run buffalo.scan_repo on the approved repo/root.",
              "Then build a concise record: project title, what it is, recent work, evidence/source signals, missing evidence, and next best proof.",
              "Include a privacy receipt: local metadata only, no raw source dump, no secrets, no hosted write by default.",
              "Ask before calling buffalo.add_projects, buffalo.log_work, or any hosted write.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:resume-brief",
    {
      title: "Buffalo resume brief",
      description: buffaloPrompts["buffalo:resume-brief"],
      argsSchema: {
        roots: z.string().optional(),
        audience: z
          .enum([
            "recruiter",
            "mentor",
            "investor",
            "technical-reviewer",
            "general",
          ])
          .optional(),
      },
    },
    ({ roots, audience }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Help me understand my work well enough to produce resume-quality project/profile copy.",
              roots?.trim()
                ? `Approved roots: ${roots}.`
                : "First ask which local roots are approved to scan.",
              audience
                ? `Audience: ${audience}.`
                : "Pick a general audience unless I specify one.",
              "Run buffalo.build_resume_brief on approved roots.",
              "Synthesize strengths and project highlights; do not dump raw files, secrets, or absolute local paths.",
              "Before saving anything to Buffalo, show me exactly what would be sent.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "buffalo:evidence-graph",
    {
      title: "Buffalo evidence graph",
      description: buffaloPrompts["buffalo:evidence-graph"],
      argsSchema: {
        roots: z.string().optional(),
      },
    },
    ({ roots }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Build my builder-side evidence graph from approved local work metadata.",
              roots?.trim()
                ? `Approved roots: ${roots}.`
                : "First ask which local roots are approved to scan.",
              "Run buffalo.build_evidence_graph on approved roots.",
              "Explain projects, skills, claims, evidence, confidence, and proof gaps.",
              "Do not infer access, eligibility, referrals, or results from Builder-side evidence.",
            ].join("\n"),
          },
        },
      ],
    }),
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
