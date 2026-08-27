import {
  draftProject,
  hostedRequestError,
  suggestEvidence,
  type DraftProjectInput,
  type SuggestEvidenceInput,
} from "@buffalo/core";
import { scanCodebase } from "@buffalo/scanner";
import { appendMilestoneMarkdown } from "@buffalo/projectmd";
import { z } from "zod";

import { localDateString } from "./format.js";
import {
  authStatus,
  hostedProjectRepository,
  hostedReadConfig,
} from "./hosted.js";
import { realScanRoot, redactedRootLabel } from "./security.js";
import {
  addProjectsInputSchema,
  authStatusInputSchema,
  buildEvidenceGraphInputSchema,
  buildResumeBriefInputSchema,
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
  updateProjectInputSchema,
  workSummaryInputSchema,
} from "./schemas.js";
import {
  buildEvidenceGraph,
  buildResumeBrief,
  findMachineProjects,
  projectWritePreview,
  readRemoteIgnoreKeys,
  refreshProjectSuggestions,
} from "./discovery.js";
import {
  fetchAgentMatchPacket,
  fetchTargets,
  fetchVelocityBuilder,
  stableWorkOperationId,
  sourceBucket,
  submitAgentMatches,
  summarizeVelocity,
} from "./work.js";

export const buffaloTools = {
  "buffalo.auth_status": {
    description:
      "Check whether Buffalo MCP has a connected builder account for hosted reads/writes, return setup instructions, and state the current capability boundary: routing/matching against a public Buffalo opportunity corpus exists (buffalo.match_opportunities), but there is no seeded marketplace, hosted supply, referrals, or guaranteed opportunities.",
    handler: (input: z.infer<typeof authStatusInputSchema>) =>
      authStatus(input),
  },
  "buffalo.draft_project": {
    description:
      "Create a structured Buffalo project draft from a conversational description and optional context.",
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
      "Log a real shipped unit of work to the builder's Buffalo record as it happens — a feature merged, bug fixed, release cut, doc or decision made. Pass a one-line summary of what the BUILDER accomplished (their contribution, not raw diffs). Entries are private by default. Idempotent (safe to retry). Do not log trivial or in-progress steps. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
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
        throw hostedRequestError(
          response,
          "save your work entry",
          detail || undefined,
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
  /**
   * @deprecated Use buffalo.log_work. `log` is the canonical persist verb
   * (the CLI ships `buffalo log`). This thin alias delegates to log_work for
   * one release so existing agents/configs calling save_work don't break.
   */
  "buffalo.save_work": {
    description:
      "Deprecated alias of buffalo.log_work — use buffalo.log_work. Logs a real shipped unit of work to the builder's Buffalo record. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof saveWorkInputSchema>) =>
      buffaloTools["buffalo.log_work"].handler(input),
  },
  "buffalo.list_work": {
    description:
      "Read the builder's recent work log — your memory of what they've already shipped. Call this at the START of a session to build on their real history (and to recall whether they've solved something before) instead of starting cold.",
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
        throw hostedRequestError(
          response,
          "read your work entries",
          detail || undefined,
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
  "buffalo.get_work_summary": {
    description:
      "Summarize recent work by source, active day, and latest entries from the authenticated builder's work log. In hosts that support MCP Apps, the result also renders as an inline Buffalo Projects profile card.",
    handler: async (input: z.infer<typeof workSummaryInputSchema>) => {
      const [listed, builder] = await Promise.all([
        buffaloTools["buffalo.list_work"].handler({
          ...input,
          limit: 100,
        }),
        fetchVelocityBuilder(input),
      ]);
      const summary = summarizeVelocity(
        listed.entries as Array<Record<string, unknown>>,
        input.days ?? 30,
      );
      return builder ? { ...summary, builder } : summary;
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
        throw hostedRequestError(
          response,
          "create the vouch link",
          detail || undefined,
        );
      }
      return (await response.json()) as {
        token: string;
        url: string;
        expiresAt: string;
      };
    },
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
  "buffalo.match_opportunities": {
    description:
      "Route the connected builder to the Buffalo opportunities and events that fit their record, using the in-app keyword FALLBACK matcher. This is the single opportunity-listing verb: it returns the full ranked corpus — grants, programs, hackathons, fellowships, and recurring rooms — with the reasons each fits and any gap to its own stated bar (never a quality score of the builder). For RICHER reasoning, call buffalo.get_match_packet and reason about fit yourself, then submit your matches with buffalo.submit_matches. Optionally narrow with tags, stage, or geography. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof matchTargetsInputSchema>) => {
      const matches = await fetchTargets(input);
      return { matches, count: matches.length };
    },
  },
  /**
   * @deprecated Use buffalo.match_opportunities. "target" is retired from the
   * verb surface (ubiquitous-language: "opportunity" is canonical). This thin
   * alias delegates for one release so existing agents calling match_targets
   * don't break. The redundant list_opportunities verb was folded in here —
   * match_opportunities is now the one opportunity-listing verb.
   */
  "buffalo.match_targets": {
    description:
      "Deprecated alias of buffalo.match_opportunities — use buffalo.match_opportunities. Routes the connected builder to fitting Buffalo opportunities and events. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof matchTargetsInputSchema>) =>
      buffaloTools["buffalo.match_opportunities"].handler(input),
  },
  "buffalo.get_match_packet": {
    description:
      "YOU are the builder's matcher. Read the rich reasoning packet — the builder's own record signal (tags, stage, geography, recent shipped work) plus every currently-OPEN Buffalo target with freshness (lastVerified, effective status) and its why-axes (domain / stage / geography / timing). Reason about which targets genuinely fit THIS builder and why, beyond tag overlap. Only the listed targets exist and all are verified-open — never invent an opportunity, deadline, or eligibility, and never present a closed target as open. After reasoning, submit your picks with buffalo.submit_matches. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof matchPacketInputSchema>) =>
      fetchAgentMatchPacket(input),
  },
  "buffalo.submit_matches": {
    description:
      "Submit your reasoned matches (after buffalo.get_match_packet) so they surface in the builder's in-app Route inbox as agent-reasoned — richer than the keyword fallback. Each assessment is { opportunityId, why[], fit?, caveat? }. The server validates every opportunityId against the verified-open corpus: a fabricated or closed id is rejected, never surfaced. Stateless + idempotent. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof submitMatchesInputSchema>) =>
      submitAgentMatches(input),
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
      const remoteIgnoreKeys = await readRemoteIgnoreKeys(input);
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
      "Build the builder-side evidence graph from approved local metadata: projects, skills, claims, evidence, confidence, and proof gaps. Read-only builder-side evidence; opportunity routing lives in buffalo.match_opportunities, not in this graph.",
    handler: (input: z.infer<typeof buildEvidenceGraphInputSchema>) =>
      buildEvidenceGraph(input),
  },
  "buffalo.ignore_projects": {
    description:
      "Add candidate source keys to the builder's remote never-list so they do not reappear in future MCP or CLI scans. Requires token/baseUrl or BUFFALO_TOKEN/BUFFALO_BASE_URL.",
    handler: async (input: z.infer<typeof ignoreProjectsInputSchema>) => {
      const { baseUrl, token } = hostedReadConfig(input);
      const response = await fetch(
        `${baseUrl.replace(/\/+$/g, "")}/api/builder/me/scan-ignore`,
        {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ keys: input.keys }),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw hostedRequestError(
          response,
          "update your ignored project keys",
          detail || undefined,
        );
      }
      return (await response.json()) as { keys: string[] };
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
          throw hostedRequestError(
            response,
            `create "${project.title}"`,
            detail || undefined,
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
        throw hostedRequestError(
          response,
          "update the project",
          detail || undefined,
        );
      }
      return (await response.json()) as { project: unknown };
    },
  },
} as const;
