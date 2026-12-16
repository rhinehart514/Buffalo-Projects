import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { ActorGrant } from "../core";
import {
  deleteProject,
  mintAgentKey,
  personGrant,
  revokeAgentKey,
  verifyAgentKey,
} from "../store";
import { attachAndRead, planStart, startProject } from "./start";
import { fakeWeb, json, repoAnswer, text } from "./testWeb";

import { forgetAddressChecks } from "@/projectRecord/check/addressCheck";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-08T12:00:00.000Z");
/** A first read goes back twelve weeks. */
const history = "2026-09-15T12:00:00.000Z";

function web() {
  return fakeWeb({
    "https://api.github.com/repos/ana/live": json(repoAnswer("ana/live")),
    "https://api.github.com/repos/ana/tool": json(
      repoAnswer("ana/tool", { homepage: null }),
    ),
    [`https://api.github.com/repos/ana/live/commits?since=${history}&per_page=100`]:
      json([
        {
          sha: "aaaaaaa1",
          html_url: "https://github.com/ana/live/commit/aaaaaaa1",
          commit: {
            message:
              "Add checkout\n\nCo-Authored-By: Claude <noreply@anthropic.com>",
            author: { date: "2026-10-07T10:00:00Z" },
          },
        },
      ]),
    "https://live.example.com/": text(
      "<html><head><title>Live</title></head><body>Live</body></html>",
      "text/html",
    ),
  });
}

function deps() {
  const w = web();
  return { fetcher: w.fetch, token: null, site: w.site };
}

/** A signed-in agent: what OAuth sign-in mints (read, record, sources, team). */
const agent = (
  holderId: string,
  over: Partial<ActorGrant> = {},
): ActorGrant => ({
  actor: { kind: "agent", keyId: "k1", holderId, label: "Claude" },
  principalId: holderId,
  scopes: ["read", "record", "sources", "team"],
  projectIds: null,
  ...over,
});

const projectDocs = (values: Map<string, unknown>) =>
  [...values.entries()].filter(([path]) =>
    /^projectRecords\/[^/]+$/u.test(path),
  );
const eventsOf = (values: Map<string, unknown>, projectId: string) =>
  [...values.entries()]
    .filter(([path]) =>
      path.startsWith(`projectRecords/${projectId}/recordEvents/`),
    )
    .map(([, event]) =>
      z.looseObject({ kind: z.string(), title: z.string() }).parse(event),
    );

