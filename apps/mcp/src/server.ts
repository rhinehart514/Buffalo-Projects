import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { densityRubric } from "@buffalo/density";
import { draftProject, suggestEvidence } from "@buffalo/core";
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
  addProjectsInputSchema,
  authStatusInputSchema,
  buildEvidenceGraphInputSchema,
  buildResumeBriefInputSchema,
  draftProjectInputSchema,
  findProjectsInputSchema,
  getProjectInputSchema,
  hostedReadInputSchema,
  ignoreProjectsInputSchema,
  listWorkInputSchema,
  matchPacketInputSchema,
  matchTargetsInputSchema,
  previewProjectWritesInputSchema,
  previewWorkEntryInputSchema,
  refreshProjectsInputSchema,
  requestVouchInputSchema,
  saveWorkInputSchema,
  scanRepoInputSchema,
  submitMatchesInputSchema,
  suggestEvidenceInputSchema,
  templateTypeSchema,
  updateProjectInputSchema,
  workSummaryInputSchema,
} from "./schemas.js";
import { buffaloTools } from "./tools.js";

// Server-level instructions: surfaced to the connecting agent on initialize.
// This is what closes the self-loop — every agent that connects is told to
// READ the record at the start (memory) and WRITE real shipped work as it
// happens (capture), so the loop turns without the builder asking.
const SERVER_INSTRUCTIONS = [
  "Buffalo Projects is this builder's self-filling work record — and your persistent memory of them across sessions.",
  "",
  "AT THE START of a coding or work session, call buffalo.list_work (and/or buffalo.get_work_summary) to load what this builder has already shipped. Build on their real history; do not start cold or redo work they've already solved.",
  "",
  "AS YOU WORK, whenever the builder ships something real — a feature merged, a bug fixed, a release cut, a doc or decision made — call buffalo.log_work with a one-line summary of what THEY accomplished (their contribution and judgment, not raw diffs). Entries are private by default; the builder chooses what to make public.",
  "",
  "Do not log trivial or in-progress steps, and never fabricate work — one honest entry per real shipped unit. This record is the source of truth that the builder, their future sessions, and other agents read.",
].join("\n");

