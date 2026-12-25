import { generateKeyPairSync } from "node:crypto";

import { handoffCreateSchema, type DoneWhen } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { sourceFactsOf } from "../evidenceStore";
import {
  createHandoff,
  listProjectHandoffs,
  readHandoff,
} from "../handoffStore";
import {
  attachSource,
  changeProjectMembers,
  createProject,
  deleteProject,
  detachSource,
  personGrant,
} from "../store";

import { fakeWeb, json, repoAnswer, status } from "./testWeb";
import { readRepoInto } from "./write";

import { createFirestoreFixture } from "@/test/firestoreFixture";

// A handoff tied to an issue or a pull request, from handing it off to the
// repository read that closes it, and who sees what that read kept.

const T0 = new Date("2026-12-15T12:00:00.000Z");
const NIGHT = new Date("2026-12-16T06:00:00.000Z");
const CLOSED = "2026-12-15T20:00:00Z";
const API = "https://api.github.com/repos/kiln/app";
const ISSUES = `${API}/issues?state=open&per_page=100`;
const PULLS = `${API}/pulls?state=open&per_page=100`;
const ana = personGrant("ana");

const issue = (number: number, more = {}) => ({
  number,
  title: `Login is broken ${number}`,
  html_url: `https://github.com/kiln/app/issues/${number}`,
  created_at: "2026-12-10T00:00:00Z",
  state: "open",
  assignees: [{ login: "cy" }],
  ...more,
});
const pull = (number: number, more = {}) => ({
  ...issue(number, { title: `Fix ${number}`, assignees: [] }),
  html_url: `https://github.com/kiln/app/pull/${number}`,
  ...more,
});

type Routes = Parameters<typeof fakeWeb>[0];
const open = (routes: Routes = {}): Routes => ({
  [API]: json(repoAnswer("kiln/app", { homepage: null })),
  [ISSUES]: json([issue(4)]),
  [PULLS]: json([]),
  ...routes,
});

async function setup() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  const project = await createProject(
    db,
    ana,
    { name: "Kiln", line: "", status: "active" },
    T0,
  );
  await changeProjectMembers(db, ana, project.id, { add: { bo: "owner" } }, T0);
  const repo = await attachSource(
    db,
    ana,
    project.id,
    { kind: "repo", ref: "kiln/app", countsPublicly: false },
    T0,
  );
  const hand = (clientId: string, doneWhen: DoneWhen) =>
    createHandoff(
      db,
      ana,
      project.id,
      handoffCreateSchema.parse({
        clientId,
        ask: "Fix the login bug",
        to: { kind: "person", id: "bo" },
        doneWhen,
      }),
      T0,
    );
  const read = (routes: Routes, deps = {}) =>
    readRepoInto(db, "ana", project.id, repo, "kiln/app", NIGHT, {
      fetcher: fakeWeb(routes).fetch,
      token: null,
      githubApp: null,
      ...deps,
    });
  const list = () =>
    listProjectHandoffs(db, ana, project.id, { openOnly: true }, NIGHT);
  return { db, projectId: project.id, repo, hand, read, list };
}

async function factsOf(db: Firestore, projectId: string) {
  const snap = await sourceFactsOf(db, projectId).get();
  return JSON.stringify(snap.docs.map((doc) => doc.data()));
}

describe("a handoff tied to an issue or pull request", () => {
  it("closes itself on the read that shows the issue closed", async () => {
    const { db, repo, hand, read, list } = await setup();
    const made = await hand("h1", {
      kind: "issue",
      sourceId: repo.id,
      number: 2,
    });
    expect(made.closesWhen).toBe("issue #2 on kiln/app closing");
    await read(open({ [`${API}/issues/2`]: json(issue(2)) }));
    expect((await readHandoff(db, ana, made.id, NIGHT)).state).toBe(
      "submitted",
    );
    expect(
      (await list()).closers.map(({ doneWhen }) => doneWhen),
    ).toContainEqual({ kind: "issue", sourceId: repo.id, number: 4 });

    const closed = open({
      [`${API}/issues/2`]: json(
        issue(2, { state: "closed", closed_at: CLOSED }),
      ),
    });
    expect((await read(closed)).events).toBe(1);
    expect(await readHandoff(db, ana, made.id, NIGHT)).toMatchObject({
      state: "completed",
      closedBy: "evidence",
      evidence: {
        title: "Closed issue #2: Login is broken 2",
        url: "https://github.com/kiln/app/issues/2",
      },
    });
    // The next night has nothing left to look up.
    expect((await read(closed)).events).toBe(0);
  });

  it("closes on a merge and stays open when the pull request is only closed", async () => {
    const { db, repo, hand, read, list } = await setup();
    const merged = await hand("h1", {
      kind: "merge",
      sourceId: repo.id,
      number: 5,
    });
    const dropped = await hand("h2", {
      kind: "merge",
      sourceId: repo.id,
      number: 6,
    });
    await read(
      open({
        [`${API}/pulls/5`]: json(
          pull(5, { state: "closed", closed_at: CLOSED, merged_at: CLOSED }),
        ),
        [`${API}/pulls/6`]: json(
          pull(6, { state: "closed", closed_at: CLOSED, merged_at: null }),
        ),
      }),
    );
    expect((await readHandoff(db, ana, merged.id, NIGHT)).evidence?.title).toBe(
      "Merged pull request #5: Fix 5",
    );
    expect((await readHandoff(db, ana, dropped.id, NIGHT)).state).toBe(
      "submitted",
    );
    const { waitingOn } = await list();
    expect(waitingOn.groups[0]?.items[0]?.note).toBe(
      "Pull request #6 was closed without merging, so this stays open",
    );
  });

  it("is refused on a source that isn't a GitHub repository of the project's", async () => {
    const { hand } = await setup();
    await expect(
      hand("h1", { kind: "issue", sourceId: "nope", number: 2 }),
    ).rejects.toMatchObject({ code: "invalid" });
  });
});

