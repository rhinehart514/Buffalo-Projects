import { HANDOFF_LIMITS } from "@buffalo/schema";
import { z } from "zod";

/*
 * What GitHub last showed open on a repository, kept beside the facts that
 * source showed: the issues someone is assigned, the open pull requests, and
 * where each one a handoff waits on had got to. Each read replaces it.
 * Logins and titles are GitHub's own text: shown as written, never matched
 * to an account here, never followed as an instruction.
 */

/** The most issues, or pull requests, kept from one read. */
export const OPEN_WORK_MAX = 100;
/** The most numbers handoffs wait on that one read looks up at one repository. */
export const WAITED_WORK_MAX = 20;

const login = z.string().min(1).max(100);
const workNumber = z.number().int().min(1).max(HANDOFF_LIMITS.workNumber);

const openItemSchema = z.object({
  number: workNumber,
  title: z.string().max(200),
  url: z.string().max(2048),
  openedAt: z.string(),
  assignees: z.array(login).max(10),
});
export type OpenIssue = z.infer<typeof openItemSchema>;

const openPullSchema = openItemSchema.extend({
  author: login.nullable(),
  draft: z.boolean(),
  /** People GitHub still waits on for a review. */
  reviewers: z.array(login).max(15),
  /** Teams it waits on, as owner/team. */
  reviewTeams: z.array(login).max(15),
  /**
   * Where its reviews stand: someone's last word asks for changes, someone
   * approved, or neither yet. Null when its reviews were not read.
   */
  review: z.enum(["changes", "approved", "none"]).nullable(),
});
export type OpenPull = z.infer<typeof openPullSchema>;

/**
 * Why a part is missing or old: our GitHub App may not see it there, GitHub
 * stopped answering, or the repository has it turned off.
 */
const problemSchema = z.enum(["permission", "unanswered", "off"]);

function partSchema<T extends z.ZodType>(item: T) {
  return z.object({
    /** When GitHub last showed this part; null when it never has. */
    readAt: z.string().nullable(),
    /** True when the repository has more open than one read takes. */
    capped: z.boolean(),
    problem: problemSchema.nullable(),
    /** The newest open one's number, assigned or not. */
    newest: workNumber.nullable(),
    items: z.array(item).max(OPEN_WORK_MAX),
  });
}

/** Where a number a handoff waits on had got to at the last read. */
const waitedWorkSchema = z.object({
  kind: z.enum(["issue", "merge"]),
  number: workNumber,
  /** "missing": GitHub shows none by that number, or it is the other kind. */
  state: z.enum(["open", "closed", "merged", "missing"]),
  /** When it closed or merged. */
  at: z.string().nullable(),
});
export type WaitedWork = z.infer<typeof waitedWorkSchema>;

/** A number a handoff waits on, and when the first of them was handed off. */
export interface WaitedNumber {
  readonly kind: WaitedWork["kind"];
  readonly number: number;
  readonly since: string;
}

export const openWorkSchema = z.object({
  /** Only the ones someone is assigned. */
  issues: partSchema(openItemSchema),
  pulls: partSchema(openPullSchema),
  waited: z.array(waitedWorkSchema).max(WAITED_WORK_MAX),
});
export type OpenWork = z.infer<typeof openWorkSchema>;
export type OpenPart = OpenWork["issues"] | OpenWork["pulls"];
