import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { run } from "./index";
import {
  formatProjectStatus,
  formatTeamStatus,
  type ProjectStatus,
} from "./statusCommands";

function status(overrides: Partial<ProjectStatus> = {}): ProjectStatus {
  return {
    project: { id: "p-1", title: "Buffalo" },
    viewer: { builderId: "noah", role: "collaborator" },
    modelEnabled: true,
    shipped: [
      { title: "Status tab", builderId: "jacob", at: "2026-10-18T15:00:00.000Z" },
    ],
    inProgress: [
      {
        kind: "move",
        moveId: "m-copy",
        text: "Landing copy",
        assigneeId: "jacob",
        agent: { runner: "claude-routine", status: "started" },
      },
    ],
    blocked: [
      {
        moveId: "m-dns",
        text: "Point the domain",
        blockedOn: "Registrar lockout",
        assigneeId: "noah",
      },
    ],
    waitingOn: [
      {
        kind: "move",
        moveId: "m-venue",
        text: "Book the venue",
        waitingOn: { kind: "outside", label: "Venue" },
        reason: null,
        assigneeId: "jacob",
      },
      {
        kind: "move",
        moveId: "m-review",
        text: "Review pricing",
        waitingOn: { kind: "member", builderId: "noah" },
        reason: "Second read",
        assigneeId: "jacob",
      },
    ],
    members: [
      { builderId: "jacob", name: "Jacob", role: "owner" },
      { builderId: "noah", name: "Noah", role: "collaborator" },
    ],
    needsViewer: 1,
    assignedToViewer: 1,
    ...overrides,
  };
}

describe("status formatting", () => {
  it("lists what waits on you, then blocked, then the rest", () => {
    expect(formatProjectStatus(status()).split("\n")).toEqual([
      "Buffalo (p-1) - you are collaborator; 1 waiting on you, 1 blocked, 1 assigned to you",
      "  waiting on you Review pricing (m-review), on you - Second read",
      "  blocked        Point the domain (m-dns) - Registrar lockout [you]",
      "  waiting        Book the venue (m-venue), on Venue",
      "  in progress    Landing copy (m-copy) [Jacob] claude-routine started",
      "  shipped        Status tab (Jacob, 2026-10-18)",
    ]);
  });

  it("says when moves are off and keeps the team view to what needs you", () => {
    const quiet = status({
      project: { id: "p-2", title: "Side" },
      modelEnabled: false,
      blocked: [],
      waitingOn: [],
      inProgress: [],
      shipped: [],
      needsViewer: 0,
      assignedToViewer: 0,
    });
    expect(formatProjectStatus(quiet)).toContain(
      "Moves and blockers are off for this Project.",
    );
    expect(
      formatTeamStatus({ projects: [status(), quiet], omitted: 2 }).split("\n"),
    ).toEqual([
      "Buffalo (p-1) - 1 waiting on you, 1 blocked, 1 assigned to you",
      "  waiting on you  Review pricing (m-review), on you - Second read",
      "  blocked         Point the domain (m-dns) - Registrar lockout [you]",
      "Side (p-2) - nothing waiting on you",
      "+2 more Project(s) not shown; run `buffalo status <projectId>`.",
    ]);
  });
});

describe.sequential("buffalo status", () => {
  const originalFetch = globalThis.fetch;
  const originalToken = process.env["BUFFALO_TOKEN"];
  const originalConfigHome = process.env["BUFFALO_CONFIG_HOME"];
  let root = "";
  let paths: string[] = [];
  let printed: string[] = [];

  function stubFetch(handler: (path: string) => Response) {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer bp_test");
      paths.push(url.pathname);
      return handler(url.pathname);
    });
  }

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "buffalo-cli-status-"));
    process.env["BUFFALO_TOKEN"] = "bp_test";
    process.env["BUFFALO_CONFIG_HOME"] = root;
    paths = [];
    printed = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => {
      printed.push(line);
    });
    vi.spyOn(console, "error").mockImplementation((line: string) => {
      printed.push(line);
    });
  });

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    for (const [key, value] of [
      ["BUFFALO_TOKEN", originalToken],
      ["BUFFALO_CONFIG_HOME", originalConfigHome],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });

  it("reads every Project when none is named", async () => {
    stubFetch(() => Response.json({ projects: [status()], omitted: 0 }));
    await expect(run(["status"])).resolves.toBe(0);
    expect(paths).toEqual(["/api/projects/status"]);
    expect(printed.join("\n")).toContain("Buffalo (p-1) - 1 waiting on you");
  });

  it("reads one Project by id and prints JSON on request", async () => {
    stubFetch(() => Response.json({ status: status() }));
    await expect(run(["status", "p 1", "--json"])).resolves.toBe(0);
    expect(paths).toEqual(["/api/projects/p%201/status"]);
    const output: { ok: boolean; status: ProjectStatus } = JSON.parse(
      printed.join("\n"),
    );
    expect(output.ok).toBe(true);
    expect(output.status.needsViewer).toBe(1);
  });

  it("names the fix when the Project is not one you are on", async () => {
    stubFetch(() => Response.json({ error: "Project not found" }, { status: 404 }));
    await expect(run(["status", "p-9"])).resolves.toBe(1);
    expect(printed).toEqual([
      "No Project p-9 that you are on.",
      "Run `buffalo status` to list the Projects you are a member of.",
    ]);
  });

  it("asks for a login without a token", async () => {
    delete process.env["BUFFALO_TOKEN"];
    stubFetch(() => Response.json({}));
    await expect(run(["status"])).resolves.toBe(1);
    expect(paths).toEqual([]);
  });
});
