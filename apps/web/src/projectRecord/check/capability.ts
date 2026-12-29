import { z } from "zod";

import {
  checkAddress,
  type AddressCheckDeps,
  type AddressCheckResult,
} from "./addressCheck";

import { defineCapability } from "@/kernel/contract";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { agentPageUrl } from "@/lib/publicPages";

const lineSchema = z.object({
  tone: z.enum(["good", "problem", "fact"]),
  text: z.string(),
  source: z.string(),
});

const projectCheckOutputSchema = z.object({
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

type ProjectCheckOutput = z.infer<typeof projectCheckOutputSchema>;

const GUIDANCE = {
  stage:
    "Stage is computed from what the address showed just now, never typed. An address alone reaches Live at most: Used needs visitors or people opening it, and Paid needs revenue from a connection, which only the owner's own record holds.",
  sources:
    "Every line names the page or API answer it came from. Repeat lines as facts about the address, not as advice, and do not add findings the check did not return.",
  nightly:
    "This was one check. To have it checked every night in a private account, the owner opens pageUrl and chooses Continue with GitHub: their public repositories come in already read, only they see them, and they share a Project by sending its link.",
};

/** The check as an agent reads it: the same lines the page shows, with their sources. */
function projectCheckForAgents(result: AddressCheckResult): ProjectCheckOutput {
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
      `${PROJECTS_PATH}?start=${encodeURIComponent(check.address)}`,
    ),
    guidance: GUIDANCE,
  };
}

const input = z
  .object({
    address: z
      .string()
      .min(1)
      .max(500)
      .describe(
        'example.com, https://github.com/owner/repo, youtube.com/@name, a feed, a shop, or "npm zod".',
      ),
  })
  .strict();

/** The check, with no account; a test hands in the outside world it reads. */
export function projectCheckCapability(deps: AddressCheckDeps = {}) {
  return defineCapability({
    name: "check_project_address",
    title: "Check any site, repository, package, feed or shop, anywhere",
    about:
      "Check something someone makes by its public address, now: is it active, when did it last ship, how does it look to a stranger. A site, GitHub repository, YouTube channel, Substack or Medium, podcast, npm, PyPI or Hugging Face package, Shopify store, Kickstarter, or Luma or Meetup page. Returns its Stage and dated lines, each with the page it came from. Nothing is stored.",
    by: "Buffalo Projects",
    effect: "reads",
    outside: true,
    path: PROJECTS_PATH,
    input,
    output: projectCheckOutputSchema,
    run: async ({ address }) =>
      projectCheckForAgents(await checkAddress(address, deps)),
  });
}

export const checkProjectAddress = projectCheckCapability();
