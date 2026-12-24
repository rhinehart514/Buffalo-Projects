import { generateKeyPairSync } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { ActorGrant } from "../core";
import { listReadableProjectIds } from "../sourceReadStore";
import {
  deleteProject,
  mintAgentKey,
  personGrant,
  revokeAgentKey,
  verifyAgentKey,
} from "../store";
import { readProjectPage } from "../publicRead";
import { readProjectReadings } from "../readings";
import { attachAndRead, planStart, startProject } from "./start";
import { fakeWeb, json, repoAnswer, signedInToGitHub, text } from "./testWeb";

import { forgetAddressChecks } from "@/projectRecord/check/addressCheck";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-08T12:00:00.000Z");
/** A first read goes back twelve weeks. */
const history = "2026-09-15T12:00:00.000Z";
const later = new Date("2026-12-08T13:00:00.000Z");

function web(description?: string) {
  return fakeWeb({
    "https://api.github.com/repos/ana/live": json(
      repoAnswer("ana/live", description ? { description } : {}),
    ),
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

function deps(description?: string) {
  const w = web(description);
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
    await signedInToGitHub(fixture.db, "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
    // Ben signed in with the GitHub account the repository sits under.
    await signedInToGitHub(fixture.db, "ben", "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
        install: null,
      },
    ]);
  });

  it("starts an idea with no source, and checks a site now", async () => {
    const fixture = createFirestoreFixture();
    await signedInToGitHub(fixture.db, "ana");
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
        install: null,
      },
    ]);
  });
});

