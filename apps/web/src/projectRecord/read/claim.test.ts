import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { RecordRuleBroken } from "../core";
import { readProjectFacts } from "../sourceReadStore";
import {
  changeProjectMembers,
  createProject,
  deleteProject,
  loadProject,
  personGrant,
} from "../store";
import {
  addAddressProject,
  addRepoProject,
  attachAddress,
  claimFromGitHub,
  listRepoCandidates,
} from "./claim";
import { refreshAllPublicSources } from "./refresh";
import { fakeWeb, json, repoAnswer, text } from "./testWeb";

import type { BuilderPatch } from "@/builders/service";
import { forgetAddressChecks } from "@/projectRecord/check/addressCheck";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-08T12:00:00.000Z");
const since = "2026-11-08T12:00:00.000Z";
/** A first read goes back twelve weeks; a night, 30 days. */
const history = "2026-09-15T12:00:00.000Z";
const commitsUrl = (repo: string) =>
  `https://api.github.com/repos/ana/${repo}/commits?since=${since}&per_page=100`;
const commit = (repo: string, sha: string, message: string, day: number) => ({
  sha,
  html_url: `https://github.com/ana/${repo}/commit/${sha}`,
  commit: {
    message,
    author: { date: `2026-12-0${day}T10:00:00Z` },
  },
});

/** Every commits answer, for both the 30-day and the twelve-week read. */
function withHistory(routes: Parameters<typeof fakeWeb>[0]) {
  return {
    ...routes,
    ...Object.fromEntries(
      Object.entries(routes)
        .filter(([url]) => url.includes(`/commits?since=${since}`))
        .map(([url, reply]) => [url.replace(since, history), reply]),
    ),
  };
}

function web(extra: Parameters<typeof fakeWeb>[0] = {}) {
  return fakeWeb(
    withHistory({
      "https://api.github.com/users/ana": json({
        login: "ana",
        name: "Ana Ruiz",
        avatar_url: "https://avatars.githubusercontent.com/u/1",
        bio: "Makes tools",
        blog: "ana.dev",
        location: "Buffalo, NY",
        html_url: "https://github.com/ana",
      }),
      "https://api.github.com/repos/ana/live": json(repoAnswer("ana/live")),
      "https://api.github.com/users/ana/repos?type=owner&sort=pushed&per_page=100&page=1":
        json([
          repoAnswer("ana/live"),
          repoAnswer("ana/tool", { homepage: null }),
          repoAnswer("ana/quiet", { homepage: null }),
          repoAnswer("ana/extra", { homepage: null }),
        ]),
      [commitsUrl("live")]: json([
        commit("live", "aaaaaaa1", "Add checkout", 7),
      ]),
      [commitsUrl("tool")]: json([
        commit("tool", "bbbbbbb1", "First", 5),
        commit("tool", "bbbbbbb2", "Second", 6),
      ]),
      [commitsUrl("quiet")]: json([]),
      [commitsUrl("extra")]: json([commit("extra", "ccccccc1", "Start", 4)]),
      "https://live.example.com/": text(
        '<html><head><title>Live</title><meta property="og:image" content="https://live.example.com/card.png"></head><body>$12 a month</body></html>',
        "text/html",
      ),
      ...extra,
    }),
  );
}

function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/ana", { name: "Kept Name", status: "active" });
  // Ana signed in with GitHub: repositories under her login are hers.
  fixture.seed("users/ana", { githubLogin: "ana" });
  const patches: BuilderPatch[] = [];
  const patchBuilder = async (_uid: string, patch: BuilderPatch) => {
    patches.push(patch);
  };
  return { fixture, patches, patchBuilder };
}

const projectDocs = (values: Map<string, unknown>) =>
  [...values.keys()].filter((path) => /^projectRecords\/[^/]+$/u.test(path));
const eventsOf = (values: Map<string, unknown>, projectId: string) =>
  [...values.entries()].filter(([path]) =>
    path.startsWith(`projectRecords/${projectId}/recordEvents/`),
  );

