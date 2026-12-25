import type { HandoffView } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { OpenIssue, OpenPull, OpenWork } from "./openWork";
import {
  newIssueLink,
  numberedClosers,
  waitingOn,
  type RepoWork,
} from "./waitingOn";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const READ = "2026-12-20T06:00:00.000Z";
const people = { ana: { name: "Ana" }, bo: { name: "Bo" } };

function item(number: number, more: Partial<OpenIssue> = {}): OpenIssue {
  return {
    number,
    title: `Thing ${number}`,
    url: `https://github.com/ana/live/issues/${number}`,
    openedAt: `2026-12-${String(number).padStart(2, "0")}T00:00:00.000Z`,
    assignees: [],
    ...more,
  };
}

function pull(number: number, more: Partial<OpenPull> = {}): OpenPull {
  return {
    ...item(number, { url: `https://github.com/ana/live/pull/${number}` }),
    author: "ana-gh",
    draft: false,
    reviewers: [],
    reviewTeams: [],
    review: "none",
    ...more,
  };
}

function repo(
  over: {
    issues?: Partial<OpenWork["issues"]>;
    pulls?: Partial<OpenWork["pulls"]>;
    waited?: OpenWork["waited"];
  } = {},
): RepoWork {
  const part = {
    readAt: READ,
    capped: false,
    problem: null,
    newest: null,
    items: [],
  };
  return {
    sourceId: "s1",
    label: "ana/live",
    repo: "ana/live",
    work: {
      issues: { ...part, ...over.issues },
      pulls: { ...part, ...over.pulls },
      waited: over.waited ?? [],
    },
  };
}

type Handoff = Parameters<typeof waitingOn>[0]["handoffs"][number];
function handoff(more: Partial<Handoff> = {}): Handoff {
  return {
    ask: "Fix the login bug",
    from: { kind: "person", id: "ana" },
    to: { kind: "person", id: "bo" },
    state: "submitted",
    doneWhen: null,
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-16T00:00:00.000Z",
    link: "https://buffaloprojects.com/h/h1",
    turn: "theirs",
    ...more,
  };
}

const read = (repos: RepoWork[], handoffs: Handoff[] = []) =>
  waitingOn({ handoffs, people, repos, now: NOW });

const tiedTo = (
  kind: "issue" | "merge",
  number: number,
): Pick<HandoffView, "doneWhen"> => ({
  doneWhen: { kind, sourceId: "s1", number },
});