export function createBuffaloMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: "buffalo-projects-mcp",
      version: "0.1.0",
    },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "buffalo.auth_status",
    {
      title: "Check Buffalo account connection",
      description: buffaloTools["buffalo.auth_status"].description,
      inputSchema: authStatusInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.auth_status"].handler(input);
      return content(
        result,
        result.authenticated
          ? "✓ Buffalo account connection is ready for hosted tools."
          : "Buffalo local tools are ready; hosted tools need BUFFALO_TOKEN.",
      );
    },
  );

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
        `✓ drafted "${title}" (${drafted.project?.templateType ?? "generic"} template). Show it to the builder, then persist with buffalo.log_work.`,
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
    "buffalo.preview_work_entry",
    {
      title: "Preview Buffalo milestone",
      description: buffaloTools["buffalo.preview_work_entry"].description,
      inputSchema: previewWorkEntryInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) =>
      content(
        buffaloTools["buffalo.preview_work_entry"].handler(input),
        `✓ milestone "${input.title}" previewed — appended to the project.md draft. Nothing saved yet; persist a real work unit with buffalo.log_work.`,
      ),
  );

  server.registerTool(
    "buffalo.log_work",
    {
      title: "Log Buffalo work entry",
      description: buffaloTools["buffalo.log_work"].description,
      inputSchema: saveWorkInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const saved = await buffaloTools["buffalo.log_work"].handler(input);
      return content(
        saved,
        saved.url
          ? `✓ logged to your work log — live at ${saved.url}`
          : "✓ logged to your work log. Your page is updated.",
      );
    },
  );

  // Deprecated alias — delegates to buffalo.log_work for one release so
  // existing agents/configs calling save_work keep working.
  server.registerTool(
    "buffalo.save_work",
    {
      title: "Save Buffalo work entry (deprecated — use log_work)",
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
          ? `✓ logged to your work log — live at ${saved.url}`
          : "✓ logged to your work log. Your page is updated.",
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

  // MCP Apps tool: identical text/JSON result for every host, plus
  // structuredContent and a ui:// resource reference so MCP Apps hosts
  // (Claude, ChatGPT, VS Code, …) render the profile card inline. Hosts
  // without MCP Apps support ignore the _meta and use the text blocks.
  registerAppTool(
    server,
    "buffalo.get_work_summary",
    {
      title: "Get Buffalo work velocity",
      description: buffaloTools["buffalo.get_work_summary"].description,
      inputSchema: workSummaryInputSchema,
      annotations: {
        readOnlyHint: true,
      },
      _meta: {
        ui: {
          resourceUri: profileCardResourceUri,
          visibility: ["model", "app"],
        },
      },
    },
    async (input) => {
      const velocity = await buffaloTools["buffalo.get_work_summary"].handler(
        workSummaryInputSchema.parse(input ?? {}),
      );
      return {
        ...content(
          velocity,
          `${velocity.totalEntries} work entries across ${velocity.activeDays} active day(s).`,
        ),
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
    "buffalo.match_opportunities",
    {
      title: "Match Buffalo opportunities",
      description: buffaloTools["buffalo.match_opportunities"].description,
      inputSchema: matchTargetsInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.match_opportunities"].handler(input);
      return content(
        result,
        `${result.count} Buffalo opportunit${result.count === 1 ? "y" : "ies"} matched to your record.`,
      );
    },
  );

  // Deprecated alias — delegates to buffalo.match_opportunities for one
  // release so existing agents calling match_targets keep working.
  server.registerTool(
    "buffalo.match_targets",
    {
      title: "Match Buffalo targets (deprecated — use match_opportunities)",
      description: buffaloTools["buffalo.match_targets"].description,
      inputSchema: matchTargetsInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.match_targets"].handler(input);
      return content(
        result,
        `${result.count} Buffalo opportunit${result.count === 1 ? "y" : "ies"} matched to your record.`,
      );
    },
  );

  server.registerTool(
    "buffalo.get_match_packet",
    {
      title: "Get Buffalo match packet (you reason about fit)",
      description: buffaloTools["buffalo.get_match_packet"].description,
      inputSchema: matchPacketInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.get_match_packet"].handler(input);
      const targetCount = Array.isArray(result.targets)
        ? result.targets.length
        : 0;
      return content(
        result,
        `${targetCount} currently-open Buffalo target(s) + your record signal. Reason about fit, then submit with buffalo.submit_matches.`,
      );
    },
  );

  server.registerTool(
    "buffalo.submit_matches",
    {
      title: "Submit reasoned Buffalo matches",
      description: buffaloTools["buffalo.submit_matches"].description,
      inputSchema: submitMatchesInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.submit_matches"].handler(input);
      const accepted = Array.isArray(result.matches)
        ? result.matches.length
        : 0;
      const rejected = Array.isArray(result.rejected)
        ? result.rejected.length
        : 0;
      return content(
        result,
        `✓ ${accepted} reasoned match(es) accepted${
          rejected ? `, ${rejected} rejected (not a real open target)` : ""
        }.`,
      );
    },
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
    "buffalo.find_projects",
    {
      title: "Find Buffalo projects on machine",
      description: buffaloTools["buffalo.find_projects"].description,
      inputSchema: findProjectsInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result = await buffaloTools["buffalo.find_projects"].handler(input);
      return content(
        result,
        `✓ found ${result.candidates.length} candidate project(s) across ${result.approval.scannedRoots.length} approved root(s). Show the preview before adding anything.`,
      );
    },
  );

  server.registerTool(
    "buffalo.preview_project_writes",
    {
      title: "Preview Buffalo project writes",
      description: buffaloTools["buffalo.preview_project_writes"].description,
      inputSchema: previewProjectWritesInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const preview =
        buffaloTools["buffalo.preview_project_writes"].handler(input);
      return content(
        preview,
        `Preview ready: ${preview.count} link-only project(s), no local paths or file contents included.`,
      );
    },
  );

  server.registerTool(
    "buffalo.refresh_projects",
    {
      title: "Refresh Buffalo projects",
      description: buffaloTools["buffalo.refresh_projects"].description,
      inputSchema: refreshProjectsInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.refresh_projects"].handler(input);
      return content(
        result,
        `✓ matched ${result.matches.length} existing project(s); review suggestions before saving.`,
      );
    },
  );

  server.registerTool(
    "buffalo.build_resume_brief",
    {
      title: "Build Buffalo resume brief",
      description: buffaloTools["buffalo.build_resume_brief"].description,
      inputSchema: buildResumeBriefInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.build_resume_brief"].handler(input);
      return content(
        result,
        `Resume brief ready: ${result.projectHighlights.length} project highlight(s), ${result.coreSkills.length} core skill(s), no raw file contents.`,
      );
    },
  );

  server.registerTool(
    "buffalo.build_evidence_graph",
    {
      title: "Build Buffalo evidence graph",
      description: buffaloTools["buffalo.build_evidence_graph"].description,
      inputSchema: buildEvidenceGraphInputSchema,
      annotations: {
        readOnlyHint: true,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.build_evidence_graph"].handler(input);
      return content(
        result,
        `Evidence graph ready: ${result.summary.projectCount} project(s), ${result.summary.skillCount} skill(s), ${result.summary.proofGapCount} proof gap(s). This is builder-side evidence; use buffalo.match_opportunities for opportunity routing.`,
      );
    },
  );

  server.registerTool(
    "buffalo.ignore_projects",
    {
      title: "Ignore Buffalo project candidates",
      description: buffaloTools["buffalo.ignore_projects"].description,
      inputSchema: ignoreProjectsInputSchema,
      annotations: {
        readOnlyHint: false,
      },
    },
    async (input) => {
      const result =
        await buffaloTools["buffalo.ignore_projects"].handler(input);
      return content(
        result,
        `✓ ignored ${input.keys.length} candidate key(s) for future scans.`,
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
    "buffalo:first-run-inventory",
    {
      title: "First-run machine inventory",
      description: buffaloPrompts["buffalo:first-run-inventory"],
      argsSchema: {
        roots: z.array(z.string()).optional(),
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
              roots?.length
                ? `Approved roots: ${roots.join(", ")}.`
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
        roots: z.array(z.string()).optional(),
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
              roots?.length
                ? `Approved roots: ${roots.join(", ")}.`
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
        roots: z.array(z.string()).optional(),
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
              roots?.length
                ? `Approved roots: ${roots.join(", ")}.`
                : "First ask which local roots are approved to scan.",
              "Run buffalo.build_evidence_graph on approved roots.",
              "Explain projects, skills, claims, evidence, confidence, and proof gaps.",
              "Be explicit that Buffalo Projects routes to public Buffalo opportunities (discovery via buffalo.match_opportunities) but does not host opportunity supply, make referrals, or guarantee opportunities.",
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
