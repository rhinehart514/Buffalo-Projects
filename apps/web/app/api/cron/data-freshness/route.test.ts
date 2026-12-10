// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";

const DEPLOYED = "a".repeat(40);
const MAIN = "b".repeat(40);

/** In-memory systemState docs behind adminDb.doc. */
function fakeDocs() {
  const docs = new Map<string, { lastSentAt?: string }>();
  Object.defineProperty(adminDb, "doc", {
    configurable: true,
    value: (path: string) => ({
      get: async () => ({
        get: (field: "lastSentAt") => docs.get(path)?.[field],
      }),
      set: async (data: { lastSentAt: string }) => {
        docs.set(path, { ...docs.get(path), ...data });
      },
    }),
  });
  return docs;
}

interface RouteBody {
  deploy: { status: string; mainSha?: string; alert?: string };
  snapshots?: object[];
}

async function read(response: Response): Promise<RouteBody> {
  // SAFETY: the route always answers JSON with a deploy field; the
  // assertions below check the shape.
  return (await response.json()) as RouteBody;
}

/** GitHub answers every request with `json`; Resend accepts every email. */
function stubGitHub(json: string, status = 200) {
  const fetcher = vi.fn(
    async (url: string | URL | Request, _init?: RequestInit) => {
      if (String(url).startsWith("https://api.resend.com")) {
        return new Response("{}", { status: 200 });
      }
      return new Response(json, {
        status,
        headers: { "Content-Type": "application/json" },
      });
    },
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

const SECRET = "cron-test-secret";

/** The request Cloud Scheduler sends, with the cron secret. */
function cron(authorization = `Bearer ${SECRET}`): Request {
  vi.stubEnv("CRON_SECRET", SECRET);
  return new Request("https://example.org/api/cron/data-freshness", {
    headers: authorization ? { Authorization: authorization } : {},
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminDb, "doc");
});

describe("GET /api/cron/data-freshness authority", () => {
  it("refuses callers without the cron secret before syncing or calling GitHub", async () => {
    const fetcher = stubGitHub("{}");
    for (const authorization of ["", "Bearer wrong", `bearer ${SECRET}`]) {
      const response = await GET(cron(authorization));
      expect(response.status).toBe(401);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("GET /api/cron/data-freshness deploy check", () => {
  it("reports an unchecked deploy when the build has no commit and calls nothing", async () => {
    vi.useFakeTimers({
      now: new Date("2026-10-01T00:00:00Z"),
      toFake: ["Date"],
    });
    fakeDocs();
    vi.stubEnv("BUILD_SHA", "");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("DEPLOY_WATCH_GITHUB_TOKEN", "");
    vi.stubEnv("REFRESH_GITHUB_TOKEN", "");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetcher = stubGitHub("{}");
    const body = await read(await GET(cron()));
    expect(body.deploy).toMatchObject({ status: "unchecked" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("emails the admins and answers 503 when production lags main", async () => {
    // Fresh snapshots are irrelevant here; only the deploy alert is checked.
    vi.useFakeTimers({
      now: new Date("2026-10-23T15:00:00Z"),
      toFake: ["Date"],
    });
    const docs = fakeDocs();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", DEPLOYED);
    vi.stubEnv("DEPLOY_WATCH_GITHUB_TOKEN", "ghp_watch");
    vi.stubEnv("ADMIN_EMAILS", "a@example.org");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = stubGitHub(
      JSON.stringify({
        status: "ahead",
        ahead_by: 1,
        commits: [
          {
            sha: MAIN,
            commit: { committer: { date: "2026-10-20T12:00:00Z" } },
          },
        ],
      }),
    );

    const response = await GET(cron());
    expect(response.status).toBe(503);
    const body = await read(response);
    expect(body.deploy).toMatchObject({
      status: "lagging",
      mainSha: MAIN,
      alert: "sent",
    });
    expect(docs.get("systemState/deployLagAlert")).toEqual({
      lastSentAt: "2026-10-23T15:00:00.000Z",
    });
    const sent = fetcher.mock.calls.filter(([url]) =>
      String(url).startsWith("https://api.resend.com"),
    );
    expect(
      sent.some(([, init]) =>
        String(init?.body).includes(
          "Buffalo Projects production is not serving main",
        ),
      ),
    ).toBe(true);
  });

  it("keeps the freshness check running when GitHub fails", async () => {
    fakeDocs();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", DEPLOYED);
    vi.stubEnv("DEPLOY_WATCH_GITHUB_TOKEN", "ghp_watch");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    stubGitHub('{"message":"Bad credentials"}', 401);
    const body = await read(await GET(cron()));
    expect(body.deploy).toEqual({ status: "error" });
    expect(body.snapshots).toHaveLength(2);
  });
});
