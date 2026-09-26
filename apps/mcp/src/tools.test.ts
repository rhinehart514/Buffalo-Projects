import { afterEach, describe, expect, it, vi } from "vitest";
import { withHostedRequestContext } from "./context";
import { buffaloTools } from "./tools";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("buffalo.scan_repo root boundary", () => {
  it("rejects an implicit process working directory", async () => {
    vi.stubEnv("BUFFALO_SCAN_CWD", "");

    await expect(buffaloTools["buffalo.scan_repo"].handler({})).rejects.toThrow(
      "requires an explicit cwd",
    );
  });

  it("rejects an unsafe explicit root before scanning", async () => {
    await expect(
      buffaloTools["buffalo.scan_repo"].handler({ cwd: "/" }),
    ).rejects.toThrow("filesystem root");
  });
});

describe("MCP capability surface", () => {
  it("sends source filtering to the API before applying the requested limit", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      expect(url.searchParams.get("own")).toBe("1");
      expect(url.searchParams.get("source")).toBe("github");
      expect(url.searchParams.get("limit")).toBe("10");
      return Response.json({
        entries: [{ id: "github-entry", source: "github_commit" }],
        nextCursor: null,
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const listed = await withHostedRequestContext(
      { baseUrl: "https://buffalo.test", token: "builder-token" },
      () =>
        buffaloTools["buffalo.list_work"].handler({
          source: "github",
          limit: 10,
        }),
    );
    expect(listed.count).toBe(1);
  });

  it("reads all cursor pages for a work summary", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/builder/work-entries") {
        const cursor = url.searchParams.get("cursor");
        return Response.json(
          cursor
            ? {
                entries: [{ id: "second", source: "manual" }],
                nextCursor: null,
              }
            : {
                entries: [{ id: "first", source: "manual" }],
                nextCursor: "first",
              },
        );
      }
      return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);
    const summary = await withHostedRequestContext(
      { baseUrl: "https://buffalo.test", token: "builder-token" },
      () => buffaloTools["buffalo.get_work_summary"].handler({ days: 30 }),
    );
    expect(summary.totalEntries).toBe(2);
    expect(
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes("/api/builder/work-entries"),
      ),
    ).toHaveLength(2);
  });

  it("reports partial Project creation and sends stable idempotency keys", async () => {
    const operations: string[] = [];
    const fetchMock = vi.fn(
      async (_input: string | URL | Request, init?: RequestInit) => {
        operations.push(
          new Headers(init?.headers).get("Idempotency-Key") ?? "",
        );
        return operations.length === 1
          ? Response.json({ project: { id: "created-1" } }, { status: 201 })
          : Response.json({ error: "Unavailable" }, { status: 503 });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const projects = [{ title: "First" }, { title: "Second" }];
    const result = await withHostedRequestContext(
      { baseUrl: "https://buffalo.test", token: "builder-token" },
      () => buffaloTools["buffalo.add_projects"].handler({ projects }),
    );
    expect(result.created).toHaveLength(1);
    expect(result.failed).toHaveLength(1);
    expect(operations).toEqual([
      expect.stringMatching(/^mcp:[a-f0-9]{64}$/),
      expect.stringMatching(/^mcp:[a-f0-9]{64}$/),
    ]);
  });

  it("does not publish the retired generic Opportunity matcher", () => {
    expect(Object.keys(buffaloTools)).not.toEqual(
      expect.arrayContaining([
        "buffalo.match_opportunities",
        "buffalo.match_targets",
        "buffalo.get_match_packet",
        "buffalo.submit_matches",
      ]),
    );
  });

  it("keeps a logged WorkEntry attached to its Project and returns an absolute record URL", async () => {
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        expect(String(input)).toBe(
          "https://buffalo.test/api/builder/work-entries",
        );
        expect(JSON.parse(String(init?.body))).toMatchObject({
          title: "Shipped the adapter",
          projectId: "project-1",
          source: "mcp",
        });
        return Response.json(
          {
            entry: { id: "entry-1", projectId: "project-1" },
            handle: "builder",
          },
          { status: 201 },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await withHostedRequestContext(
      { baseUrl: "https://buffalo.test", token: "builder-token" },
      () =>
        buffaloTools["buffalo.log_work"].handler({
          title: "Shipped the adapter",
          projectId: "project-1",
        }),
    );

    expect(result).toMatchObject({
      entry: { id: "entry-1", projectId: "project-1" },
      handle: "builder",
      url: "https://buffalo.test/b/builder",
    });
  });
});
