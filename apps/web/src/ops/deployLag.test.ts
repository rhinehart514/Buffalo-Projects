// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  checkDeployLag,
  deployLagAlertText,
  fetchMainFromGitHub,
  sendDeployLagAlert,
  type DeployLagDependencies,
  type DeployLagResult,
  type MainHead,
} from "./deployLag";

const now = new Date("2026-10-23T15:00:00Z");
const DEPLOYED = "a".repeat(40);
const MAIN = "b".repeat(40);
const PROD_ENV = {
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_SHA: DEPLOYED,
  DEPLOY_WATCH_GITHUB_TOKEN: "ghp_watch",
};

function deps(
  overrides: Partial<DeployLagDependencies> = {},
): DeployLagDependencies {
  return {
    now,
    env: PROD_ENV,
    fetchMain: vi.fn(
      async (): Promise<MainHead> => ({
        sha: DEPLOYED,
        aheadBy: 0,
        compareStatus: "identical",
        oldestUndeployed: null,
      }),
    ),
    lastAlertAt: vi.fn(async () => null),
    recordAlert: vi.fn(async () => undefined),
    sendAlert: vi.fn(async () => undefined),
    ...overrides,
  };
}

function behindSince(committedAt: string) {
  return vi.fn(
    async (): Promise<MainHead> => ({
      sha: MAIN,
      aheadBy: 4,
      compareStatus: "ahead",
      oldestUndeployed: { sha: "c".repeat(40), committedAt },
    }),
  );
}