describe("what a read of open work keeps", () => {
  it("answers the project's own people only", async () => {
    const { db, projectId, read, list } = await setup();
    await read(open());
    expect((await list()).waitingOn.groups).toMatchObject([
      { who: { name: "@cy" }, items: [{ title: "#4 Login is broken 4" }] },
    ]);
    await expect(
      listProjectHandoffs(
        db,
        personGrant("eve"),
        projectId,
        { openOnly: true },
        NIGHT,
      ),
    ).rejects.toThrow();
  });

  it("goes when the repository is taken off, stops being ours to read, or the project is deleted", async () => {
    const off = await setup();
    await off.read(open());
    expect(await factsOf(off.db, off.projectId)).toContain("Login is broken");
    await detachSource(off.db, ana, off.projectId, off.repo.id, NIGHT);
    expect(await factsOf(off.db, off.projectId)).toBe("[]");

    const gone = await setup();
    await gone.read(open());
    await expect(gone.read({ [API]: status(404) })).rejects.toThrow();
    expect(await factsOf(gone.db, gone.projectId)).not.toContain(
      "Login is broken",
    );

    const deleted = await setup();
    await deleted.read(open());
    await deleteProject(deleted.db, ana, deleted.projectId, NIGHT);
    expect(await factsOf(deleted.db, deleted.projectId)).toBe("[]");
  });

  it("reads a private repository's commits as before when the app may not see its issues, and says what is missing", async () => {
    const { db, projectId, repo, hand, list } = await setup();
    await db.collection("users").doc("ana").set({
      githubLogin: "ana",
      githubId: 11,
    });
    const made = await hand("h1", {
      kind: "issue",
      sourceId: repo.id,
      number: 2,
    });
    const app = {
      appId: "1",
      slug: "app",
      privateKey: generateKeyPairSync("rsa", { modulusLength: 2048 })
        .privateKey.export({ type: "pkcs1", format: "pem" })
        .toString(),
    };
    const readAs = async (permissions: Record<string, string>) => {
      const web = fakeWeb({
        ...open({
          [API]: json(
            repoAnswer("kiln/app", { private: true, homepage: null }),
          ),
          [`${API}/issues/2`]: json(
            issue(2, { state: "closed", closed_at: CLOSED }),
          ),
        }),
        [`${API}/installation`]: json({ id: 7 }),
        "https://api.github.com/app/installations/7/access_tokens": json({
          token: "ghs_one",
          permissions,
        }),
        [`${API}/collaborators/ana/permission`]: json({
          permission: "admin",
          user: { id: 11 },
        }),
      });
      // GitHub shows a private repository only to a token.
      const fetcher: typeof fetch = (input, init) =>
        new Headers(init?.headers).has("authorization")
          ? web.fetch(input, init)
          : Promise.resolve(new Response(null, { status: 404 }));
      const read = await readRepoInto(
        db,
        "ana",
        projectId,
        repo,
        "kiln/app",
        NIGHT,
        { fetcher, token: null, githubApp: app },
      );
      return { read, urls: web.calls.map(({ url }) => url) };
    };

    const today = await readAs({ contents: "read", metadata: "read" });
    expect(today.read.private).toBe(true);
    expect(today.urls.some((url) => /\/(issues|pulls)/u.test(url))).toBe(false);
    const { waitingOn } = await list();
    expect(waitingOn.notes).toEqual([
      "kiln/app is private, and our GitHub App may not see its issues and pull requests. Everything else we read there still works.",
    ]);
    expect(waitingOn.groups[0]?.items[0]?.note).toBe(
      "This can’t close by itself: we may not see issues there",
    );

    // Once the owner approves both, the next read closes it.
    await readAs({
      contents: "read",
      metadata: "read",
      issues: "read",
      pull_requests: "read",
    });
    expect((await readHandoff(db, ana, made.id, NIGHT)).state).toBe(
      "completed",
    );
    expect((await list()).waitingOn.notes).toEqual([]);
  });
});
