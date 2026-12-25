import "server-only";

// Reads what is open on one GitHub repository: the issues someone is
// assigned, its open pull requests and who each waits on, and where the ones
// a handoff waits on by number got to. Beside github.ts, with its own calls,
// so GitHub saying stop here never marks the repository's own read partial.
//
// At most two pages of issues (the newest, then only the assigned ones), one
// of pull requests, the reviews of REVIEWS_READ pull requests and
// WAITED_WORK_MAX lookups a read.

import { z } from "zod";

import {
  WAITED_WORK_MAX,
  type OpenIssue,
  type OpenPart,
  type OpenPull,
  type OpenWork,
  type WaitedNumber,
  type WaitedWork,
} from "../openWork";

import {
  ask,
  bodyAs,
  isoOf,
  listSchema,
  readerOf,
  type Answer,
  type GitHubReadDeps,
  type ListItem,
  type Reader,
} from "./github";

const PAGE = 100;
/** Pull requests whose reviews one read asks for, newest first. */
export const REVIEWS_READ = 20;

const people = z
  .array(z.object({ login: z.string().min(1) }).nullable())
  .nullish();

const issueAnswerSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  html_url: z.string().min(1),
  created_at: z.string(),
  assignees: people,
  /** Present on a pull request, which GitHub lists among issues too. */
  pull_request: z.unknown().optional(),
});

const pullAnswerSchema = issueAnswerSchema.extend({
  user: z.object({ login: z.string().min(1) }).nullish(),
  draft: z.boolean().nullish(),
  requested_reviewers: people,
  requested_teams: z.array(z.object({ slug: z.string().min(1) })).nullish(),
});

const reviewAnswerSchema = z.object({
  user: z.object({ login: z.string().min(1) }).nullish(),
  state: z.string(),
});

const oneAnswerSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  html_url: z.string().min(1),
  state: z.string(),
  state_reason: z.string().nullish(),
  closed_at: z.string().nullish(),
  merged_at: z.string().nullish(),
  pull_request: z.unknown().optional(),
});

/** An issue that closed, or a pull request that merged, since it was handed off. */
export interface FinishedWork {
  readonly kind: WaitedWork["kind"];
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly at: string;
  /** GitHub's "not planned": closed without being done. */
  readonly notPlanned: boolean;
}

/** What this read may see. Public repositories show everything to anyone. */
export interface WorkAccess {
  readonly issues: boolean;
  readonly pulls: boolean;
}

function logins(list: z.infer<typeof people>, max: number): string[] {
  return (list ?? [])
    .flatMap((one) => (one ? [one.login.slice(0, 100)] : []))
    .slice(0, max);
}

/** One line of GitHub's text: no line breaks or control characters, clipped. */
function line(value: string): string {
  return value
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim()
    .slice(0, 200);
}

function openItem(answer: z.infer<typeof issueAnswerSchema>): OpenIssue | null {
  const openedAt = isoOf(answer.created_at);
  return openedAt
    ? {
        number: answer.number,
        title: line(answer.title),
        url: answer.html_url.slice(0, 2048),
        openedAt,
        assignees: logins(answer.assignees, 10),
      }
    : null;
}

/** Nothing of this part, and why. */
function without(problem: NonNullable<OpenPart["problem"]>) {
  return { readAt: null, capped: false, problem, newest: null, items: [] };
}

/** The first page of an open list; "off" where the repository keeps none. */
async function listPart(
  reader: Reader,
  path: string,
): Promise<{ items: ListItem[]; capped: boolean } | "off" | null> {
  const answer = await ask(reader, path);
  if (answer.status === "missing") {
    return "off";
  }
  const items = await bodyAs(answer, listSchema);
  return items && { items, capped: items.length >= PAGE };
}

/** The issues in a list GitHub mixes pull requests into. */
function issuesIn(items: readonly ListItem[]): OpenIssue[] {
  return items.flatMap((item) => {
    const answer = issueAnswerSchema.safeParse(item).data;
    const issue = answer && !answer.pull_request ? openItem(answer) : null;
    return issue ? [issue] : [];
  });
}

async function readIssues(
  reader: Reader,
  repo: string,
  prior: OpenWork["issues"] | null,
): Promise<OpenWork["issues"]> {
  const path = `/repos/${repo}/issues?state=open&per_page=${PAGE}`;
  const newest = await listPart(reader, path);
  if (newest === "off") {
    return without("off");
  }
  // Past one page, the assigned ones may all be older than the newest.
  const list = newest?.capped
    ? await listPart(reader, `${path}&assignee=*`)
    : newest;
  if (!newest || !list || list === "off") {
    // Half a list is not the list: keep what the last whole read showed.
    return prior ? { ...prior, problem: "unanswered" } : without("unanswered");
  }
  const assigned = issuesIn(list.items).filter(
    (issue) => issue.assignees.length > 0,
  );
  return {
    readAt: reader.now.toISOString(),
    capped: list.capped,
    problem: null,
    newest: (issuesIn(newest.items).at(0) ?? assigned.at(0))?.number ?? null,
    items: assigned,
  };
}

/**
 * Where one pull request's reviews stand: each reviewer's last approval or
 * request for changes. A comment changes neither, and a reviewer asked again
 * is waited on, not counted.
 */