describe("who may start one", () => {
  it("refuses a key limited to some projects, one that can't record, and a paused start by a key", async () => {
    const fixture = createFirestoreFixture();
    await signedInToGitHub(fixture.db, "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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

describe("a repository its person isn't shown to own", () => {
  const ask = {
    code: expect.stringMatching(/^bp-[a-z0-9]{6}$/u),
    service: "GitHub",
    place: "the repository's description",
  };
  const liveRef = {
    kind: "repo" as const,
    ref: live.repo,
    countsPublicly: true,
  };

  it("is read for its own people the same day, asks for its code, and blocks nobody", async () => {
    const fixture = createFirestoreFixture();
    // Cy signed in by email: nothing says ana/live is theirs.
    const cy = await startProject(fixture.db, agent("cy"), live, now, deps());
    expect(cy.sources).toEqual([
      {
        kind: "repo",
        label: "ana/live",
        history: "read",
        confirm: ask,
        install: null,
      },
    ]);
    expect(
      eventsOf(fixture.values, cy.project.id).filter(
        (e) => e.kind === "commit",
      ),
    ).toHaveLength(1);
    // It counts for Cy, and for nobody Cy shows the project to.
    const own = await readProjectReadings(
      fixture.db,
      agent("cy"),
      cy.project.id,
      now,
      { privateSources: true },
    );
    const shown = await readProjectReadings(
      fixture.db,
      agent("cy"),
      cy.project.id,
      now,
    );
    expect(own.connected).toContain("repo");
    expect(shown.connected).not.toContain("repo");
    // Cy's own page: the commits moved it to Building, and the repository
    // is listed once, with what it asks.
    fixture.seed("builders/cy", {
      name: "Cy",
      handle: "cy",
      privacy: "public",
    });
    fixture.seed("handleIndex/cy", { uid: "cy" });
    const page = await readProjectPage(
      fixture.db,
      "cy",
      cy.project.id,
      "cy",
      now,
    );
    expect(page?.project.stage).toBe("building");
    expect(page?.project.sources).toEqual([
      {
        kind: "repo",
        label: "ana/live",
        url: "https://github.com/ana/live",
        confirm: { ...ask, taken: false },
      },
    ]);
    // Dee can start the same repository, and both are still read at night.
    const dee = await startProject(fixture.db, agent("dee"), live, now, deps());
    expect(dee.started).toBe(true);
    expect(await listReadableProjectIds(fixture.db)).toEqual(
      [cy.project.id, dee.project.id].sort(),
    );
    // Starting it again is still Cy's own project.
    await expect(
      planStart(fixture.db, agent("cy"), { repo: live.repo }, deps()),
    ).resolves.toMatchObject({
      status: "yours",
      project: { id: cy.project.id },
    });
  });

  it("goes to the person who signed in with its GitHub account, and the other copy comes off", async () => {
    const fixture = createFirestoreFixture();
    const cy = await startProject(fixture.db, agent("cy"), live, now, deps());
    await signedInToGitHub(fixture.db, "ana");
    const ana = await startProject(fixture.db, agent("ana"), live, now, deps());
    expect(ana.sources).toMatchObject([{ history: "read", confirm: null }]);
    await expect(
      attachAndRead(
        fixture.db,
        agent("cy"),
        cy.project.id,
        liveRef,
        later,
        deps(),
      ),
    ).rejects.toMatchObject({ code: "taken" });
    expect(await listReadableProjectIds(fixture.db)).toEqual([ana.project.id]);
    await expect(
      startProject(fixture.db, agent("dee"), live, later, deps()),
    ).rejects.toMatchObject({ code: "taken" });
  });

  it("holds its address once its description shows the code", async () => {
    const fixture = createFirestoreFixture();
    const cy = await startProject(fixture.db, agent("cy"), live, now, deps());
    const code = cy.sources[0]?.confirm?.code ?? "";
    const checked = await attachAndRead(
      fixture.db,
      agent("cy"),
      cy.project.id,
      liveRef,
      later,
      deps(`Live does one thing ${code}`),
    );
    expect(checked).toMatchObject({ history: "read", confirm: null });
    expect(checked.source.proof).toBeUndefined();
    const shown = await readProjectReadings(
      fixture.db,
      agent("cy"),
      cy.project.id,
      later,
    );
    expect(shown.connected).toContain("repo");
    await expect(
      startProject(fixture.db, agent("dee"), live, later, deps()),
    ).rejects.toMatchObject({ code: "taken" });
  });

  it("is attached as a repository when an agent sends its address as a site", async () => {
    const fixture = createFirestoreFixture();
    const cy = await startProject(
      fixture.db,
      agent("cy"),
      { ...live, repo: undefined, site: live.repo },
      now,
      deps(),
    );
    expect(cy.sources[0]).toMatchObject({
      kind: "repo",
      label: "ana/live",
    });
  });

  it("becomes theirs when they sign in with its GitHub account afterwards", async () => {
    const fixture = createFirestoreFixture();
    const ana = await startProject(fixture.db, agent("ana"), live, now, deps());
    expect(ana.sources[0]?.confirm).toEqual(ask);
    await signedInToGitHub(fixture.db, "ana");
    const again = await attachAndRead(
      fixture.db,
      agent("ana"),
      ana.project.id,
      liveRef,
      later,
      deps(),
    );
    expect(again).toMatchObject({ confirm: null });
    expect(again.source.proof).toBeUndefined();
    expect(await listReadableProjectIds(fixture.db)).toEqual([ana.project.id]);
  });
});

describe("a private repository", () => {
  const githubApp = {
    appId: "4242",
    slug: "buffalo-projects",
    privateKey: generateKeyPairSync("rsa", {
      modulusLength: 2048,
    }).privateKey.export({ type: "pkcs1", format: "pem" }),
  };
  const secret = {
    ...live,
    clientId: "github:ana/secret",
    repo: "ana/secret",
  };
  const install = "https://github.com/apps/buffalo-projects/installations/new";

  /** GitHub with ana/secret private: it answers only our app and its token. */
  function privateDeps() {
    const api = "https://api.github.com";
    const w = fakeWeb({
      [`${api}/repos/ana/secret/installation`]: json({ id: 7 }),
      [`${api}/app/installations/7/access_tokens`]: json({ token: "ghs_one" }),
      [`${api}/repos/ana/secret/collaborators/ana/permission`]: json({
        permission: "admin",
        user: { id: 11 },
      }),
      [`${api}/repos/ana/secret/collaborators/cy/permission`]: json({
        permission: "none",
      }),
      [`${api}/repos/ana/secret`]: json(
        repoAnswer("ana/secret", { homepage: null, private: true }),
      ),
      [`${api}/repos/ana/secret/commits?since=${history}&per_page=100`]: json([
        {
          sha: "bbbbbbb1",
          html_url: "https://github.com/ana/secret/commit/bbbbbbb1",
          commit: {
            message: "Ship the quiet part",
            author: { date: "2026-10-07T10:00:00Z" },
          },
        },
      ]),
    });
    const fetcher: typeof fetch = (input, init) => {
      const asked = new Headers(init?.headers).get("Authorization") ?? "";
      const asApp = /\/installation$|\/access_tokens$/u.test(String(input));
      return asApp || asked === "Bearer ghs_one"
        ? w.fetch(input, init)
        : Promise.resolve(new Response(null, { status: 404 }));
    };
    return { fetcher, token: null, site: w.site, githubApp };
  }

  it("is read as our GitHub App for the person GitHub says can read it, and counts for their people only", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("users/ana", { githubLogin: "ana", githubId: 11 });
    const started = await startProject(
      fixture.db,
      agent("ana"),
      secret,
      now,
      privateDeps(),
    );
    expect(started.sources).toEqual([
      {
        kind: "repo",
        label: "ana/secret",
        history: "read",
        confirm: null,
        install: null,
      },
    ]);
    expect(
      eventsOf(fixture.values, started.project.id).map((e) => e.title),
    ).toContain("Ship the quiet part");
    // Private on GitHub, so private here: never a public page or a team's table.
    const source = [...fixture.values.entries()].find(([path]) =>
      path.startsWith(`projectRecords/${started.project.id}/recordSources/`),
    );
    expect(source?.[1]).toMatchObject({ countsPublicly: false });
    const own = await readProjectReadings(
      fixture.db,
      agent("ana"),
      started.project.id,
      now,
      { privateSources: true },
    );
    const shown = await readProjectReadings(
      fixture.db,
      agent("ana"),
      started.project.id,
      now,
    );
    expect(own.connected).toContain("repo");
    expect(shown.connected).not.toContain("repo");
  });

  it("stays unread for someone GitHub gives no access, with where the app is installed", async () => {
    const fixture = createFirestoreFixture();
    // Cy signed in with GitHub, but ana/secret isn't theirs to read.
    fixture.seed("users/cy", { githubLogin: "cy", githubId: 12 });
    const started = await startProject(
      fixture.db,
      agent("cy"),
      secret,
      now,
      privateDeps(),
    );
    expect(started.sources).toMatchObject([
      { label: "ana/secret", history: "unreadable", install },
    ]);
    expect(
      eventsOf(fixture.values, started.project.id).filter(
        (e) => e.kind === "commit",
      ),
    ).toEqual([]);
  });
});

describe("attaching through an agent", () => {
  it("reads the repo now, not at night", async () => {
    const fixture = createFirestoreFixture();
    await signedInToGitHub(fixture.db, "ana");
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
      { kind: "repo", ref: live.repo, countsPublicly: true },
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
    await signedInToGitHub(fixture.db, "ana");
    const mine = await startProject(
      fixture.db,
      agent("ana"),
      live,
      now,
      deps(),
    );
    await signedInToGitHub(fixture.db, "ben", "ana");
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
    await signedInToGitHub(fixture.db, "ana");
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
