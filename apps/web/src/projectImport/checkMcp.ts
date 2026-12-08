import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  checkAddress,
  type AddressCheckDeps,
  type AddressCheckResult,
} from "./addressCheck";

import { agentPageUrl } from "@/lib/publicPages";

export const PROJECT_CHECK_MCP_TOOL = "check_project_address";

const lineSchema = z.object({
  tone: z.enum(["good", "problem", "fact"]),
  text: z.string(),
  source: z.string(),
});

export const projectCheckOutputSchema = z.object({
  status: z.enum(["checked", "refused"]),
  message: z.string().nullable(),
  address: z.string().nullable(),
  name: z.string().nullable(),
  checkedAt: z.string().nullable(),
  stage: z
    .object({
      word: z.string(),
      proof: z.string(),
      /** Nothing moved in 30 days; null when only a site was read, which has no history. */
      quiet: z.boolean().nullable(),
      next: z.string().nullable(),
      path: z.array(z.object({ word: z.string(), reached: z.boolean() })),
    })
    .nullable(),
  lines: z.array(lineSchema),
  pageUrl: z.string().nullable(),
  guidance: z.object({
    stage: z.string(),
    sources: z.string(),
    nightly: z.string(),
  }),
});

export type ProjectCheckOutput = z.infer<typeof projectCheckOutputSchema>;

const GUIDANCE = {
  stage:
    "Stage is computed from what the address showed just now, never typed. An address alone reaches Live at most: Used needs visitors or people opening it, and Paid needs revenue from a connection, which only the owner's own record holds.",
  sources:
    "Every line names the page or API answer it came from. Repeat lines as facts about the address, not as advice, and do not add findings the check did not return.",
  nightly:
    "This was one check. To have it checked every night in a private account, the owner opens pageUrl and chooses Continue with GitHub: their public repositories come in already read, only they see them, and they share a Project by sending its link.",
};

/** The check as an agent reads it: the same lines the page shows, with their sources. */
export function projectCheckForAgents(
  result: AddressCheckResult,
): ProjectCheckOutput {
  if (result.status === "refused") {
    return {
      status: "refused",
      message: result.message,
      address: null,
      name: null,
      checkedAt: null,
      stage: null,
      lines: [],
      pageUrl: null,
      guidance: GUIDANCE,
    };
  }
  const { check } = result;
  return {
    status: "checked",
    message: null,
    address: check.address,
    name: check.name,
    checkedAt: check.checkedAt,
    stage: {
      word: check.stage.word,
      proof: check.stage.proof,
      quiet: check.repository ? check.stage.quiet : null,
      next: check.stage.next?.line ?? null,
      path: check.stage.path.map((step) => ({
        word: step.word,
        reached: step.reached,
      })),
    },
    lines: check.lines.map((line) => ({ ...line })),
    pageUrl: agentPageUrl(
      `/check?address=${encodeURIComponent(check.address)}`,
    ),
    guidance: GUIDANCE,
  };
}

/** Register the no-account project check on a public Buffalo Projects MCP server. */
export function registerProjectCheckMcpTool(
  server: McpServer,
  deps: AddressCheckDeps = {},
): void {
  server.registerTool(
    PROJECT_CHECK_MCP_TOOL,
    {
      title: "Check a project by its address",
      description:
        "Check any project by its public address right now, with no account: a website, a shop or show page, or a public GitHub repository. Returns its Stage (Idea, Building, Live, Used, Paid) computed from what the address shows, and dated lines about it (whether it answers, its certificate, title, description, preview picture, sitemap, a shown price or checkout link, recent commits), each with the page it came from. Nothing is stored. Use when someone asks whether their site or project is up, how it looks to a stranger, or what stage it is at.",
      inputSchema: z
        .object({
          address: z
            .string()
            .min(1)
            .max(500)
            .describe(
              "The project's address: a site (example.com), a page, or https://github.com/owner/repo",
            ),
        })
        .strict(),
      outputSchema: projectCheckOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ address }) => {
      const result = projectCheckForAgents(await checkAddress(address, deps));
      return {
        content: [
          { type: "text" as const, text: JSON.stringify(result, null, 2) },
        ],
        structuredContent: result,
      };
    },
  );
}
