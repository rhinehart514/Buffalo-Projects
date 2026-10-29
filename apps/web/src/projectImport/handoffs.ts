// A handoff: one piece of work from the grid, written so any agent can do it.
// The builder's own agent (Claude Code through `buffalo work`, OpenClaw,
// Claudia, a webhook) picks it up, does it on the builder's machine or
// account, and reports back. Buffalo Projects writes the brief and keeps the
// result; it never runs the agent.

import { z } from "zod";

import type { ImportedProject } from "./github";
import {
  ANALYSES,
  type AnalysisKey,
  analysisKeys,
  projectCheckSchema,
} from "./model";

export const handoffKindSchema = z.enum(["fix", "check"]);
export type HandoffKind = z.infer<typeof handoffKindSchema>;

export const handoffStatusSchema = z.enum([
  "queued",
  "claimed",
  "done",
  "failed",
  "cancelled",
]);
export type HandoffStatus = z.infer<typeof handoffStatusSchema>;

export interface Handoff {
  id: string;
  repo: string;
  kind: HandoffKind;
  analysis?: AnalysisKey;
  title: string;
  /** Markdown an agent can follow without any other context. */
  brief: string;
  status: HandoffStatus;
  createdAt: string;
  /** Who picked it up: "cli:<host>" or a connected agent's name. */
  claimedBy?: string;
  claimedAt?: string;
  result?: { summary: string; url?: string; finishedAt: string };
}

export const createHandoffSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  kind: handoffKindSchema,
  analysis: z.enum(analysisKeys).optional(),
  /** The problem as the grid saw it, e.g. a needs-you line. */
  problem: z.string().trim().max(400).optional(),
});

export type CreateHandoffRequest = z.infer<typeof createHandoffSchema>;

export const claimSchema = z.object({
  agent: z.string().trim().min(1).max(60),
});

export const resultSchema = z.object({
  status: z.enum(["done", "failed"]),
  summary: z.string().trim().min(1).max(4000),
  url: z.string().url().max(500).optional(),
  /** A check run can report its cell in the same call. */
  checks: z.array(projectCheckSchema).max(6).optional(),
});

const ANALYSIS_ASK: Record<AnalysisKey, string> = {
  rivals:
    "Find the direct competitors and substitutes, what they charge, and the gap this project can own.",
  buyers:
    "Simulate 20 likely buyers with different needs and budgets. Report the share who would buy, by segment, and why the rest pass.",
  pricing:
    "Recommend a price and packaging from the buyers, rivals and costs you can find. Say what to keep and what to change.",
  economics:
    "Work out what one sale earns after direct costs, the break-even point and the cash needed. Every number must trace to an input.",
  board:
    "Act as a three-person board (offers, monopoly, product). Each scores the idea 1-10 and votes fund, fund if, or pass, with the condition.",
  smoke:
    "Walk the main journeys on the live site as a new visitor. Report anything broken, confusing or missing.",
};

export function handoffTitle(
  kind: HandoffKind,
  name: string,
  analysis?: AnalysisKey,
): string {
  if (kind === "check" && analysis) {
    return `Run the ${ANALYSES.find((a) => a.key === analysis)?.label.toLowerCase()} check on ${name}`;
  }
  return `Fix ${name}`;
}