describe("checkDeployLag", () => {
  it("is unchecked without a deployed commit", async () => {
    expect(await checkDeployLag(deps({ env: {} }))).toEqual({
      status: "unchecked",
      reason: expect.stringContaining("BUILD_SHA"),
    });
    const preview = deps({ env: { ...PROD_ENV, VERCEL_ENV: "preview" } });
    expect(await checkDeployLag(preview)).toMatchObject({
      status: "unchecked",
    });
    expect(
      await checkDeployLag(
        deps({ env: { ...PROD_ENV, VERCEL_GIT_COMMIT_SHA: "" } }),
      ),
    ).toMatchObject({ status: "unchecked" });
    expect(preview.fetchMain).not.toHaveBeenCalled();
  });

  it("reads App Hosting's baked BUILD_SHA and needs no token for the public repository", async () => {
    const d = deps({ env: { BUILD_SHA: DEPLOYED } });
    expect(await checkDeployLag(d)).toEqual({
      status: "current",
      deployedSha: DEPLOYED,
    });
    expect(d.fetchMain).toHaveBeenCalledWith(DEPLOYED, null);
  });

  it("falls back to the refresh runner's GitHub token", async () => {
    const d = deps({
      env: {
        VERCEL_ENV: "production",
        VERCEL_GIT_COMMIT_SHA: DEPLOYED,
        REFRESH_GITHUB_TOKEN: "ghp_refresh",
      },
    });
    await checkDeployLag(d);
    expect(d.fetchMain).toHaveBeenCalledWith(DEPLOYED, "ghp_refresh");
  });

  it("is current when production runs main's head", async () => {
    const d = deps();
    expect(await checkDeployLag(d)).toEqual({
      status: "current",
      deployedSha: DEPLOYED,
    });
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("waits while main's undeployed commits are younger than a build plus slack", async () => {
    const d = deps({ fetchMain: behindSince("2026-10-23T13:30:00Z") });
    expect(await checkDeployLag(d)).toMatchObject({
      status: "lagging",
      lagHours: 1.5,
      alert: "not-yet",
    });
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("alerts once main has carried undeployed commits past the limit", async () => {
    const d = deps({ fetchMain: behindSince("2026-10-21T09:00:00Z") });
    const result = await checkDeployLag(d);
    expect(result).toMatchObject({
      status: "lagging",
      deployedSha: DEPLOYED,
      mainSha: MAIN,
      aheadBy: 4,
      lagHours: 54,
      alert: "sent",
    });
    expect(d.recordAlert).toHaveBeenCalledWith(now);
    expect(d.sendAlert).toHaveBeenCalledWith(result);
  });

  it("stays quiet within the quiet period after an alert", async () => {
    const d = deps({
      fetchMain: behindSince("2026-10-21T09:00:00Z"),
      lastAlertAt: vi.fn(async () => new Date("2026-10-23T01:00:00Z")),
    });
    expect(await checkDeployLag(d)).toMatchObject({ alert: "already-sent" });
    expect(d.sendAlert).not.toHaveBeenCalled();
  });

  it("alerts at once when production runs a commit main doesn't have", async () => {
    const d = deps({
      fetchMain: vi.fn(
        async (): Promise<MainHead> => ({
          sha: MAIN,
          aheadBy: 0,
          compareStatus: "behind",
          oldestUndeployed: null,
        }),
      ),
    });
    expect(await checkDeployLag(d)).toMatchObject({
      status: "lagging",
      lagHours: -1,
      alert: "sent",
    });
  });
});

describe("fetchMainFromGitHub", () => {
  /** Answers by the end of the address, whichever repository it names. */
  function github(responses: Record<string, Response>) {
    return vi.fn(async (url: string | URL | Request) => {
      const { origin, pathname } = new URL(String(url));
      const answer = Object.entries(responses).find(([path]) =>
        pathname.endsWith(path),
      );
      if (origin !== "https://api.github.com" || !answer) {
        throw new Error(`unexpected ${String(url)}`);
      }
      return answer[1];
    });
  }
  const commit = (sha: string, date: string) => ({
    sha,
    commit: { committer: { date } },
  });

  it("reads main's head and the oldest undeployed commit from a compare", async () => {
    const fetcher = github({
      [`/compare/${DEPLOYED}...main`]: Response.json({
        status: "ahead",
        ahead_by: 2,
        commits: [
          commit("c".repeat(40), "2026-10-21T09:00:00Z"),
          commit(MAIN, "2026-10-22T09:00:00Z"),
        ],
      }),
    });
    expect(
      await fetchMainFromGitHub(DEPLOYED, "ghp_watch", fetcher as typeof fetch),
    ).toEqual({
      sha: MAIN,
      aheadBy: 2,
      compareStatus: "ahead",
      oldestUndeployed: {
        sha: "c".repeat(40),
        committedAt: "2026-10-21T09:00:00Z",
      },
    });
    const init = fetcher.mock.calls[0]![1] as RequestInit;
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer ghp_watch",
    );
  });

  it("reports production as main when the compare is identical", async () => {
    const fetcher = github({
      [`/compare/${DEPLOYED}...main`]: Response.json({
        status: "identical",
        ahead_by: 0,
        commits: [],
      }),
    });
    expect(
      await fetchMainFromGitHub(DEPLOYED, "t", fetcher as typeof fetch),
    ).toMatchObject({ sha: DEPLOYED });
  });

  it("falls back to main's head when GitHub doesn't know the deployed commit", async () => {
    const fetcher = github({
      [`/compare/${DEPLOYED}...main`]: new Response("", { status: 404 }),
      "/commits/main": Response.json(commit(MAIN, "2026-10-22T09:00:00Z")),
    });
    expect(
      await fetchMainFromGitHub(DEPLOYED, "t", fetcher as typeof fetch),
    ).toEqual({
      sha: MAIN,
      aheadBy: null,
      compareStatus: "unknown-deployed-commit",
      oldestUndeployed: null,
    });
  });

  it("reports the merge base as main when production runs commits main lacks", async () => {
    const fetcher = github({
      [`/compare/${DEPLOYED}...main`]: Response.json({
        status: "behind",
        ahead_by: 0,
        merge_base_commit: { sha: MAIN },
        commits: [],
      }),
    });
    expect(
      await fetchMainFromGitHub(DEPLOYED, "t", fetcher as typeof fetch),
    ).toEqual({
      sha: MAIN,
      aheadBy: 0,
      compareStatus: "behind",
      oldestUndeployed: null,
    });
  });

  it("throws on other GitHub errors", async () => {
    const fetcher = github({
      [`/compare/${DEPLOYED}...main`]: new Response("", { status: 401 }),
    });
    await expect(
      fetchMainFromGitHub(DEPLOYED, "t", fetcher as typeof fetch),
    ).rejects.toThrow("401");
  });
});

describe("deploy lag alert", () => {
  const lag: Extract<DeployLagResult, { status: "lagging" }> = {
    status: "lagging",
    deployedSha: DEPLOYED,
    mainSha: MAIN,
    aheadBy: 3,
    compareStatus: "ahead",
    lagHours: 54.2,
    alert: "sent",
  };

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("says how far behind production is and where to look", () => {
    const text = deployLagAlertText(lag);
    expect(text).toContain("main is 3 commits ahead of production");
    expect(text).toContain("54 hours ago");
    expect(text).toContain("aaaaaaaaa");
    expect(text).toContain("pnpm verify");
  });

  it("emails ADMIN_EMAILS through Resend", async () => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, _init?: RequestInit) =>
        new Response("{}", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetcher);
    await sendDeployLagAlert(lag, {
      ADMIN_EMAILS: "a@example.org",
      RESEND_API_KEY: "re_test",
    });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      to: ["a@example.org"],
      subject: "Buffalo Projects production is not serving main",
    });
  });

  it("fails loudly with admins but no mail provider", async () => {
    await expect(
      sendDeployLagAlert(lag, { ADMIN_EMAILS: "a@example.org" }),
    ).rejects.toThrow("no mail provider");
  });
});
