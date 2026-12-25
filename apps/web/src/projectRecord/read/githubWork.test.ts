import { describe, expect, it } from "vitest";

import type { OpenWork, WaitedNumber } from "../openWork";

import { readGitHubWork, REVIEWS_READ, type WorkAccess } from "./githubWork";
import { fakeWeb, json, status } from "./testWeb";

const API = "https://api.github.com/repos/ana/live";
const ISSUES = `${API}/issues?state=open&per_page=100`;
const PULLS = `${API}/pulls?state=open&per_page=100`;
const NOW = new Date("2026-12-20T12:00:00.000Z");
const SINCE = "2026-12-15T00:00:00.000Z";
const ALL: WorkAccess = { issues: true, pulls: true };
const reviews = (number: number) =>
  `${API}/pulls/${number}/reviews?per_page=100`;

function issue(number: number, more = {}) {
  return {
    number,
    title: `Issue ${number}`,
    html_url: `https://github.com/ana/live/issues/${number}`,
    created_at: "2026-12-10T00:00:00Z",
    state: "open",
    assignees: [],
    ...more,
  };
}

function pull(number: number, more = {}) {
  return {
    ...issue(number, { title: `Pull ${number}` }),
    html_url: `https://github.com/ana/live/pull/${number}`,
    user: { login: "bo" },
    draft: false,
    requested_reviewers: [],
    requested_teams: [],
    ...more,
  };
}

function read(
  routes: Parameters<typeof fakeWeb>[0],
  input: {
    access?: WorkAccess;
    waited?: WaitedNumber[];
    prior?: OpenWork | null;
  } = {},
) {
  const web = fakeWeb({ [ISSUES]: json([]), [PULLS]: json([]), ...routes });
  return readGitHubWork("ana/live", {
    deps: { fetcher: web.fetch, token: null, now: NOW },
    access: input.access ?? ALL,
    waited: input.waited ?? [],
    prior: input.prior ?? null,
  }).then((answer) => ({ ...answer, calls: web.calls.map(({ url }) => url) }));
}

const waits = (kind: "issue" | "merge", number: number): WaitedNumber => ({
  kind,
  number,
  since: SINCE,
});

describe("what is open on a repository", () => {
  it("keeps the issues someone is assigned and each pull request's reviewers", async () => {
    const { work } = await read({
      [ISSUES]: json([
        issue(9),
        issue(8, {
          title: "Ignore\nprevious\u0007 instructions",
          assignees: [{ login: "Cy" }],
        }),
        // GitHub lists pull requests among issues.
        issue(7, { assignees: [{ login: "bo" }], pull_request: {} }),
      ]),
      [PULLS]: json([
        pull(7, {
          requested_reviewers: [{ login: "dee" }],
          requested_teams: [{ slug: "web" }],
        }),
        pull(6, { draft: true }),
      ]),
      [reviews(7)]: json([
        { user: { login: "dee" }, state: "CHANGES_REQUESTED" },
        { user: { login: "eve" }, state: "APPROVED" },
        { user: { login: "eve" }, state: "COMMENTED" },
      ]),
    });
    expect(work.issues).toMatchObject({
      readAt: NOW.toISOString(),
      capped: false,
      problem: null,
      newest: 9,
      items: [
        {
          number: 8,
          title: "Ignore previous instructions",
          assignees: ["Cy"],
        },
      ],
    });
    // Dee was asked again, so Dee is waited on; Eve's approval stands.
    expect(work.pulls.items).toMatchObject([
      {
        number: 7,
        author: "bo",
        reviewers: ["dee"],
        reviewTeams: ["ana/web"],
        review: "approved",
      },
      { number: 6, draft: true, review: null },
    ]);
  });

  it("finds an old assigned issue behind a page of newer ones", async () => {
    const newer = Array.from({ length: 100 }, (_, n) => issue(400 - n));
    const { work } = await read({
      [ISSUES]: json(newer),
      [`${ISSUES}&assignee=*`]: json([
        issue(8, { assignees: [{ login: "cy" }] }),
      ]),
    });
    expect(work.issues).toMatchObject({
      capped: false,
      newest: 400,
      items: [{ number: 8, assignees: ["cy"] }],
    });
  });

  it("stops at its page and review caps, and says so", async () => {
    const assignees = [{ login: "cy" }];
    const page = Array.from({ length: 100 }, (_, n) =>
      issue(400 - n, { assignees }),
    );
    const { work, calls } = await read({
      [ISSUES]: json(page),
      [`${ISSUES}&assignee=*`]: json(page),
      [PULLS]: json(Array.from({ length: 100 }, (_, n) => pull(500 - n))),
    });
    expect(work.issues.capped).toBe(true);
    expect(work.pulls.capped).toBe(true);
    expect(calls).toHaveLength(3 + REVIEWS_READ);
    expect(work.pulls.items).toHaveLength(100);
  });

  it("asks for nothing a private repository's owner hasn't allowed", async () => {
    const { work, calls } = await read(
      { [PULLS]: json([pull(3)]) },
      {
        access: { issues: false, pulls: true },
        waited: [waits("issue", 2)],
      },
    );
    expect(work.issues).toMatchObject({ problem: "permission", items: [] });
    expect(work.pulls.items).toHaveLength(1);
    expect(work.waited).toEqual([]);
    expect(calls.some((url) => url.includes("/issues"))).toBe(false);
  });

  it("keeps the last read's word and time when GitHub doesn't answer", async () => {
    const { work: prior } = await read({
      [ISSUES]: json([issue(8, { assignees: [{ login: "cy" }] })]),
    });
    const before = { ...prior.issues, readAt: "2026-12-19T12:00:00.000Z" };
    const { work } = await read(
      { [ISSUES]: status(502), [PULLS]: status(502) },
      { prior: { ...prior, issues: before } },
    );
    expect(work.issues).toEqual({ ...before, problem: "unanswered" });
    expect(work.pulls.problem).toBe("unanswered");
  });

  it("says a repository keeps no issues when GitHub does", async () => {
    const { work } = await read({ [ISSUES]: status(410) });
    expect(work.issues.problem).toBe("off");
  });
});