/** The brief an agent reads. Plain markdown; nothing here needs Buffalo Projects to make sense. */
export function handoffBrief(input: {
  project: ImportedProject;
  kind: HandoffKind;
  analysis?: AnalysisKey | undefined;
  problem?: string | undefined;
  reportUrl: string;
}): string {
  const { project, kind, analysis } = input;
  const facts = [
    `- Repository: https://github.com/${project.fullName}`,
    project.liveUrl
      ? `- Live at: ${project.liveUrl} (answered ${project.liveStatus ?? "nothing"} when checked)`
      : "- No public address found",
    project.deployHistory.length
      ? `- Last ${project.deployHistory.length} production deploys, newest first: ${project.deployHistory.join(" ")} (s ok, f failed)`
      : null,
    project.lastCommit
      ? `- Latest commit: ${project.lastCommit.sha} "${project.lastCommit.message}"`
      : null,
    ...project.findings.map((finding) => `- Finding: ${finding}`),
  ].filter(Boolean);

  const job =
    kind === "fix"
      ? [
          "## The job",
          input.problem ??
            project.findings[0] ??
            "Something on this project needs attention; start from the findings below.",
          "",
          "Find the cause, fix it on a new branch, and open a draft pull request. Explain the cause in the PR description.",
          "",
          "## Done when",
          "- A draft PR exists with the fix, or you explain why it can't be fixed from the code.",
          project.liveUrl
            ? `- After a deploy, ${project.liveUrl} would answer 200 and the production deploy would pass.`
            : "",
        ]
      : [
          "## The job",
          ANALYSIS_ASK[analysis ?? "smoke"],
          "",
          "Use the repository, the live site and public sources. Mark anything simulated as simulated. Don't invent numbers.",
          "",
          "## Done when",
          '- You can state a verdict in a few words (e.g. "50% buy", "Fund if"), a short detail, and your sources.',
        ];

  return [
    `# ${handoffTitle(kind, project.name, analysis)}`,
    "",
    ...job,
    "",
    "## What you know",
    ...facts,
    "",
    "## Limits",
    "- Open a draft pull request at most. Never merge, deploy, publish, send messages, spend money or touch production data.",
    "- Work only in this repository.",
    "",
    "## Report back",
    `POST ${input.reportUrl} with Authorization: Bearer $BUFFALO_API_KEY and JSON:`,
    kind === "check"
      ? `{"status":"done","summary":"…","checks":[{"repo":"${project.fullName}","analysis":"${analysis}","verdict":"…","tone":"yes|if|no","detail":"…","source":"…","simulated":true,"runAt":"<ISO time>","runBy":"<your agent>"}]}`
      : `{"status":"done","summary":"what you found and changed","url":"<draft PR URL>"}`,
    'If you couldn\'t finish, send status "failed" and say why.',
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/** The agents people asked to connect. All of them use the same two doors: pull over HTTP, or a webhook. */
export const PERSONAL_AGENTS = [
  { key: "claude-code", label: "Claude Code", door: "cli" },
  { key: "claudia", label: "Claudia", door: "http" },
  { key: "openclaw", label: "OpenClaw", door: "http" },
  { key: "openbot", label: "OpenBot", door: "http" },
  { key: "dots", label: "Dots", door: "http" },
  { key: "claude-duet", label: "Claude Duet", door: "http" },
  { key: "other", label: "Another agent", door: "http" },
] as const;

export type PersonalAgentKey = (typeof PERSONAL_AGENTS)[number]["key"];
export const personalAgentKeys = PERSONAL_AGENTS.map((agent) => agent.key) as [
  PersonalAgentKey,
  ...PersonalAgentKey[],
];

export const connectAgentSchema = z.object({
  agent: z.enum(personalAgentKeys),
  /** Optional: where to POST each new handoff. https only, public hosts only. */
  webhookUrl: z.string().url().max(500).optional(),
});

export type ConnectAgentRequest = z.infer<typeof connectAgentSchema>;

export interface PersonalAgent {
  id: string;
  agent: PersonalAgentKey;
  label: string;
  webhookUrl?: string;
  createdAt: string;
  lastSeenAt?: string;
}

/** Refuse webhook targets that could reach our own network. */
export function isSafeWebhookUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return false;
  }
  if (/^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[")) {
    return false;
  }
  return host.includes(".");
}

/** What a person pastes into their agent so it knows how to take work from Buffalo Projects. */
export function agentSetupPrompt(input: {
  siteUrl: string;
  label: string;
}): string {
  const base = input.siteUrl.replace(/\/+$/, "");
  return [
    `You can take work from my Buffalo Projects grid (${base}/app/import).`,
    "",
    "My API key is in the environment as BUFFALO_API_KEY (create it at " +
      `${base}/app/settings` +
      "). Send it as `Authorization: Bearer $BUFFALO_API_KEY`.",
    "",
    "1. List work: GET " + `${base}/api/project-import/handoffs?status=queued`,
    "2. Take one before starting: POST " +
      `${base}/api/project-import/handoffs/<id>/claim` +
      ` with {"agent":"${input.label}"}`,
    "3. Follow the handoff's `brief` exactly. It says what to do, when it's done, and what you may not do.",
    "4. Report back: POST " +
      `${base}/api/project-import/handoffs/<id>/result` +
      " as the brief describes.",
    "",
    "Never merge, deploy, publish, send messages or spend money. Draft pull requests at most.",
  ].join("\n");
}
