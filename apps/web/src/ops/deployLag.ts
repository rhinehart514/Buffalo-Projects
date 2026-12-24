/**
 * A failed build keeps the previous deployment live. Compare the deployed
 * commit with main's head and alert once undeployed commits have waited
 * longer than a build plus slack. The deployed commit is BUILD_SHA, baked in
 * from the .build-sha file that deploy.yml and the refresh write before an
 * App Hosting rollout (VERCEL_GIT_COMMIT_SHA on Vercel). A build without one
 * reports "unchecked" and never alerts.
 *
 * The repository is public, so the GitHub lookup works without a token;
 * DEPLOY_WATCH_GITHUB_TOKEN or REFRESH_GITHUB_TOKEN only raises the rate limit.
 */
import { sendOperationalAlert, sendAfterQuietPeriod } from "./alerts";
import { DEPLOY_REPO, DEPLOY_BRANCH } from "./repository";

import { counted } from "@/lib/counted";
import { HOUR_MS } from "@/time/duration";
/** A build takes ~10 minutes; anything undeployed past this is stuck. */
export const LAG_ALERT_HOURS = 3;
export const LAG_ALERT_QUIET_HOURS = 20;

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
  fetchMain: (deployedSha: string, token: string | null) => Promise<MainHead>;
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
  const deployedSha =
    env["BUILD_SHA"]?.trim() ||
    (env["VERCEL_ENV"] === "production"
      ? env["VERCEL_GIT_COMMIT_SHA"]?.trim()
      : undefined);
  if (!deployedSha) {
    return {
      status: "unchecked",
      reason: "this build has no BUILD_SHA (deployed without .build-sha)",
    };
  }
  const token = deployWatchToken(env);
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
    ? Math.round((lagMs / HOUR_MS) * 10) / 10
    : -1;
  const base = {
    status: "lagging" as const,
    deployedSha,
    mainSha: main.sha,
    aheadBy: main.aheadBy,
    compareStatus: main.compareStatus,
    lagHours,
  };
  if (lagMs <= LAG_ALERT_HOURS * HOUR_MS) {
    return { ...base, alert: "not-yet" };
  }
  const result = { ...base, alert: "sent" as const };
  const alert = await sendAfterQuietPeriod({
    ...deps,
    quietHours: LAG_ALERT_QUIET_HOURS,
    send: () => deps.sendAlert(result),
  });
  return { ...result, alert };
}

interface GitHubCommit {
  sha: string;
  commit?: { committer?: { date?: string }; author?: { date?: string } };
}

async function github(
  path: string,
  token: string | null,
  fetcher: typeof fetch,
): Promise<Response> {
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "buffaloprojects-deploy-watch",
  });
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetcher(`https://api.github.com/repos/${DEPLOY_REPO}${path}`, {
    headers,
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
  token: string | null,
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
      ? `main is ${counted(lag.aheadBy, "commit")} ahead of production`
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
    "A failed build keeps the last good deployment live. Read the failed",
    "build's log, fix it on a branch, and run `pnpm verify` before merging.",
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
  const result = await sendOperationalAlert(
    {
      subject: "Buffalo Projects production is not serving main",
      text: deployLagAlertText(lag),
    },
    env,
  );
  if (result === "no-recipients") {
    console.error("Deploy lag: production is behind main and no ADMIN_EMAILS");
    return;
  }
  if (result === "no-provider") {
    throw new Error(
      "Deploy lag: no mail provider (RESEND_API_KEY or SMTP_USER/SMTP_PASS) to alert",
    );
  }
}