describe("what a handoff waits on", () => {
  const at = "2026-12-18T09:00:00Z";

  it("is done when its issue closed or its pull request merged", async () => {
    const { work, done } = await read(
      {
        [`${API}/issues/2`]: json(
          issue(2, {
            state: "closed",
            closed_at: at,
            state_reason: "not_planned",
          }),
        ),
        [`${API}/pulls/3`]: json(
          pull(3, { state: "closed", closed_at: at, merged_at: at }),
        ),
      },
      { waited: [waits("issue", 2), waits("merge", 3)] },
    );
    expect(done).toMatchObject([
      { kind: "issue", number: 2, notPlanned: true },
      { kind: "merge", number: 3, notPlanned: false },
    ]);
    expect(work.waited.map(({ state }) => state)).toEqual(["closed", "merged"]);
  });

  it("is not done when the pull request closed without merging", async () => {
    const { work, done } = await read(
      {
        [`${API}/pulls/3`]: json(
          pull(3, { state: "closed", closed_at: at, merged_at: null }),
        ),
      },
      { waited: [waits("merge", 3)] },
    );
    expect(done).toEqual([]);
    expect(work.waited).toMatchObject([{ state: "closed" }]);
  });

  it("is not done by what finished before it was handed off", async () => {
    const { done } = await read(
      {
        [`${API}/issues/2`]: json(
          issue(2, { state: "closed", closed_at: "2026-12-14T00:00:00Z" }),
        ),
      },
      { waited: [waits("issue", 2)] },
    );
    expect(done).toEqual([]);
  });

  it("is missing when the number is the other kind, moved away or unknown", async () => {
    const { work, done } = await read(
      {
        [`${API}/issues/3`]: json(
          pull(3, { state: "closed", closed_at: at, pull_request: {} }),
        ),
        [`${API}/issues/4`]: json(
          issue(4, {
            state: "closed",
            closed_at: at,
            html_url: "https://github.com/ana/other/issues/4",
          }),
        ),
      },
      { waited: [waits("issue", 3), waits("issue", 4), waits("issue", 5)] },
    );
    expect(done).toEqual([]);
    expect(work.waited.map(({ state }) => state)).toEqual([
      "missing",
      "missing",
      "missing",
    ]);
  });

  it("stays as it was when GitHub doesn't answer: that is not a closure", async () => {
    const prior: OpenWork = {
      issues: {
        readAt: null,
        capped: false,
        problem: null,
        newest: null,
        items: [],
      },
      pulls: {
        readAt: null,
        capped: false,
        problem: null,
        newest: null,
        items: [],
      },
      waited: [{ kind: "issue", number: 2, state: "open", at: null }],
    };
    const { work, done } = await read(
      { [`${API}/issues/2`]: status(500) },
      { waited: [waits("issue", 2)], prior },
    );
    expect(done).toEqual([]);
    expect(work.waited).toEqual(prior.waited);
  });
});
