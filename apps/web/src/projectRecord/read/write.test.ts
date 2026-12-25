import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { agentHelp } from "../agentHelp";
import { readSourcedEvents } from "../sourceReadStore";
import { personGrant, readProjectSources } from "../store";

import { addRepoProject } from "./claim";
import { backfillRepoHistory } from "./refresh";
import { fakeWeb, json, repoAnswer } from "./testWeb";
import { historySince, readRepoInto, writeRepoRead } from "./write";

import { forgetAddressChecks } from "@/projectRecord/check/addressCheck";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-12-08T12:00:00.000Z");
const history = "2026-09-15T12:00:00.000Z";
const month = "2026-11-08T12:00:00.000Z";
const commitsUrl = (since: string) =>
  `https://api.github.com/repos/ana/live/commits?since=${since}&per_page=100`;
const TRAILER = "\n\nCo-Authored-By: Claude <noreply@anthropic.com>";
const commit = (sha: string, at: string, message: string) => ({
  sha,
  html_url: `https://github.com/ana/live/commit/${sha}`,
  commit: { message, author: { date: at } },
});
const recent = commit("aaaaaaa1", "2026-12-07T10:00:00Z", `Fix it${TRAILER}`);
const old = commit("aaaaaaa0", "2026-10-01T10:00:00Z", `Start${TRAILER}`);

type Answer = Parameters<typeof json>[0];

function web(commitsSince: Readonly<Record<string, readonly Answer[]>>) {
  return fakeWeb({
    "https://api.github.com/repos/ana/live": json(
      repoAnswer("ana/live", { homepage: null }),
    ),
    ...Object.fromEntries(
      Object.entries(commitsSince).map(([since, list]) => [
        commitsUrl(since),
        json(list),
      ]),
    ),
    "https://api.github.com/repos/ana/live/deployments?per_page=100": json([
      {
        id: 9,
        environment: "Preview – live",
        created_at: "2026-12-06T00:00:00Z",
      },
      {
        id: 8,
        environment: "Production – live",
        created_at: "2026-12-05T00:00:00Z",
      },
    ]),
  });
}

beforeEach(() => forgetAddressChecks());
afterEach(() => vi.restoreAllMocks());

describe("where a repository read starts", () => {
  it("goes back twelve weeks the first time or when asked, else 30 days or a week before the last read", () => {
    expect(historySince(now, null).toISOString()).toBe(history);
    expect(historySince(now, now.toISOString(), true).toISOString()).toBe(
      history,
    );
    expect(historySince(now, now.toISOString()).toISOString()).toBe(month);
    expect(historySince(now, "2026-10-20T12:00:00.000Z").toISOString()).toBe(
      "2026-10-13T12:00:00.000Z",
    );
    expect(historySince(now, "2025-01-01T00:00:00Z").toISOString()).toBe(
      history,
    );
  });
});

describe("writing twelve weeks of a repository", () => {
  async function project() {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    // Ana signed in with GitHub: repositories under her login are hers.
    fixture.seed("users/ana", { githubLogin: "ana" });
    // The first read: everything twelve weeks back.
    const first = web({ [history]: [recent, old] });
    const { projectId } = await addRepoProject(
      fixture.db,
      "ana",
      "ana/live",
      now,
      { fetcher: first.fetch, token: null, site: first.site },
    );
    const { sources } = await readProjectSources(
      fixture.db,
      personGrant("ana"),
      projectId,
    );
    return { fixture, projectId, source: sources[0]! };
  }

  it("writes commits, agent help and only production deploys, and nothing the second time", async () => {
    const { fixture, projectId, source } = await project();
    const events = await readSourcedEvents(
      fixture.db,
      personGrant("ana"),
      projectId,
      new Date(history),
      new Set(["commit", "deploy"]),
    );
    expect(events.map((e) => [e.kind, e.title])).toEqual([
      ["commit", "Start"],
      ["deploy", "Deployed to Production – live"],
      ["commit", "Fix it"],
    ]);
    expect(
      events.filter((e) => e.kind === "commit").map((e) => e.data),
    ).toEqual([{ agents: ["Claude"] }, { agents: ["Claude"] }]);
    expect(agentHelp(events, now).overall).toBe(1);

    const again = web({ [history]: [recent, old] });
    const rerun = await readRepoInto(
      fixture.db,
      "ana",
      projectId,
      source,
      "ana/live",
      now,
      { fetcher: again.fetch, token: null, fullHistory: true },
    );
    expect(rerun).toMatchObject({ events: 0, agentsAdded: 0, capped: false });
  });

  it("adds agent help to commits read before it was kept, once", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    // Ana signed in with GitHub: repositories under her login are hers.
    fixture.seed("users/ana", { githubLogin: "ana" });
    const first = web({ [history]: [] });
    const { projectId } = await addRepoProject(
      fixture.db,
      "ana",
      "ana/live",
      now,
      { fetcher: first.fetch, token: null, site: first.site },
    );
    const { sources } = await readProjectSources(
      fixture.db,
      personGrant("ana"),
      projectId,
    );
    const source = sources[0]!;
    // What the reader wrote before 12/14: the commit, with no agents.
    const before = await writeRepoRead(
      fixture.db,
      "ana",
      projectId,
      source,
      {
        ...repoAnswerDetail(),
        commits: [
          {
            sha: "aaaaaaa1",
            message: "Fix it",
            at: "2026-12-07T10:00:00.000Z",
            url: "https://github.com/ana/live/commit/aaaaaaa1",
            agents: [],
          },
        ],
      },
      now,
    );
    expect(before.events).toBe(1);

    const backfill = web({ [history]: [recent, old] });
    const deps = { fetcher: backfill.fetch, token: null, fullHistory: true };
    const read = await readRepoInto(
      fixture.db,
      "ana",
      projectId,
      source,
      "ana/live",
      now,
      deps,
    );
    // The older commit is new; the earlier one gains its agent.
    expect(read).toMatchObject({ events: 1, agentsAdded: 1 });
    const commits = await readSourcedEvents(
      fixture.db,
      personGrant("ana"),
      projectId,
      new Date(history),
      new Set(["commit"]),
    );
    expect(commits.map((e) => e.data)).toEqual([
      { agents: ["Claude"] },
      { agents: ["Claude"] },
    ]);
    const twice = await readRepoInto(
      fixture.db,
      "ana",
      projectId,
      source,
      "ana/live",
      now,
      deps,
    );
    expect(twice).toMatchObject({ events: 0, agentsAdded: 0 });
  });

  it("reads a night from the last read, not the whole twelve weeks", async () => {
    const { fixture, projectId, source } = await project();
    const night = web({ [month]: [recent] });
    const read = await readRepoInto(
      fixture.db,
      "ana",
      projectId,
      source,
      "ana/live",
      now,
      { fetcher: night.fetch, token: null },
    );
    expect(read.events).toBe(0);
    expect(night.calls.map((c) => c.url)).toContain(commitsUrl(month));
  });
});

