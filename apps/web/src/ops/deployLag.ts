/**
 * Vercel deploys main, and a failed build keeps the previous deployment live
 * without telling anyone (production sat on an old build for days in October
 * 2026). Production compares the commit it runs (VERCEL_GIT_COMMIT_SHA) with
 * main's head on GitHub and emails the maintainers once main has carried
 * undeployed commits for longer than a build plus slack.
 *
 * The repository is private, so the GitHub lookup needs a token that can read
 * it: DEPLOY_WATCH_GITHUB_TOKEN (a fine-grained token with read-only Contents
 * on this repository), else REFRESH_GITHUB_TOKEN, which the sandbox refresh
 * already uses. Without either the check reports "unchecked" and sends nothing.
 */
import { adminEmails } from "./refreshRunner";

import { configuredMailer } from "@/services/mailer";

export const DEPLOY_REPO = "rhinehart514/Buffalo-Projects";
export const DEPLOY_BRANCH = "main";
/** A build takes ~10 minutes; anything undeployed past this is stuck. */
export const LAG_ALERT_HOURS = 3;
export const LAG_ALERT_QUIET_HOURS = 20;

const HOUR = 60 * 60 * 1000;
const GITHUB_TIMEOUT_MS = 8_000;

export interface MainHead {
  sha: string;
  /** The oldest commit on main that production doesn't contain. */
  oldestUndeployed: { sha: string; committedAt: string } | null;
  /** Commits main is ahead of production; null when GitHub couldn't compare. */
  aheadBy: number | null;
  /**
   * GitHub's compare status: "ahead" means main has undeployed commits;
   * "behind" or "diverged" means production runs a commit main doesn't have.
   */
  compareStatus: string;
}

export type DeployLagResult =
  | { status: "unchecked"; reason: string }
  | { status: "current"; deployedSha: string }
  | {
      status: "lagging";
      deployedSha: string;
      mainSha: string;
      aheadBy: number | null;
      compareStatus: string;
      lagHours: number;
      alert: "not-yet" | "sent" | "already-sent";
    };

export interface DeployLagDependencies {
  now: Date;
  env: Readonly<Record<string, string | undefined>>;
  fetchMain: (deployedSha: string, token: string) => Promise<MainHead>;
  lastAlertAt: () => Promise<Date | null>;
  recordAlert: (at: Date) => Promise<void>;
  sendAlert: (
    lag: Extract<DeployLagResult, { status: "lagging" }>,
  ) => Promise<void>;
}

export function deployWatchToken(
  env: Readonly<Record<string, string | undefined>>,
): string | null {
  return (
    env["DEPLOY_WATCH_GITHUB_TOKEN"]?.trim() ||
    env["REFRESH_GITHUB_TOKEN"]?.trim() ||
    null
  );
}

export async function checkDeployLag(
  deps: DeployLagDependencies,
): Promise<DeployLagResult> {
  const { env } = deps;
  if (env["VERCEL_ENV"] !== "production") {
    return { status: "unchecked", reason: "not a production deployment" };
  }
  const deployedSha = env["VERCEL_GIT_COMMIT_SHA"]?.trim();
  if (!deployedSha) {
    return {
      status: "unchecked",
      reason: "VERCEL_GIT_COMMIT_SHA is not exposed to the runtime",
    };
  }
  const token = deployWatchToken(env);
  if (!token) {
    return {
      status: "unchecked",
      reason:
        "no DEPLOY_WATCH_GITHUB_TOKEN or REFRESH_GITHUB_TOKEN to read the private repository",
    };
  }
  const main = await deps.fetchMain(deployedSha, token);
  if (main.sha === deployedSha) {
    return { status: "current", deployedSha };
  }

  // Production runs a commit main doesn't contain (a manual deploy from a
  // branch): count from now so it alerts as soon as it is found.
  const since = main.oldestUndeployed
    ? Date.parse(main.oldestUndeployed.committedAt)
    : Number.NaN;
  const lagMs = Number.isNaN(since)
    ? Number.POSITIVE_INFINITY
    : deps.now.getTime() - since;
  const lagHours = Number.isFinite(lagMs)
    ? Math.round((lagMs / HOUR) * 10) / 10
    : -1;
  const base = {
    status: "lagging" as const,
    deployedSha,
    mainSha: main.sha,
    aheadBy: main.aheadBy,
    compareStatus: main.compareStatus,
    lagHours,
  };
  if (lagMs <= LAG_ALERT_HOURS * HOUR) {
    return { ...base, alert: "not-yet" };
  }
  const last = await deps.lastAlertAt();
  if (
    last &&
    deps.now.getTime() - last.getTime() < LAG_ALERT_QUIET_HOURS * HOUR
  ) {
    return { ...base, alert: "already-sent" };
  }
  const result = { ...base, alert: "sent" as const };
  // Record first: a failed send is retried tomorrow rather than in a loop.
  await deps.recordAlert(deps.now);
  await deps.sendAlert(result);
  return result;
}