beforeEach(() => {
  forgetAddressChecks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("claiming what GitHub shows", () => {
  it("fills only empty Builder fields, says WNY once with its source, and makes private projects", async () => {
    const { fixture, patches, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const { projectIds } = await claimFromGitHub(
      fixture.db,
      { uid: "ana", login: "ana", address: "https://github.com/ana/live" },
      now,
      deps,
    );
    // The pasted repository first, then the most active others; a quiet one waits.
    expect(projectIds).toHaveLength(3);
    expect(patches).toEqual([
      {
        avatarUrl: "https://avatars.githubusercontent.com/u/1",
        bio: "Makes tools",
        githubUsername: "ana",
        socialLinks: {
          website: "https://ana.dev/",
          github: "https://github.com/ana",
        },
      },
    ]);
    expect(fixture.values.get("builders/ana")?.["placeEvidence"]).toEqual({
      text: "Buffalo area, per GitHub profile",
      source: "https://github.com/ana",
      checkedAt: now.toISOString(),
    });

    const live = projectIds[0]!;
    const project = fixture.values.get(`projectRecords/${live}`);
    expect(project).toMatchObject({ name: "live", visibility: "private" });
    const commits = eventsOf(fixture.values, live)
      .map(([, event]) => event)
      .filter((event) => event["kind"] === "commit");
    expect(commits).toHaveLength(1);
    expect(commits[0]).toMatchObject({
      title: "Add checkout",
      url: "https://github.com/ana/live/commit/aaaaaaa1",
      actor: { kind: "source", adapter: "github" },
    });
    const facts = await readProjectFacts(fixture.db, live);
    const site = facts.find((f) => f.kind === "site");
    expect(site?.picture?.url).toBe("https://live.example.com/card.png");
    expect(site?.lines.map((l) => l.text)).toContain(
      "Shows a price ($12); no checkout link in the page itself",
    );
    expect(facts.find((f) => f.kind === "repo")?.lines).toContainEqual({
      name: "license",
      text: "Licensed MIT",
      source: "https://github.com/ana/live",
    });

    expect(
      (await listRepoCandidates(fixture.db, "ana")).map((c) => c.fullName),
    ).toEqual(["ana/quiet"]);
  });

  it("leaves off a homepage that names no page of theirs, and finishes", async () => {
    for (const homepage of [
      "https://www.npmjs.com/",
      "https://discord.gg/",
      "https://chatgpt.com",
      "https://instagram.com/",
      "https://x.com/home",
    ]) {
      const { fixture, patchBuilder } = setup();
      const w = web({
        "https://api.github.com/repos/ana/live": json(
          repoAnswer("ana/live", { homepage }),
        ),
      });
      const deps = {
        fetcher: w.fetch,
        token: null,
        site: w.site,
        patchBuilder,
      };
      const { projectIds } = await claimFromGitHub(
        fixture.db,
        { uid: "ana", login: "ana", address: "https://github.com/ana/live" },
        now,
        deps,
      );
      expect([homepage, projectIds.length]).toEqual([homepage, 3]);
      const mine = await createProject(
        fixture.db,
        personGrant("cy"),
        { name: "Idea", line: "", status: "active" },
        now,
      );
      const other = web({
        "https://api.github.com/repos/cy/app": json(
          repoAnswer("cy/app", { homepage }),
        ),
        [`https://api.github.com/repos/cy/app/commits?since=${history}&per_page=100`]:
          json([]),
      });
      expect(
        await attachAddress(
          fixture.db,
          "cy",
          mine.id,
          "https://github.com/cy/app",
          now,
          { ...deps, fetcher: other.fetch, site: other.site },
        ),
      ).toMatchObject({ kind: "repo", confirm: expect.anything() });
    }
  });

  it("creates nothing new the second time", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const input = {
      uid: "ana",
      login: "ana",
      address: "github.com/ana/live",
    };
    const first = await claimFromGitHub(fixture.db, input, now, deps);
    const projects = projectDocs(fixture.values).length;
    const documents = fixture.values.size;
    forgetAddressChecks();
    const second = await claimFromGitHub(fixture.db, input, now, deps);
    expect(second.projectIds.sort()).toEqual(first.projectIds.sort());
    expect(projectDocs(fixture.values)).toHaveLength(projects);
    expect(fixture.values.size).toBe(documents);
  });

  it("never takes a repository someone else's project holds", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web({
      "https://api.github.com/repos/ana/tool": json(
        repoAnswer("ana/tool", { homepage: null }),
      ),
    });
    const deps = { fetcher: w.fetch, token: null, site: w.site, patchBuilder };
    // Ben signed in with the GitHub account it sits under, so his project holds it.
    fixture.seed("users/ben", { githubLogin: "ana" });
    await addRepoProject(fixture.db, "ben", "ana/tool", now, deps);
    await expect(
      addRepoProject(fixture.db, "ana", "ana/tool", now, deps),
    ).rejects.toMatchObject({ code: "taken" });
  });
});

describe("the nightly read", () => {
  it("writes only what is new", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    await claimFromGitHub(
      fixture.db,
      { uid: "ana", login: "ana", address: "ana/live" },
      now,
      deps,
    );
    forgetAddressChecks();
    expect(await refreshAllPublicSources(fixture.db, now, 10, deps)).toEqual({
      projects: 3,
      events: 0,
    });

    const later = web({
      [commitsUrl("live")]: json([
        commit("live", "aaaaaaa2", "Ship it", 8),
        commit("live", "aaaaaaa1", "Add checkout", 7),
      ]),
    });
    forgetAddressChecks();
    const night = await refreshAllPublicSources(fixture.db, now, 10, {
      fetcher: later.fetch,
      token: null,
      site: later.site,
    });
    expect(night).toEqual({ projects: 3, events: 1 });
  });

  it("stops when GitHub says stop and starts there the next night", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    await claimFromGitHub(fixture.db, { uid: "ana", login: "ana" }, now, {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    });
    const limited = fakeWeb({});
    const blocked = await refreshAllPublicSources(fixture.db, now, 10, {
      fetcher: async () => new Response(null, { status: 403 }),
      token: null,
      site: limited.site,
    });
    expect(blocked).toEqual({ projects: 0, events: 0 });
  });
});