async function reviewOf(
  reader: Reader,
  repo: string,
  pull: OpenPull,
): Promise<OpenPull["review"]> {
  const answer = await ask(
    reader,
    `/repos/${repo}/pulls/${pull.number}/reviews?per_page=${PAGE}`,
  );
  const list = await bodyAs(answer, listSchema);
  // GitHub lists the oldest first, so a full page may be missing the last word.
  if (!list || list.length >= PAGE) {
    return null;
  }
  const last = new Map<string, string>();
  for (const item of list) {
    const review = reviewAnswerSchema.safeParse(item).data;
    if (
      review?.user &&
      ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state)
    ) {
      last.set(review.user.login, review.state);
    }
  }
  const standing = [...last].flatMap(([login, state]) =>
    pull.reviewers.includes(login) ? [] : [state],
  );
  return standing.includes("CHANGES_REQUESTED")
    ? "changes"
    : standing.includes("APPROVED")
      ? "approved"
      : "none";
}

async function readPulls(
  reader: Reader,
  repo: string,
  prior: OpenWork["pulls"] | null,
): Promise<OpenWork["pulls"]> {
  const list = await listPart(
    reader,
    `/repos/${repo}/pulls?state=open&per_page=${PAGE}`,
  );
  if (list === "off") {
    return without("off");
  }
  if (!list) {
    return prior ? { ...prior, problem: "unanswered" } : without("unanswered");
  }
  const owner = repo.split("/")[0]!;
  const items: OpenPull[] = list.items.flatMap((item) => {
    const answer = pullAnswerSchema.safeParse(item).data;
    const base = answer ? openItem(answer) : null;
    return answer && base
      ? [
          {
            ...base,
            author: answer.user?.login.slice(0, 100) ?? null,
            draft: answer.draft === true,
            reviewers: logins(answer.requested_reviewers, 15),
            reviewTeams: (answer.requested_teams ?? [])
              .map((team) => `${owner}/${team.slug}`.slice(0, 100))
              .slice(0, 15),
            review: null,
          },
        ]
      : [];
  });
  const asked = items.filter((pull) => !pull.draft).slice(0, REVIEWS_READ);
  await Promise.all(
    asked.map(async (pull) => {
      pull.review = await reviewOf(reader, repo, pull);
    }),
  );
  return {
    readAt: reader.now.toISOString(),
    capped: list.capped,
    problem: null,
    newest: items.at(0)?.number ?? null,
    items,
  };
}

/**
 * Where one waited-on number got to. GitHub follows an issue moved to
 * another repository; what answers from there is not this one, so it is
 * missing here. Null when GitHub didn't answer: not known, never "closed".
 */
async function lookUp(
  reader: Reader,
  repo: string,
  waited: WaitedNumber,
): Promise<{ at: WaitedWork; done: FinishedWork | null } | null> {
  const { kind, number } = waited;
  const missing = {
    at: { kind, number, state: "missing", at: null },
    done: null,
  } as const;
  const path = kind === "issue" ? "issues" : "pull";
  const answer: Answer = await ask(
    reader,
    `/repos/${repo}/${kind === "issue" ? "issues" : "pulls"}/${number}`,
  );
  if (answer.status === "missing") {
    return missing;
  }
  const one = await bodyAs(answer, oneAnswerSchema);
  if (!one) {
    return null;
  }
  const here = `https://github.com/${repo}/${path}/${number}`.toLowerCase();
  if (one.html_url.toLowerCase() !== here || one.pull_request) {
    return missing;
  }
  const closedAt = isoOf(one.closed_at);
  const mergedAt = isoOf(one.merged_at);
  const at =
    kind === "merge" ? mergedAt : one.state === "closed" ? closedAt : null;
  if (!at) {
    // A pull request closed without merging is closed, and is not done.
    const closed = one.state === "closed";
    return {
      at: {
        kind,
        number,
        state: closed ? "closed" : "open",
        at: closed ? closedAt : null,
      },
      done: null,
    };
  }
  return {
    at: { kind, number, state: kind === "merge" ? "merged" : "closed", at },
    done:
      at >= waited.since
        ? {
            kind,
            number,
            title: line(one.title),
            url: one.html_url.slice(0, 2048),
            at,
            notPlanned: kind === "issue" && one.state_reason === "not_planned",
          }
        : null,
  };
}

/**
 * What is open on a repository now, and which of the numbers handoffs wait
 * on finished. What GitHub wouldn't answer keeps the last read's word and
 * its time; what we may not see is dropped and says so.
 */
export async function readGitHubWork(
  repo: string,
  input: {
    readonly deps: GitHubReadDeps;
    readonly access: WorkAccess;
    readonly waited: readonly WaitedNumber[];
    readonly prior: OpenWork | null;
  },
): Promise<{ work: OpenWork; done: FinishedWork[] }> {
  const reader = readerOf(input.deps);
  const { access, prior } = input;
  const waited = input.waited
    .filter((one) => (one.kind === "issue" ? access.issues : access.pulls))
    .slice(0, WAITED_WORK_MAX);
  // What a handoff waits on comes first, so a long list never costs a close.
  const found = await Promise.all(
    waited.map((one) => lookUp(reader, repo, one)),
  );
  const pulls = access.pulls
    ? await readPulls(reader, repo, prior?.pulls ?? null)
    : without("permission");
  const issues = access.issues
    ? await readIssues(reader, repo, prior?.issues ?? null)
    : without("permission");
  return {
    work: {
      issues,
      pulls,
      waited: waited.flatMap((one, index) => {
        const at =
          found[index]?.at ??
          prior?.waited.find(
            (was) => was.kind === one.kind && was.number === one.number,
          );
        return at ? [at] : [];
      }),
    },
    done: found.flatMap((one) => (one?.done ? [one.done] : [])),
  };
}