beforeEach(() => {
  forgetAddressChecks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

const live = {
  clientId: "github:ana/live",
  name: "Live",
  line: "A live thing",
  status: "active" as const,
  repo: "https://github.com/ana/live",
};

describe("an agent starting its person's project", () => {
  it("makes it private and the person's own, and reads the repo's twelve weeks before it returns", async () => {
    const fixture = createFirestoreFixture();
    const started = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    expect(started).toMatchObject({
      project: { name: "Live", line: "A live thing" },
      started: true,
      sources: [
        { kind: "repo", label: "ana/live", history: "read", confirm: null },
      ],
    });
    const [[, stored]] = projectDocs(fixture.values) as [[string, unknown]];
    expect(stored).toMatchObject({
      visibility: "private",
      status: "active",
      members: { ana: "owner" },
      memberIds: ["ana"],
      createdBy: { kind: "agent", holderId: "ana" },
    });
    const events = eventsOf(fixture.values, started.project.id);
    // A commit from October: only a twelve-week read reaches it.
    expect(events.map((event) => event.title)).toContain("Add checkout");
    // Read by the record itself, so it stands behind the charts.
    const source = [...fixture.values.entries()].find(([path]) =>
      path.startsWith(`projectRecords/${started.project.id}/recordSources/`),
    );
    expect(source?.[1]).toMatchObject({ countsPublicly: true });
  });

  it("is idempotent by clientId and by repo, and never makes a second project", async () => {
    const fixture = createFirestoreFixture();
    const first = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    const again = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    const byRepo = await startProject(
      fixture.db,
      agent("ana"),
      { ...live, clientId: "other-id", repo: "ana/live" },
      now,
      deps(),
    );
    expect(again.project.id).toBe(first.project.id);
    expect(byRepo).toMatchObject({
      project: { id: first.project.id },
      started: false,
    });
    expect(projectDocs(fixture.values)).toHaveLength(1);
  });

  it("refuses a repo someone else's project holds before making anything, without saying whose", async () => {
    const fixture = createFirestoreFixture();
    await startProject(fixture.db, personGrant("ben"), live, now, deps());
    const mine = startProject(
      fixture.db,
      agent("ana"),
      { ...live, clientId: "mine" },
      now,
      deps(),
    );
    await expect(mine).rejects.toMatchObject({
      code: "taken",
      message: "ana/live already belongs to another project",
    });
    expect(projectDocs(fixture.values)).toHaveLength(1);
  });

  it("takes the repository's own description when no line is given", async () => {
    const fixture = createFirestoreFixture();
    const started = await startProject(
      fixture.db,
      agent("ana"),
      { ...live, line: "" },
      now,
      deps(),
    );
    expect(started.project.line).toBe("live does one thing");
    const [[, stored]] = projectDocs(fixture.values) as [[string, unknown]];
    expect(stored).toMatchObject({ line: "live does one thing" });
  });

  it("starts a repo GitHub doesn't show and says it can't read it", async () => {
    const fixture = createFirestoreFixture();
    const started = await startProject(
      fixture.db,
      agent("ana"),
      { ...live, clientId: "secret", repo: "ana/secret" },
      now,
      deps(),
    );
    expect(started.sources).toEqual([
      {
        kind: "repo",
        label: "ana/secret",
        history: "unreadable",
        confirm: null,
      },
    ]);
  });

  it("starts an idea with no source, and checks a site now", async () => {
    const fixture = createFirestoreFixture();
    const idea = await startProject(
      fixture.db,
      agent("ana"),
      { clientId: "idea", name: "Van", line: "", status: "active" },
      now,
      deps(),
    );
    expect(idea).toMatchObject({ started: true, sources: [] });
    const site = await startProject(
      fixture.db,
      agent("ana"),
      {
        clientId: "site",
        name: "Live site",
        line: "",
        status: "active",
        site: "https://live.example.com",
      },
      now,
      deps(),
    );
    expect(site.sources).toEqual([
      {
        kind: "site",
        label: "https://live.example.com/",
        history: "read",
        confirm: null,
      },
    ]);
  });
});

describe("who may start one", () => {
  it("refuses a key limited to some projects, one that can't record, and a paused start by a key", async () => {
    const fixture = createFirestoreFixture();
    const idea = {
      clientId: "c",
      name: "Van",
      line: "",
      status: "active" as const,
    };
    await expect(
      startProject(fixture.db, agent("ana", { projectIds: ["p1"] }), idea, now),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      startProject(fixture.db, agent("ana", { scopes: ["read"] }), idea, now),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      startProject(
        fixture.db,
        agent("ana"),
        { ...idea, status: "paused" },
        now,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(projectDocs(fixture.values)).toHaveLength(0);
  });

  it("refuses a repo from a key that can't attach sources, before making anything", async () => {
    const fixture = createFirestoreFixture();
    await expect(
      startProject(
        fixture.db,
        agent("ana", { scopes: ["read", "record"] }),
        live,
        now,
        deps(),
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(projectDocs(fixture.values)).toHaveLength(0);
  });

  it("stops the moment the person revokes the key", async () => {
    const fixture = createFirestoreFixture();
    const { key, token } = await mintAgentKey(
      fixture.db,
      "ana",
      {
        label: "Claude",
        scopes: ["read", "record", "sources"],
        projectIds: null,
      },
      now,
    );
    const grant = await verifyAgentKey(fixture.db, token, now);
    expect(grant?.principalId).toBe("ana");
    await revokeAgentKey(fixture.db, "ana", key.id, now);
    expect(await verifyAgentKey(fixture.db, token, now)).toBeNull();
  });

  it("leaves deleting to the person, and deleting frees the repo to start again", async () => {
    const fixture = createFirestoreFixture();
    const first = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    await expect(
      deleteProject(fixture.db, agent("ana"), first.project.id),
    ).rejects.toMatchObject({ code: "forbidden" });
    await deleteProject(fixture.db, personGrant("ana"), first.project.id);
    expect(
      [...fixture.values.keys()].filter(
        (path) =>
          path.includes(first.project.id) ||
          path.startsWith("recordSourceKeys/"),
      ),
    ).toEqual([]);
    const again = await startProject(
      fixture.db,
      agent("ana"),
      { ...live, clientId: "again" },
      now,
      deps(),
    );
    expect(again.started).toBe(true);
  });
});

describe("attaching through an agent", () => {
  it("reads the repo now, not at night", async () => {
    const fixture = createFirestoreFixture();
    const idea = await startProject(
      fixture.db,
      agent("ana"),
      { clientId: "idea", name: "Van", line: "", status: "active" },
      now,
    );
    const attached = await attachAndRead(
      fixture.db,
      agent("ana"),
      idea.project.id,
      { kind: "repo", ref: "ana/live", countsPublicly: true },
      now,
      deps(),
    );
    expect(attached.history).toBe("read");
    expect(
      eventsOf(fixture.values, idea.project.id).map((event) => event.title),
    ).toContain("Add checkout");
  });
});

describe("the plan before a start", () => {
  it("says new, yours, taken or invalid by the rule a start uses, and writes nothing", async () => {
    const fixture = createFirestoreFixture();
    const mine = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    await startProject(
      fixture.db,
      personGrant("ben"),
      { ...live, clientId: "ben", repo: "ana/tool" },
      now,
      deps(),
    );
    const idea = await startProject(
      fixture.db,
      agent("ana"),
      { clientId: "idea:van", name: "Van", line: "", status: "active" },
      now,
    );
    const before = JSON.stringify([...fixture.values.entries()]);
    const plan = (input: Parameters<typeof planStart>[2]) =>
      planStart(fixture.db, agent("ana"), input, deps());

    expect(await plan({ clientId: "x", repo: "ana/fresh" })).toMatchObject({
      status: "new",
      wanted: [{ kind: "repo", label: "ana/fresh" }],
    });
    expect(
      await plan({ clientId: "x", repo: "https://github.com/ana/live" }),
    ).toMatchObject({
      status: "yours",
      project: { id: mine.project.id, name: "Live" },
    });
    // The same clientId is the same project, sources or not.
    expect(await plan({ clientId: "idea:van" })).toMatchObject({
      status: "yours",
      project: { id: idea.project.id },
    });
    expect(await plan({ clientId: "x", repo: "ana/tool" })).toEqual({
      status: "taken",
      wanted: expect.any(Array),
      note: "ana/tool already belongs to another project",
    });
    expect(await plan({ clientId: "x", repo: "not a repo" })).toEqual({
      status: "invalid",
      note: "Use owner/name or a repository URL",
    });
    expect(
      await plan({ clientId: "x", site: "ftp://live.example.com" }),
    ).toEqual({
      status: "invalid",
      note: "site: use a public http(s) address",
    });
    expect(JSON.stringify([...fixture.values.entries()])).toBe(before);
  });

  it("works for a key that only reads, which could never start one", async () => {
    const fixture = createFirestoreFixture();
    await startProject(fixture.db, agent("ana"), live, now, deps());
    const reader = agent("ana", { scopes: ["read"] });
    expect(
      await planStart(fixture.db, reader, { repo: "ana/live" }, deps()),
    ).toMatchObject({ status: "yours", project: { name: "Live" } });
    expect(
      await planStart(fixture.db, reader, { repo: "ana/new" }, deps()),
    ).toMatchObject({ status: "new" });
  });
});
