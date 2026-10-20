import { createHash } from "node:crypto";
import {
  draftProject,
  suggestEvidence,
  type DraftProjectInput,
  type SuggestEvidenceInput,
} from "@buffalo/core/projects";
import { hostedRequestError } from "@buffalo/core/hosted";
import { scanCodebase } from "@buffalo/scanner";
import { appendMilestoneMarkdown, localDateString } from "@buffalo/projectmd";
import { z } from "zod";

import {
  authStatus,
  hostedFetch,
  hostedProjectRepository,
  hostedReadConfig,
} from "./hosted.js";
import { realScanRoot, redactedRootLabel } from "./security.js";
import {
  addProjectsInputSchema,
  agentTaskDecideInputSchema,
  agentTaskListInputSchema,
  agentTaskRequestInputSchema,
  authStatusInputSchema,
  buildEvidenceGraphInputSchema,
  buildResumeBriefInputSchema,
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
  projectReferenceSchema,
  projectStatusInputSchema,
  refreshProjectsInputSchema,
  requestVouchInputSchema,
  saveWorkInputSchema,
  scanRepoInputSchema,
  updateProjectInputSchema,
  workSummaryInputSchema,
} from "./schemas.js";
import {
  findMachineProjects,
  projectWritePreview,
  readRemoteIgnoreKeys,
} from "./discovery.js";
import { buildResumeBrief } from "./discoveryBrief.js";
import { buildEvidenceGraph } from "./discoveryEvidence.js";
import { refreshProjectSuggestions } from "./discoveryRefresh.js";
import {
  projectStatusResponseSchema,
  teamStatusResponseSchema,
} from "./status.js";
import {
  fetchVelocityBuilder,
  stableWorkOperationId,
  summarizeVelocity,
  type VelocityWorkEntry,
} from "./work.js";

interface LogWorkResponse {
  entry: unknown;
  handle?: string | null;
}

interface WorkEntriesResponse {
  entries: VelocityWorkEntry[];
  nextCursor?: string | null;
}

const workEntriesResponseSchema = z.object({
  entries: z.array(z.record(z.string(), z.unknown())),
  nextCursor: z.string().nullable().optional(),
});

async function readWorkPage(input: {
  limit: number;
  projectId?: string;
  source?: string;
  cursor?: string;
}): Promise<WorkEntriesResponse> {
  const params = new URLSearchParams({ own: "1", limit: String(input.limit) });
  if (input.projectId) params.set("projectId", input.projectId);
  if (input.source) params.set("source", input.source);
  if (input.cursor) params.set("cursor", input.cursor);
  const response = await hostedFetch(
    `/api/builder/work-entries?${params.toString()}`,
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(
      response,
      "read your work entries",
      detail || undefined,
    );
  }
  return workEntriesResponseSchema.parse(await response.json());
}

interface VouchTokenResponse {
  token: string;
  url: string;
  expiresAt: string;
}

interface IgnoreKeysResponse {
  keys: string[];
}

interface CreatedProjectResponse {
  project: { id: string };
}

interface ProjectUpdateBody {
  description?: string;
  primarySkills?: string[];
  currentAsk?: string;
  proofStatements?: string[];
  githubRepoUrl?: string;
  evidenceBindings?: { customUrls: string[] };
}

interface UpdatedProjectResponse {
  project: unknown;
}

// Project model responses. Only the fields the MCP tools act on are pinned;
// everything else passes through to the agent unchanged.
const projectContextSchema = z.looseObject({
  reference: projectReferenceSchema,
});

const projectBriefResponseSchema = z.looseObject({
  text: z.string(),
  context: projectContextSchema,
});

const projectModelResponseSchema = z.looseObject({
  context: projectContextSchema,
  model: z.looseObject({ revision: z.number().int().min(0) }),
});

const projectFocusResponseSchema = z.looseObject({
  sessions: z.array(z.looseObject({ sessionId: z.string() })),
  overlaps: z.array(
    z.looseObject({ sessionIds: z.array(z.string()), path: z.string() }),
  ),
});