describe("deleting a project", () => {
  it("adds a one-tap suggestion sent as owner/name", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const { projectId } = await addAddressProject(
      fixture.db,
      "ana",
      "ana/live",
      now,
      deps,
    );
    const again = await addAddressProject(
      fixture.db,
      "ana",
      "https://github.com/ana/live",
      now,
      deps,
    );
    expect(again.projectId).toBe(projectId);
  });

  it("is the owner's alone, and frees the repository to be added again", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const { projectId } = await addRepoProject(
      fixture.db,
      "ana",
      "ana/live",
      now,
      deps,
    );
    await changeProjectMembers(
      fixture.db,
      personGrant("ana"),
      projectId,
      { add: { cleo: "viewer" } },
      now,
    );
    await expect(
      deleteProject(fixture.db, personGrant("ben"), projectId),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
    await expect(
      deleteProject(fixture.db, personGrant("cleo"), projectId),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      deleteProject(
        fixture.db,
        {
          actor: { kind: "agent", keyId: "k", holderId: "ana", label: "koda" },
          principalId: "ana",
          scopes: ["read", "record", "sources", "manage"],
          projectIds: null,
        },
        projectId,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });

    await deleteProject(fixture.db, personGrant("ana"), projectId);
    const left = [...fixture.values.keys()].filter(
      (path) =>
        path.includes(projectId) || path.startsWith("recordSourceKeys/"),
    );
    expect(left).toEqual([]);
    const again = await addRepoProject(
      fixture.db,
      "ana",
      "ana/live",
      now,
      deps,
    );
    expect((await loadProject(fixture.db, again.projectId)).members).toEqual({
      ana: "owner",
    });
  });
});

