import { z } from "zod";

import type { EmployerCheck } from "../finder/types";

/**
 * Why an employer's openings are not on the board, in one line anyone can
 * act on. Every employer in the frame that no source reads has exactly one.
 */
export const DEAD_LETTER_REASONS = {
  "waiting-for-approval": {
    label: "We can read its page; a person has not approved it yet",
    posts: true,
  },
  "failed-check": {
    label: "We found its openings, and they failed our check",
    posts: true,
  },
  "none-here": {
    label: "It posts jobs, with none in Western New York when we looked",
    posts: true,
  },
  "not-registered": {
    label: "We found where it posts; we have not checked it yet",
    posts: true,
  },
  "vendor-forbids": {
    label: "Its hiring system does not allow automated readers",
    posts: true,
  },
  "bot-check": {
    label: "Its hiring system blocks automated readers with a bot check",
    posts: true,
  },
  "posts-elsewhere": {
    label: "It posts on Indeed and not on its own site",
    posts: true,
  },
  "no-reader": {
    label: "We can’t read its hiring system yet",
    posts: true,
  },
  "site-refuses": {
    label: "Its website refuses automated readers",
    posts: false,
  },
  "page-lists-none": {
    label: "It has a jobs page, with no openings we could see",
    posts: false,
  },
  "never-posts": {
    label: "Its website has no jobs page",
    posts: false,
  },
  "site-down": {
    label: "The website we have for it does not answer",
    posts: false,
  },
  "site-wrong": {
    label: "The website we have for it is someone else’s",
    posts: false,
  },
  "no-website": {
    label: "No website found",
    posts: false,
  },
  "not-visited": {
    label: "Not visited yet",
    posts: false,
  },
} as const satisfies Record<string, { label: string; posts: boolean }>;

export type DeadLetterReason = keyof typeof DEAD_LETTER_REASONS;

export const DEAD_LETTER_REASON_IDS = Object.keys(
  DEAD_LETTER_REASONS,
) as DeadLetterReason[];

/**
 * Hiring systems we leave alone, by what they publish: a robots.txt that
 * disallows the job list, or terms that bar copying by software.
 */
const FORBIDS = new Set([
  "ukg",
  "ukg-ready",
  "paycor",
  "paycom",
  "bamboohr",
  "dayforce",
  "frontline",
  "e3applicants",
]);
const CHALLENGES = new Set(["gusto"]);

/** What `pnpm jobs:gate` last said about a candidate. */
export interface GateNote {
  outcome: "pass" | "review" | "fail";
  reasons: string[];
  collected: number;
  wnyPostings: number;
}

const UNANSWERED = /robots\.txt could not be read/u;

export function deadLetterReason(
  check: EmployerCheck | undefined,
  hasWebsite: boolean,
  gate?: GateNote,
): DeadLetterReason {
  if (!hasWebsite) {
    return "no-website";
  }
  if (!check) {
    return "not-visited";
  }
  switch (check.status) {
    case "candidate":
      // A robots.txt that did not answer is a check still to make.
      if (!gate || gate.reasons.some((why) => UNANSWERED.test(why))) {
        return "not-registered";
      }
      if (gate.outcome === "fail") {
        return gate.collected > 0 && gate.wnyPostings === 0
          ? "none-here"
          : "failed-check";
      }
      return "waiting-for-approval";
    case "robots-blocked":
      return check.system ? "vendor-forbids" : "site-refuses";
    case "no-adapter":
      if (check.system === "indeed") {
        return "posts-elsewhere";
      }
      if (FORBIDS.has(check.system ?? "")) {
        return "vendor-forbids";
      }
      return CHALLENGES.has(check.system ?? "") ? "bot-check" : "no-reader";
    case "blocked":
      return "site-refuses";
    case "no-openings-listed":
      return "page-lists-none";
    case "site-unreachable":
      return "site-down";
    case "site-not-theirs":
      return "site-wrong";
    case "already-registered":
      // Read when it was visited; the source has been taken out since.
      return "not-registered";
    case "no-careers-page":
    case "no-website-found":
    case "plan-vehicle":
      return "never-posts";
  }
}

/** One employer that posts jobs we do not read, as published. */
export const DeadLetterSchema = z.object({
  employer: z.string(),
  counties: z.array(z.string()),
  website: z.string(),
  careersUrl: z.string().nullable(),
  /** The hiring system, when we could name it. */
  system: z.string().nullable(),
  reason: z.enum(DEAD_LETTER_REASON_IDS),
  /** What the check said, for `failed-check`. */
  detail: z.string().nullable(),
  checkedOn: z.string(),
});
export type DeadLetter = z.infer<typeof DeadLetterSchema>;