const agentTaskSchema = z.looseObject({
  id: z.string(),
  status: z.string(),
  revision: z.number().int().min(0),
});

const agentTasksResponseSchema = z.object({ tasks: z.array(agentTaskSchema) });
const agentTaskResponseSchema = z.object({ task: agentTaskSchema });

const projectConnectionsResponseSchema = z.object({
  connections: z.array(
    z.looseObject({
      id: z.string(),
      builderId: z.string(),
      runner: z.string(),
      label: z.string(),
      repos: z.array(z.string()),
    }),
  ),
});

/**
 * One hosted JSON call. Bodies go through JSON.stringify, which drops
 * undefined fields, so optional inputs are omitted rather than sent as null.
 * Errors carry the server's detail so the agent can say
 * exactly why a write was refused (wrong revision, read-only access, rule).
 */
async function hostedJson<Result extends z.ZodType>(
  path: string,
  action: string,
  schema: Result,
  postBody?: string,
): Promise<z.output<Result>> {
  const response = await hostedFetch(
    path,
    postBody === undefined
      ? {}
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: postBody,
        },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw hostedRequestError(response, action, detail || undefined);
  }
  return schema.parse(await response.json());
}

function projectQuery(projectId: string, sessionId?: string) {
  const params = new URLSearchParams({ projectId });
  if (sessionId) params.set("sessionId", sessionId);
  return params.toString();
}

function readProjectModel(projectId: string) {
  return hostedJson(
    `/api/project-model?${projectQuery(projectId)}`,
    "read the Project model",
    projectModelResponseSchema,
  );
}

const OWNER_RULE =
  "Sending, publishing, and money actions require the Project owner: this tool never sends messages, publishes, or spends on the owner's behalf.";