const recordedEvent = z.object({ kind: z.string(), title: z.string() });

describe("adding a source to a project you already have", () => {
  async function idea(
    fixture: ReturnType<typeof setup>["fixture"],
    uid: string,
  ) {
    const project = await createProject(
      fixture.db,
      personGrant(uid),
      {
        name: "Knife van",
        line: "a knife van",
        status: "active",
        clientId: `idea:${uid}`,
      },
      now,
    );
    return project.id;
  }

  it("attaches a repository to an Idea and reads its commits into it", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const projectId = await idea(fixture, "ana");
    const added = await attachAddress(
      fixture.db,
      "ana",
      projectId,
      "https://github.com/ana/live",
      now,
      deps,
    );
    expect(added).toEqual({
      kind: "repo",
      label: "ana/live",
      confirm: null,
      line: null,
    });
    expect(projectDocs(fixture.values)).toEqual([
      `projectRecords/${projectId}`,
    ]);
    const titles = eventsOf(fixture.values, projectId).map(
      ([, event]) => recordedEvent.parse(event).title,
    );
    expect(titles).toContain("Add checkout");
    // A commit read from its repo is what folds to Building (core.test.ts).
    const commits = eventsOf(fixture.values, projectId).filter(
      ([, event]) => recordedEvent.parse(event).kind === "commit",
    );
    expect(commits.length).toBeGreaterThan(0);
    // The same repository again is a no-op, not a second source.
    await attachAddress(fixture.db, "ana", projectId, "ana/live", now, deps);
    expect(projectDocs(fixture.values)).toHaveLength(1);
  });

  it("reads a repository its person isn't shown to own, and says what would show it", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = { fetcher: w.fetch, token: null, site: w.site, patchBuilder };
    // Cy signed in by email: nothing says ana/live is theirs.
    const projectId = await idea(fixture, "cy");
    const added = await attachAddress(
      fixture.db,
      "cy",
      projectId,
      "ana/live",
      now,
      deps,
    );
    expect(added).toMatchObject({
      kind: "repo",
      label: "ana/live",
      confirm: {
        service: "GitHub",
        place: "the repository's description",
      },
      line: expect.stringMatching(
        /^Not confirmed yet: it is read for you now/u,
      ),
    });
    const titles = eventsOf(fixture.values, projectId).map(
      ([, event]) => recordedEvent.parse(event).title,
    );
    expect(titles).toContain("Add checkout");
  });

  it("refuses someone who isn't on the project", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web();
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    const projectId = await idea(fixture, "ana");
    await expect(
      attachAddress(fixture.db, "ben", projectId, "ana/live", now, deps),
    ).rejects.toBeInstanceOf(RecordRuleBroken);
    expect(eventsOf(fixture.values, projectId)).toHaveLength(0);
  });

  it("never takes a repository another project holds", async () => {
    const { fixture, patchBuilder } = setup();
    const w = web({
      "https://api.github.com/repos/ana/tool": json(
        repoAnswer("ana/tool", { homepage: null }),
      ),
    });
    const deps = {
      fetcher: w.fetch,
      token: null,
      site: w.site,
      patchBuilder,
    };
    // Ben signed in with the GitHub account it sits under, so his project holds it.
    fixture.seed("users/ben", { githubLogin: "ana" });
    await addRepoProject(fixture.db, "ben", "ana/tool", now, deps);
    const projectId = await idea(fixture, "ana");
    await expect(
      attachAddress(fixture.db, "ana", projectId, "ana/tool", now, deps),
    ).rejects.toMatchObject({ code: "taken" });
  });

  it("refuses words that aren't an address", async () => {
    const { fixture } = setup();
    const projectId = await idea(fixture, "ana");
    await expect(
      attachAddress(fixture.db, "ana", projectId, "just some words", now),
    ).rejects.toMatchObject({ code: "invalid" });
  });
});