interface GitHubCommit {
  sha: string;
  commit?: { committer?: { date?: string }; author?: { date?: string } };
}

async function github(
  path: string,
  token: string,
  fetcher: typeof fetch,
): Promise<Response> {
  return fetcher(`https://api.github.com/repos/${DEPLOY_REPO}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "buffaloprojects-deploy-watch",
    },
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    cache: "no-store",
  });
}

function commitDate(commit: GitHubCommit): string | undefined {
  return commit.commit?.committer?.date ?? commit.commit?.author?.date;
}

/**
 * Main's head, and the oldest commit on main that the deployed commit lacks
 * (GitHub's compare lists commits oldest first). Throws on GitHub errors.
 */
export async function fetchMainFromGitHub(
  deployedSha: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<MainHead> {
  const response = await github(
    `/compare/${encodeURIComponent(deployedSha)}...${DEPLOY_BRANCH}`,
    token,
    fetcher,
  );
  if (response.ok) {
    // SAFETY: GitHub's documented compare response; every field read below is
    // optional-chained or defaulted, so a missing field degrades, never throws.
    const body = (await response.json()) as {
      status?: string;
      ahead_by?: number;
      merge_base_commit?: { sha?: string };
      commits?: GitHubCommit[];
    };
    const commits = body.commits ?? [];
    const head = commits.at(-1);
    if (!head) {
      // "identical": production is main. "behind": production runs commits
      // main lacks, and main's head is the merge base.
      return {
        sha:
          body.status === "identical"
            ? deployedSha
            : (body.merge_base_commit?.sha ?? ""),
        aheadBy: 0,
        compareStatus: body.status ?? "unknown",
        oldestUndeployed: null,
      };
    }
    const oldest = commits[0]!;
    const oldestDate = commitDate(oldest);
    return {
      sha: head.sha,
      aheadBy: body.ahead_by ?? commits.length,
      compareStatus: body.status ?? "unknown",
      oldestUndeployed: oldestDate
        ? { sha: oldest.sha, committedAt: oldestDate }
        : null,
    };
  }
  if (response.status !== 404) {
    throw new Error(`GitHub compare answered ${response.status}`);
  }
  // 404: GitHub doesn't know the deployed commit (a deploy from an unpushed
  // or deleted branch). Report main's head with no undeployed date.
  const branch = await github(`/commits/${DEPLOY_BRANCH}`, token, fetcher);
  if (!branch.ok) {
    throw new Error(
      `GitHub commits/${DEPLOY_BRANCH} answered ${branch.status}`,
    );
  }
  // SAFETY: GitHub's documented commit response; only the required sha is read.
  const head = (await branch.json()) as GitHubCommit;
  return {
    sha: head.sha,
    aheadBy: null,
    compareStatus: "unknown-deployed-commit",
    oldestUndeployed: null,
  };
}

export function deployLagAlertText(
  lag: Extract<DeployLagResult, { status: "lagging" }>,
): string {
  const short = (sha: string) => sha.slice(0, 9);
  const behind =
    lag.compareStatus === "ahead" && lag.aheadBy !== null
      ? `main is ${lag.aheadBy} commit${lag.aheadBy === 1 ? "" : "s"} ahead of production`
      : `production runs a commit that is not on main (${lag.compareStatus})`;
  return [
    `buffaloprojects.com is not serving main: ${behind}.`,
    "",
    `- Production: ${short(lag.deployedSha)}`,
    `- main:       ${short(lag.mainSha)}`,
    lag.lagHours >= 0
      ? `- The oldest undeployed commit landed ${Math.floor(lag.lagHours)} hours ago.`
      : null,
    "",
    "A failed Vercel build keeps the last good deployment live. Open the",
    "Vercel project's deployments, read the failed build's log, fix it on a",
    "branch, and run `pnpm verify` before merging.",
    "Builds run scripts/vercel-build.mjs: typecheck, lint, unit tests, next build.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

/**
 * Emails ADMIN_EMAILS through the shared mailer. Throws when admins exist but
 * no provider does, so the cron reports the failure.
 */
export async function sendDeployLagAlert(
  lag: Extract<DeployLagResult, { status: "lagging" }>,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<void> {
  const to = adminEmails(env["ADMIN_EMAILS"]);
  if (to.length === 0) {
    console.error("Deploy lag: production is behind main and no ADMIN_EMAILS");
    return;
  }
  const mailer = await configuredMailer(env);
  if (!mailer) {
    throw new Error(
      "Deploy lag: no mail provider (RESEND_API_KEY or SMTP_USER/SMTP_PASS) to alert",
    );
  }
  await mailer.send({
    to,
    subject: "Buffalo Projects production is not serving main",
    text: deployLagAlertText(lag),
  });
}