describe("who a project is waiting on", () => {
  it("puts handoffs, reviews and assigned issues under who each is on", () => {
    const { groups, notes } = read(
      [
        repo({
          issues: { items: [item(4, { assignees: ["zed"] })] },
          pulls: {
            items: [
              pull(7, { reviewers: ["cy"] }),
              pull(6, { review: "changes" }),
              pull(5, { review: "approved" }),
              pull(3, { draft: true }),
            ],
          },
        }),
      ],
      [
        handoff(),
        handoff({ turn: "yours", ask: "Read the draft" }),
        // A question waits on who asked, not on who has it.
        handoff({
          state: "input-required",
          to: { kind: "person", id: "ana" },
          from: { kind: "person", id: "bo" },
          ask: "Pick a colour",
        }),
        handoff({ turn: "done", state: "completed", ask: "Old" }),
      ],
    );
    expect(notes).toEqual([]);
    expect(
      groups.map(({ who, items }) => [
        who.name,
        ...items.map((one) => `${one.title}: ${one.why}`),
      ]),
    ).toEqual([
      ["You", "Read the draft: handed off"],
      ["Bo", "Fix the login bug: handed off", "Pick a colour: needs an answer"],
      ["@ana-gh", "#6 Thing 6: a review asked for changes, ana/live"],
      ["@cy", "#7 Thing 7: asked to review, ana/live"],
      ["@zed", "#4 Thing 4: assigned, ana/live"],
      ["Nobody yet", "#5 Thing 5: approved, not merged, ana/live"],
    ]);
  });

  it("orders people by name and what waits by age, never by how much", () => {
    const { groups } = read([
      repo({
        issues: {
          items: [
            ...[9, 8, 7, 6, 5, 4, 3].map((n) =>
              item(n, { assignees: ["zed"] }),
            ),
            item(10, { assignees: ["abe"] }),
          ],
        },
      }),
    ]);
    expect(groups.map(({ who }) => who.name)).toEqual(["@abe", "@zed"]);
    expect(groups[1]?.items.map(({ title }) => title)).toEqual([
      "#3 Thing 3",
      "#4 Thing 4",
      "#5 Thing 5",
      "#6 Thing 6",
      "#7 Thing 7",
    ]);
    expect(groups[1]?.more).toBe(2);
  });

  it("says a handoff's issue once, and why one can't close by itself", () => {
    const tied = handoff(tiedTo("issue", 4));
    const issues = { items: [item(4, { assignees: ["zed"] })] };
    const note = (over: Parameters<typeof repo>[0], one: Handoff) =>
      read([repo(over)], [one]).groups[0]?.items[0]?.note;

    const open = read(
      [
        repo({
          issues,
          waited: [{ kind: "issue", number: 4, state: "open", at: null }],
        }),
      ],
      [tied],
    );
    expect(open.groups).toHaveLength(1);
    expect(open.groups[0]?.items[0]?.note).toBeNull();

    expect(
      note({ issues: { problem: "permission", readAt: null } }, tied),
    ).toBe("This can’t close by itself: we may not see issues there");
    expect(note({ issues }, tied)).toBe(
      "Issue #4 hasn’t been looked up on GitHub yet",
    );
    expect(
      note(
        {
          waited: [
            {
              kind: "merge",
              number: 9,
              state: "closed",
              at: "2026-12-18T00:00:00.000Z",
            },
          ],
        },
        handoff(tiedTo("merge", 9)),
      ),
    ).toBe("Pull request #9 was closed without merging, so this stays open");
    expect(
      note(
        {
          waited: [
            {
              kind: "issue",
              number: 4,
              state: "closed",
              at: "2026-12-01T00:00:00.000Z",
            },
          ],
        },
        tied,
      ),
    ).toBe(
      "Issue #4 was already closed when this was handed off, so it won’t close this",
    );
  });

  it("says what a missing permission, a stale read and a cap leave out", () => {
    const { groups, notes, repos } = read([
      repo({
        issues: { readAt: null, problem: "permission" },
        pulls: {
          readAt: "2026-12-10T12:00:00.000Z",
          problem: "unanswered",
          items: [pull(7, { reviewers: ["cy"] })],
        },
      }),
      {
        ...repo({ issues: { capped: true } }),
        sourceId: "s2",
        label: "ana/big",
        repo: "ana/big",
      },
    ]);
    expect(groups).toEqual([]);
    expect(notes).toEqual([
      "ana/live is private, and our GitHub App may not see its issues. Everything else we read there still works.",
      "The pull requests on ana/live aren’t listed: GitHub last showed them Dec 10.",
      "ana/big has more open issues than one read takes: only the newest are here.",
    ]);
    expect(repos.map(({ issues, pulls }) => [issues, pulls])).toEqual([
      [false, true],
      [true, true],
    ]);
    // What we may not see is not offered as something that closes a handoff.
    expect(numberedClosers(repos).map(({ words }) => words)).toEqual([
      "a pull request on ana/live merging",
      "an issue on ana/big closing",
      "a pull request on ana/big merging",
    ]);
  });

  it("fills in GitHub's own new-issue page and nothing more", () => {
    expect(newIssueLink("ana/live", "Fix A & B", "Line one\n#2")).toBe(
      "https://github.com/ana/live/issues/new?title=Fix+A+%26+B&body=Line+one%0A%232",
    );
    expect(
      read([repo({ issues: { problem: "off", readAt: null } })]).repos[0]
        ?.newIssue,
    ).toBeNull();
  });
});