export const buffaloTools = {
  "buffalo.auth_status": {
    description:
      "Check whether Buffalo MCP has a connected Builder account for owner-authorized Project and WorkEntry reads and writes, and return setup instructions without exposing credentials to model input.",
    handler: (input: z.infer<typeof authStatusInputSchema>) =>
      authStatus(input),
  },
  "buffalo.draft_project": {
    description:
      "Create a structured Buffalo Project draft from a conversational description and optional context. The draft is not a persisted Project or WorkEntry.",
    handler: (input: DraftProjectInput) => draftProject(input),
  },
  "buffalo.suggest_evidence": {
    description:
      "Suggest inspectable evidence from agent context without attaching or publishing anything.",
    handler: (input: SuggestEvidenceInput) => suggestEvidence(input),
  },
  "buffalo.preview_work_entry": {
    description:
      "Preview only — returns project.md with a dated work entry appended so the builder can review the edit. Nothing is saved. To persist a real shipped unit of work to the record, use buffalo.log_work.",
    handler: (input: z.infer<typeof previewWorkEntryInputSchema>) => ({
      markdown: appendMilestoneMarkdown(input.markdown, {
        title: input.title,
        note: input.note,
        date: input.date ?? localDateString(),
      }),
    }),
  },
  "buffalo.log_work": {
    description:
      "Log a real shipped unit of work as a WorkEntry in the Builder's Buffalo record — a feature merged, bug fixed, release cut, document, or decision. Pass a one-line summary of what the Builder accomplished (their contribution, not raw diffs). WorkEntries are private by default and may be attached to one authorized Project. Visibility 'project' shares the entry with that Project's members only and never makes it public; a collaborator may attach only 'project' or 'private' entries. Idempotent (safe to retry). Do not log trivial or in-progress steps. Requires a server-configured Buffalo account connection.",
    handler: async (input: z.infer<typeof saveWorkInputSchema>) => {
      const { baseUrl } = hostedReadConfig();
      const response = await hostedFetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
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
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "save your work entry",
          detail || undefined,
        );
      }
      const data: LogWorkResponse = await response.json();
      const host = baseUrl.replace(/\/+$/g, "");
      return {
        entry: data.entry,
        handle: data.handle ?? null,
        url: data.handle ? `${host}/b/${data.handle}` : null,
      };
    },
  },
  "buffalo.list_work": {
    description:
      "Read the Builder's recent private WorkEntries. Call this at the start of a session to build on their reported history instead of starting cold. A WorkEntry records activity; it does not prove an external Result.",
    handler: async (input: z.infer<typeof listWorkInputSchema>) => {
      const page = await readWorkPage({ ...input, limit: input.limit ?? 50 });
      return {
        entries: page.entries,
        count: page.entries.length,
        nextCursor: page.nextCursor ?? null,
      };
    },
  },
  "buffalo.get_work_summary": {
    description:
      "Summarize recent work by source, active day, and latest entries from the authenticated builder's work log. In hosts that support MCP Apps, the result also renders as an inline Buffalo Projects profile card.",
    handler: async (input: z.infer<typeof workSummaryInputSchema>) => {
      const [entries, builder] = await Promise.all([
        (async () => {
          const entries: VelocityWorkEntry[] = [];
          let cursor: string | null | undefined;
          while (cursor !== null) {
            const page = await readWorkPage({
              projectId: input.projectId,
              limit: 100,
              cursor: cursor ?? undefined,
            });
            entries.push(...page.entries);
            cursor =
              page.nextCursor && page.nextCursor !== cursor
                ? page.nextCursor
                : null;
          }
          return entries;
        })(),
        fetchVelocityBuilder(),
      ]);
      const summary = summarizeVelocity(entries, input.days ?? 30);
      return builder ? { ...summary, builder } : summary;
    },
  },
  "buffalo.request_vouch": {
    description:
      "Create a vouch request link for the authenticated builder or a specific project. Use after meaningful work is logged and the builder wants external validation.",
    handler: async (input: z.infer<typeof requestVouchInputSchema>) => {
      const response = await hostedFetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          projectId: input.projectId,
          note: input.note,
          expiresInDays: input.expiresInDays,
        }),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "create the vouch link",
          detail || undefined,
        );
      }
      const result: VouchTokenResponse = await response.json();
      return result;
    },
  },
  "buffalo.list_projects": {
    description:
      "Read the connected Builder's authorized Projects from the hosted API. Requires a server-configured Buffalo account connection.",
    handler: async (_input: z.infer<typeof hostedReadInputSchema>) => ({
      projects: await hostedProjectRepository().list(),
    }),
  },
  "buffalo.get_project": {
    description:
      "Read one Project by ID through the connected Builder's existing authority. Requires a server-configured Buffalo account connection.",
    handler: async (input: z.infer<typeof getProjectInputSchema>) => ({
      project: await hostedProjectRepository().get(input.projectId),
    }),
  },
  "buffalo.scan_repo": {
    description:
      "Scan one explicitly approved local codebase and propose the distinct projects worth adding to the builder's Buffalo page. Read-only. Detects coherent efforts; does NOT judge quality. Provide cwd or configure BUFFALO_SCAN_CWD; the server working directory is never used implicitly. Sensitive or filesystem-root paths are rejected.",
    handler: async (input: z.infer<typeof scanRepoInputSchema>) => {
      const requestedCwd = input.cwd ?? process.env["BUFFALO_SCAN_CWD"];
      if (!requestedCwd) {
        throw new Error(
          "buffalo.scan_repo requires an explicit cwd or BUFFALO_SCAN_CWD approved root; it will not scan the MCP server working directory implicitly.",
        );
      }
      const scanRoot = realScanRoot(requestedCwd);
      if (scanRoot.error) {
        throw new Error(
          `Cannot scan ${redactedRootLabel(scanRoot.path)}: ${scanRoot.error}`,
        );
      }
      const cwd = scanRoot.path;
      let existingRepoUrls: string[] = [];
      let existingTitles: string[] = [];
      const remoteIgnoreKeys = await readRemoteIgnoreKeys();
      try {
        const projects = await hostedProjectRepository().list();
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
        ignoreKeys: [
          ...new Set([...(input.ignoreKeys ?? []), ...remoteIgnoreKeys]),
        ],
      });
    },
  },
  "buffalo.find_projects": {
    description:
      "Scan approved local roots for project-like repos/folders, dedupe against the builder's Buffalo account, apply the remote never-list, and return a redacted preview. Read-only; do not call buffalo.add_projects until the builder approves specific candidates.",
    handler: (input: z.infer<typeof findProjectsInputSchema>) =>
      findMachineProjects(input),
  },
  "buffalo.preview_project_writes": {
    description:
      "Show exactly what project fields would be sent to Buffalo before calling buffalo.add_projects. Redacts local filesystem paths and confirms file contents/secrets are not sent.",
    handler: (input: z.infer<typeof previewProjectWritesInputSchema>) =>
      projectWritePreview(input.projects),
  },
  "buffalo.refresh_projects": {
    description:
      "Read hosted projects, rescan approved local roots, and propose project updates or private work entries. Read-only; review with the builder before saving updates.",
    handler: (input: z.infer<typeof refreshProjectsInputSchema>) =>
      refreshProjectSuggestions(input),
  },
  "buffalo.build_resume_brief": {
    description:
      "Build a resume-quality builder brief from approved local project metadata and git/package signals. Read-only. Returns synthesized summaries and bullets, not raw source file contents.",
    handler: (input: z.infer<typeof buildResumeBriefInputSchema>) =>
      buildResumeBrief(input),
  },
  "buffalo.build_evidence_graph": {
    description:
      "Build the Builder-side evidence graph from approved local metadata: Projects, skills, claims, evidence, confidence, and proof gaps. Read-only; it does not infer access to Jobs, Events, funding, or other source-owned paths.",
    handler: (input: z.infer<typeof buildEvidenceGraphInputSchema>) =>
      buildEvidenceGraph(input),
  },
  "buffalo.ignore_projects": {
    description:
      "Add candidate source keys to the builder's remote never-list so they do not reappear in future MCP or CLI scans. Requires a server-configured Buffalo account connection.",
    handler: async (input: z.infer<typeof ignoreProjectsInputSchema>) => {
      const response = await hostedFetch("/api/builder/me/scan-ignore", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ keys: input.keys }),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "update your ignored project keys",
          detail || undefined,
        );
      }
      const result: IgnoreKeysResponse = await response.json();
      return result;
    },
  },
  "buffalo.add_projects": {
    description:
      "Persist chosen scan candidates as link-only Buffalo projects (publishing stays explicit). Accepts free-form title/description so the co-pilot can refine the scan output. Returns new project IDs and the workspace URL to finish + publish each. Requires a server-configured Buffalo account connection.",
    handler: async (input: z.infer<typeof addProjectsInputSchema>) => {
      const { baseUrl } = hostedReadConfig();
      const host = baseUrl.replace(/\/+$/g, "");
      const created: { title: string; projectId: string; url: string }[] = [];
      const failed: { title: string; error: string }[] = [];
      for (const [index, project] of input.projects.entries()) {
        const operationId = `mcp:${createHash("sha256")
          .update(JSON.stringify([index, project]))
          .digest("hex")}`;
        try {
          const response = await hostedFetch("/api/builder/projects", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "Idempotency-Key": operationId,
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
            throw hostedRequestError(
              response,
              `create "${project.title}"`,
              detail || undefined,
            );
          }
          const data: CreatedProjectResponse = await response.json();
          created.push({
            title: project.title,
            projectId: data.project.id,
            url: `${host}/app/${data.project.id}`,
          });
        } catch (error) {
          failed.push({
            title: project.title,
            error:
              error instanceof Error
                ? error.message
                : "Could not create project.",
          });
        }
      }
      return { created, failed };
    },
  },
  "buffalo.update_project": {
    description:
      "Add builder-provided detail to an existing Buffalo project — description, skills, current ask, proof statements, evidence links, repo URL. Nothing is scored or gated. Requires a server-configured Buffalo account connection.",
    handler: async (input: z.infer<typeof updateProjectInputSchema>) => {
      const body: ProjectUpdateBody = {};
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
      const response = await hostedFetch(
        `/api/builder/projects/${encodeURIComponent(input.projectId)}`,
        {
          method: "PUT",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "update the project",
          detail || undefined,
        );
      }
      const result: UpdatedProjectResponse = await response.json();
      return result;
    },
  },
  "buffalo.project_brief": {
    description: `Read the start-of-session brief for one Project by projectId: the owners' ambition, goals with current vs target numbers, parts and their gaps, open next moves, who else is working on it right now, and open agent tasks. Returns the rendered text plus the structured model. Read-only. Call this before working on a Project. ${OWNER_RULE}`,
    handler: (input: z.infer<typeof projectBriefInputSchema>) =>
      hostedJson(
        `/api/project-model/brief?${projectQuery(input.projectId, input.sessionId)}`,
        "read the Project brief",
        projectBriefResponseSchema,
      ),
  },
  "buffalo.project_status": {
    description: `Read where one shared Project is at, by projectId: what is waiting on you, what is blocked and on what, what others are waiting on, work in progress (moves, their assignees, agent sessions), what shipped in the last 14 days, and each member's role. Works for owners, co-owners and collaborators with their own Buffalo key. Read-only. Keep it current with buffalo.project_model_change (assignMove, setMoveBlocked) and buffalo.log_work (visibility "project"). ${OWNER_RULE}`,
    handler: async (input: z.infer<typeof projectStatusInputSchema>) =>
      (
        await hostedJson(
          `/api/projects/${encodeURIComponent(input.projectId)}/status`,
          "read the Project status",
          projectStatusResponseSchema,
        )
      ).status,
  },
  "buffalo.projects_status": {
    description: `Read the status of every Project the connected Builder is a member of (owner, co-owner or collaborator), ordered by what waits on them first, then blocked work, then moves assigned to them. Each Project carries the same fields as buffalo.project_status. Read-only; at most 30 Projects, with a count of any left out. ${OWNER_RULE}`,
    handler: (_input: z.infer<typeof hostedReadInputSchema>) =>
      hostedJson(
        "/api/projects/status",
        "read your Projects' status",
        teamStatusResponseSchema,
      ),
  },
  "buffalo.project_model_read": {
    description: `Read one Project's model by projectId: ambition, goals, parts, next moves, its revision number, and whether you have edit or read access. Read-only. ${OWNER_RULE}`,
    handler: (input: z.infer<typeof projectModelReadInputSchema>) =>
      readProjectModel(input.projectId),
  },
  "buffalo.project_model_change": {
    description: `Change one Project's model by projectId with a list of changes: setGoal, observeGoal, removeGoal, setPart, removePart, proposeMove, closeMove, setAmbition, assignMove (give an open move to a Project member, or null), setMoveBlocked (blockedOn: short reason or null; waitingOn: {builderId} of a member, {label} for an outside party, or null). Reads the current revision itself and retries once if someone else changed the model first. Owners can make any change; a collaborator with read access can only proposeMove, or setMoveBlocked on a move assigned to them. Changes the shared model the owners see, so make changes the Builder asked for or agreed to. ${OWNER_RULE}`,
    handler: async (input: z.infer<typeof projectModelChangeInputSchema>) => {
      for (let attempt = 1; ; attempt += 1) {
        const current = await readProjectModel(input.projectId);
        const response = await hostedFetch("/api/project-model", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            project: current.context.reference,
            expectedRevision: current.model.revision,
            changes: input.changes,
          }),
        });
        if (response.status === 409 && attempt < 2) {
          continue;
        }
        if (!response.ok) {
          const detail = await response.text().catch(() => "");
          throw hostedRequestError(
            response,
            "change the Project model",
            detail || undefined,
          );
        }
        return {
          ...projectModelResponseSchema.parse(await response.json()),
          attempts: attempt,
        };
      }
    },
  },
  "buffalo.project_focus": {
    description: `Report what this agent session is working on in one Project (summary, file paths, part, goals) so the owners and other agents can see it. Returns every active session on the Project and any file paths two sessions are both touching. Call at session start and when focus changes. ${OWNER_RULE}`,
    handler: async (input: z.infer<typeof projectFocusInputSchema>) => {
      const { context } = await readProjectModel(input.projectId);
      return hostedJson(
        "/api/project-model/focus",
        "report this session's focus",
        projectFocusResponseSchema,
        JSON.stringify({
          project: context.reference,
          focus: {
            sessionId: input.sessionId,
            agent: input.agent,
            summary: input.summary,
            paths: input.paths ?? [],
            partId: input.partId,
            goalIds: input.goalIds ?? [],
          },
        }),
      );
    },
  },
  "buffalo.agent_task_list": {
    description: `List the agent tasks on one Project by projectId, with each task's status (proposed, started, returned, accepted, rejected, failed, cancelled) and revision. Read-only. ${OWNER_RULE}`,
    handler: (input: z.infer<typeof agentTaskListInputSchema>) =>
      hostedJson(
        `/api/agent-tasks?${projectQuery(input.projectId)}`,
        "list the Project's agent tasks",
        agentTasksResponseSchema,
      ),
  },
  "buffalo.agent_task_request": {
    description: `Propose sending one open next move on a Project to an owner's connected cloud agent (by connectionId and owner/name repo). This only creates a proposed task: nothing runs until the owner who connected that agent starts it. ${OWNER_RULE}`,
    handler: async (input: z.infer<typeof agentTaskRequestInputSchema>) => {
      const { context } = await readProjectModel(input.projectId);
      const { connections } = await hostedJson(
        `/api/agent-connections/project?${projectQuery(input.projectId)}`,
        "list the Project's agent connections",
        projectConnectionsResponseSchema,
      );
      const connection = connections.find(
        (candidate) => candidate.id === input.connectionId,
      );
      if (!connection) {
        throw new Error(
          `No agent connection ${input.connectionId} on this Project. Available: ${
            connections
              .map((candidate) => `${candidate.id} (${candidate.label})`)
              .join(", ") || "none — an owner connects one in Buffalo settings"
          }.`,
        );
      }
      return hostedJson(
        "/api/agent-tasks",
        "request the agent task",
        agentTaskResponseSchema,
        JSON.stringify({
          project: context.reference,
          moveId: input.moveId,
          connectionOwnerId: connection.builderId,
          connectionId: connection.id,
          repo: input.repo,
          note: input.note,
        }),
      );
    },
  },
  "buffalo.agent_task_decide": {
    description: `Move one agent task on a Project forward: start, cancel, accept, reject, or returned (with the artifactUrl of the agent's result, such as a pull request). Starting runs a cloud agent on the connecting owner's account, and accepting marks the result as taken, so only do either when that owner asked for it. Reads the task's revision itself when expectedRevision is omitted. ${OWNER_RULE}`,
    handler: async (input: z.infer<typeof agentTaskDecideInputSchema>) => {
      const { context } = await readProjectModel(input.projectId);
      let expectedRevision = input.expectedRevision;
      if (expectedRevision === undefined) {
        const { tasks } = await hostedJson(
          `/api/agent-tasks?${projectQuery(input.projectId)}`,
          "read the agent task",
          agentTasksResponseSchema,
        );
        const task = tasks.find((candidate) => candidate.id === input.taskId);
        if (!task) {
          throw new Error(`No agent task ${input.taskId} on this Project.`);
        }
        expectedRevision = task.revision;
      }
      const base = {
        project: context.reference,
        taskId: input.taskId,
        expectedRevision,
      };
      let body: string;
      if (input.decision === "returned") {
        if (!input.artifactUrl) {
          throw new Error(
            "A returned decision needs artifactUrl: the public link to the agent's result.",
          );
        }
        body = JSON.stringify({
          ...base,
          decision: "returned",
          artifactUrl: input.artifactUrl,
          summary: input.summary,
        });
      } else {
        body = JSON.stringify({
          ...base,
          decision: input.decision,
          note: input.note,
        });
      }
      return hostedJson(
        "/api/agent-tasks/decide",
        `${input.decision} the agent task`,
        agentTaskResponseSchema,
        body,
      );
    },
  },
} as const;