describe("the one-time backfill", () => {
  async function twoProjects() {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/ana", { name: "Ana", status: "active" });
    // Ana signed in with GitHub: repositories under her login are hers.
    fixture.seed("users/ana", { githubLogin: "ana" });
    // Both were first read before twelve weeks were: only the last month.
    for (const name of ["live", "tool"]) {
      const first = fakeWeb({
        [`https://api.github.com/repos/ana/${name}`]: json(
          repoAnswer(`ana/${name}`, { homepage: null }),
        ),
        [`https://api.github.com/repos/ana/${name}/commits?since=${history}&per_page=100`]:
          json([]),
      });
      await addRepoProject(fixture.db, "ana", `ana/${name}`, now, {
        fetcher: first.fetch,
        token: null,
        site: first.site,
      });
    }
    const full = fakeWeb(
      Object.fromEntries(
        ["live", "tool"].flatMap((name) => [
          [
            `https://api.github.com/repos/ana/${name}`,
            json(repoAnswer(`ana/${name}`, { homepage: null })),
          ],
          [
            `https://api.github.com/repos/ana/${name}/commits?since=${history}&per_page=100`,
            json([
              {
                ...old,
                sha: `${name}0001`,
                html_url: `https://github.com/ana/${name}/commit/${name}0001`,
              },
            ]),
          ],
        ]),
      ),
    );
    return { fixture, full };
  }

  it("counts what it would write on a dry run, and writes nothing", async () => {
    const { fixture, full } = await twoProjects();
    const documents = fixture.values.size;
    const dry = await backfillRepoHistory(fixture.db, now, {
      execute: false,
      fetcher: full.fetch,
      token: null,
    });
    expect(dry).toMatchObject({
      projects: 2,
      repos: 2,
      commits: 2,
      agentCommits: 2,
      events: 2,
      done: true,
    });
    expect(fixture.values.size).toBe(documents);
  });

  it("writes, carries on where it stopped, and adds nothing the second time", async () => {
    const { fixture, full } = await twoProjects();
    const deps = { execute: true, fetcher: full.fetch, token: null };
    const first = await backfillRepoHistory(fixture.db, now, {
      ...deps,
      limit: 1,
    });
    expect(first).toMatchObject({ projects: 1, events: 1, done: false });
    const rest = await backfillRepoHistory(fixture.db, now, deps);
    expect(rest).toMatchObject({ projects: 1, events: 1, done: true });
    const again = await backfillRepoHistory(fixture.db, now, deps);
    expect(again).toMatchObject({ projects: 2, events: 0, agentsAdded: 0 });
  });

  it("stops when GitHub says stop, and starts there next time", async () => {
    const { fixture } = await twoProjects();
    const stopped = await backfillRepoHistory(fixture.db, now, {
      execute: true,
      fetcher: async () => new Response(null, { status: 403 }),
      token: null,
    });
    expect(stopped).toMatchObject({ projects: 0, limited: true, done: false });
  });
});

function repoAnswerDetail() {
  return {
    fullName: "ana/live",
    name: "live",
    owner: "ana",
    url: "https://github.com/ana/live",
    description: null,
    homepage: null,
    topics: [],
    language: null,
    license: null,
    // As the first read saw them: no measure changes.
    stars: 4,
    openIssues: 1,
    pushedAt: null,
    fork: false,
    archived: false,
    since: history,
    commits: [],
    commitsCapped: false,
    release: null,
    releases: [],
    deployments: [],
    contributors: null,
    picture: null,
    packages: [],
    readAt: now.toISOString(),
    limited: false,
  };
}
