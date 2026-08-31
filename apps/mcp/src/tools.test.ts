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
