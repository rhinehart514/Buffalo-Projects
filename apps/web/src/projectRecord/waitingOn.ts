import type { HandoffPartyView, HandoffView } from "@buffalo/schema";

import type { People } from "./contracts";
import type { Closer } from "./doneWhen";
import type { OpenIssue, OpenPart, OpenPull, OpenWork } from "./openWork";

import { counted, listOf } from "@/lib/counted";
import { formatBuffaloDate } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/*
 * Who a project is waiting on, in one short list: its open handoffs, and on
 * GitHub the pull requests waiting on a review and the issues someone is
 * assigned. Grouped by who, with GitHub's people under the handles GitHub
 * shows: a handle is never matched to an account here. Nobody is counted
 * against, ranked or scored: groups go by name, what waits by age. Pure.
 */

/** Rows one group shows; the rest are counted. */
const ROWS = 5;
/** Groups one answer shows; the rest are counted in a note. */
const GROUPS = 12;
/** An open list read longer ago than this is no longer said to be open. */
const STALE_DAYS = 3;

export interface WaitingOnItem {
  readonly kind: "handoff" | "issue" | "pull";
  /** The ask, or the title GitHub shows: someone else's words. */
  readonly title: string;
  readonly url: string;
  /** Why it is on them: "asked to review". */
  readonly why: string;
  /** Since its last move for a handoff; when it was opened on GitHub otherwise. */
  readonly at: string;
  /** What keeps a handoff from closing by itself, when something does. */
  readonly note: string | null;
}

export interface WaitingOnGroup {
  readonly who: {
    readonly kind: "you" | "person" | "agent" | "outside" | "github" | "nobody";
    readonly name: string;
    /** Whose agent, or how they are reached. */
    readonly note: string | null;
  };
  /** Oldest first. */
  readonly items: readonly WaitingOnItem[];
  /** How many more wait on them. */
  readonly more: number;
}

/** A repository an issue or pull request can close a handoff on. */
export interface WaitingOnRepo {
  readonly sourceId: string;
  readonly label: string;
  /** "owner/name". */
  readonly repo: string;
  /** False where we may not see them, or the repository keeps none. */
  readonly issues: boolean;
  readonly pulls: boolean;
  /** GitHub's own page for a new issue: a person writes and opens it there. */
  readonly newIssue: string | null;
}

export interface WaitingOnRead {
  readonly groups: readonly WaitingOnGroup[];
  /** What this list can't show, and why, in plain words. */
  readonly notes: readonly string[];
  readonly repos: readonly WaitingOnRepo[];
}

/** An open handoff as its project's people read it. */
type OpenHandoff = Pick<
  HandoffView,
  "ask" | "from" | "to" | "state" | "doneWhen" | "createdAt" | "updatedAt"
> & {
  readonly link: string;
  readonly turn: "yours" | "theirs" | "a-person" | "done";
};

/** One GitHub repository of the project's, and what its last read showed open. */
export interface RepoWork {
  readonly sourceId: string;
  readonly label: string;
  /** "owner/name". */
  readonly repo: string;
  readonly work: OpenWork | null;
}

type Who = WaitingOnGroup["who"];
interface Wait {
  /** One group per person, however alike two names are. */
  readonly key: string;
  readonly who: Who;
  readonly item: WaitingOnItem;
}

const NOBODY: Who = { kind: "nobody", name: "Nobody yet", note: null };
const ORDER: readonly Who["kind"][] = [
  "you",
  "person",
  "agent",
  "outside",
  "github",
  "nobody",
];

const shortDay = (at: string) =>
  formatBuffaloDate(at, { month: "short", year: undefined });

function partyKeyOf(party: HandoffPartyView): string {
  return party.kind === "outside"
    ? `outside:${party.handle ?? party.name}`
    : party.kind === "agent"
      ? `agent:${party.keyId}`
      : `person:${party.id}`;
}

const gitHubKey = (who: Who) => `${who.kind}:${who.name.toLowerCase()}`;

const onGitHub = (login: string): Who => ({
  kind: "github",
  name: `@${login}`,
  note: "on GitHub",
});

function partyWho(party: HandoffPartyView, people: People): Who {
  if (party.kind === "outside") {
    return {
      kind: "outside",
      name: party.handle ? `@${party.handle}` : party.name,
      note: party.handle ? "outside the project" : "by private link",
    };
  }
  return party.kind === "agent"
    ? {
        kind: "agent",
        name: party.label,
        note: `${people[party.holderId]?.name ?? "someone"}’s agent`,
      }
    : {
        kind: "person",
        name: people[party.id]?.name ?? "Someone",
        note: null,
      };
}

const NAMED = {
  issue: { one: "issue", many: "issues", part: "issues" },
  merge: { one: "pull request", many: "pull requests", part: "pulls" },
} as const;

/** Why the issue or pull request a handoff waits on won't close it, or null. */
function closingNote(
  handoff: OpenHandoff,
  repos: readonly RepoWork[],
): string | null {
  const { doneWhen } = handoff;
  if (doneWhen?.kind !== "issue" && doneWhen?.kind !== "merge") {
    return null;
  }
  const { kind, number } = doneWhen;
  const words = NAMED[kind];
  const name = `${words.one.charAt(0).toUpperCase()}${words.one.slice(1)} #${number}`;
  const work = repos.find((one) => one.sourceId === doneWhen.sourceId)?.work;
  if (work?.[words.part].problem === "permission") {
    return `This can’t close by itself: we may not see ${words.many} there`;
  }
  const last = work?.waited.find(
    (one) => one.kind === kind && one.number === number,
  );
  if (!last) {
    return `${name} hasn’t been looked up on GitHub yet`;
  }
  if (last.state === "missing") {
    return `GitHub shows no ${words.one} #${number} there`;
  }
  if (kind === "merge" && last.state === "closed") {
    return `${name} was closed without merging, so this stays open`;
  }
  return last.at && last.at < handoff.createdAt
    ? `${name} was already ${last.state} when this was handed off, so it won’t close this`
    : null;
}

/** Who one open pull request waits on, and for what. */
function pullWaits(pull: OpenPull): { who: Who; why: string }[] {
  const waits = [
    ...pull.reviewers.map((login) => ({
      who: onGitHub(login),
      why: "asked to review",
    })),
    ...pull.reviewTeams.map((team) => ({
      who: onGitHub(team),
      why: "team asked to review",
    })),
  ];
  if (pull.review === "changes" && pull.author) {
    waits.push({
      who: onGitHub(pull.author),
      why: "a review asked for changes",
    });
  }
  if (waits.length > 0 || pull.draft) {
    return waits;
  }
  const why =
    pull.review === "approved"
      ? "approved, not merged"
      : pull.review === "none"
        ? "no review asked for"
        : "open; its reviews weren’t read";
  return pull.assignees.length
    ? pull.assignees.map((login) => ({
        who: onGitHub(login),
        why: `assigned; ${why}`,
      }))
    : [{ who: NOBODY, why }];
}

function gitHubItem(
  kind: "issue" | "pull",
  item: OpenIssue,
  repo: RepoWork,
  why: string,
): WaitingOnItem {
  return {
    kind,
    title: `#${item.number} ${item.title}`.trim(),
    url: item.url,
    why: `${why}, ${repo.label}`,
    at: item.openedAt,
    note: null,
  };
}

/** Whether a part is recent enough to say what is open now. */
function fresh(part: OpenPart, now: Date): boolean {
  return (
    part.readAt !== null &&
    now.getTime() - Date.parse(part.readAt) <= STALE_DAYS * DAY_MS
  );
}

function repoWaits(
  repo: RepoWork,
  tied: ReadonlySet<string>,
  now: Date,
): Wait[] {
  if (!repo.work) {
    return [];
  }
  const { issues, pulls } = repo.work;
  const on = (kind: "issue" | "merge", number: number) =>
    tied.has(`${kind}:${repo.sourceId}:${number}`);
  return [
    ...(fresh(pulls, now) ? repo.work.pulls.items : []).flatMap((pull) =>
      pullWaits(pull).flatMap(({ who, why }) =>
        // A handoff already says who has this one.
        who.kind === "nobody" && on("merge", pull.number)
          ? []
          : [
              {
                key: gitHubKey(who),
                who,
                item: gitHubItem("pull", pull, repo, why),
              },
            ],
      ),
    ),
    ...(fresh(issues, now) ? repo.work.issues.items : []).flatMap((issue) =>
      on("issue", issue.number)
        ? []
        : issue.assignees.map(onGitHub).map((who) => ({
            key: gitHubKey(who),
            who,
            item: gitHubItem("issue", issue, repo, "assigned"),
          })),
    ),
  ];
}

/** What GitHub didn't show at one repository, said once for both kinds. */
function repoNotes(repo: RepoWork, now: Date): string[] {
  if (!repo.work) {
    return [];
  }
  const parts = [
    { name: "issues", part: repo.work.issues },
    { name: "pull requests", part: repo.work.pulls },
  ];
  const named = (test: (part: OpenPart) => boolean) =>
    parts.filter(({ part }) => test(part)).map(({ name }) => name);
  const hidden = named((part) => part.problem === "permission");
  const old = parts.filter(
    ({ part }) => part.problem !== "permission" && part.problem !== "off",
  );
  const unread = old.filter(({ part }) => !fresh(part, now));
  const late = old.filter(
    ({ part }) => part.problem === "unanswered" && fresh(part, now),
  );
  const capped = named((part) => part.capped && fresh(part, now));
  const lastRead = (list: typeof parts) =>
    list
      .flatMap(({ part }) => (part.readAt ? [part.readAt] : []))
      .sort()
      .at(0);
  const lastUnread = lastRead(unread);
  return [
    ...(hidden.length
      ? [
          `${repo.label} is private, and our GitHub App may not see its ${listOf(hidden)}. Everything else we read there still works.`,
        ]
      : []),
    ...(unread.length
      ? [
          `The ${listOf(unread.map(({ name }) => name))} on ${repo.label} aren’t listed: GitHub ${lastUnread ? `last showed them ${shortDay(lastUnread)}` : "hasn’t shown them yet"}.`,
        ]
      : []),
    ...(late.length
      ? [
          `GitHub didn’t answer for the ${listOf(late.map(({ name }) => name))} on ${repo.label}, so they are as of ${shortDay(lastRead(late)!)}.`,
        ]
      : []),
    ...(capped.length
      ? [
          `${repo.label} has more open ${listOf(capped)} than one read takes: only the newest are here.`,
        ]
      : []),
  ];
}

/** GitHub's page for a new issue, filled in: it opens nothing until pressed there. */
export function newIssueLink(
  repo: string,
  title?: string,
  body?: string,
): string {
  const params = new URLSearchParams();
  if (title) {
    params.set("title", title);
  }
  if (body) {
    params.set("body", body);
  }
  const query = params.toString();
  return `https://github.com/${repo}/issues/new${query ? `?${query}` : ""}`;
}

/** Who this project is waiting on, for one of its own people or their agent. */
export function waitingOn(input: {
  readonly handoffs: readonly OpenHandoff[];
  readonly people: People;
  readonly repos: readonly RepoWork[];
  readonly now: Date;
}): WaitingOnRead {
  const { people, repos, now } = input;
  const open = input.handoffs.filter((handoff) => handoff.turn !== "done");
  const tied = new Set(
    open.flatMap(({ doneWhen }) =>
      doneWhen?.kind === "issue" || doneWhen?.kind === "merge"
        ? [`${doneWhen.kind}:${doneWhen.sourceId}:${doneWhen.number}`]
        : [],
    ),
  );
  const waits: Wait[] = [
    ...open.map((handoff) => {
      // A question or an approval waits on who asked; the rest on who has it.
      const asked = handoff.state === "input-required";
      const party = asked ? handoff.from : handoff.to;
      const yours = handoff.turn === "yours";
      return {
        key: yours ? "you" : partyKeyOf(party),
        who: yours
          ? ({ kind: "you", name: "You", note: null } as const)
          : partyWho(party, people),
        item: {
          kind: "handoff" as const,
          title: handoff.ask,
          url: handoff.link,
          why: asked ? "needs an answer" : "handed off",
          at: handoff.updatedAt,
          note: closingNote(handoff, repos),
        },
      };
    }),
    ...repos.flatMap((repo) => repoWaits(repo, tied, now)),
  ];
  const groups = new Map<string, { who: Who; items: WaitingOnItem[] }>();
  for (const { key, who, item } of waits) {
    const group = groups.get(key) ?? { who, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  const listed = [...groups.values()]
    .map(({ who, items }) => ({
      who,
      items: items.sort((a, b) => a.at.localeCompare(b.at)).slice(0, ROWS),
      more: Math.max(0, items.length - ROWS),
    }))
    .sort(
      (a, b) =>
        ORDER.indexOf(a.who.kind) - ORDER.indexOf(b.who.kind) ||
        a.who.name.localeCompare(b.who.name),
    );
  const left = listed.length - GROUPS;
  return {
    groups: listed.slice(0, GROUPS),
    notes: [
      ...repos.flatMap((repo) => repoNotes(repo, now)),
      ...(left > 0
        ? [`${counted(left, "other is", "others are")} waited on too.`]
        : []),
    ],
    repos: repos.map(({ sourceId, label, repo, work }) => {
      const may = (part: OpenPart | undefined) =>
        part?.problem !== "permission" && part?.problem !== "off";
      const issues = may(work?.issues);
      return {
        sourceId,
        label,
        repo,
        issues,
        pulls: may(work?.pulls),
        // Off only when the repository keeps none: a person can still open
        // one we may not see.
        newIssue: work?.issues.problem === "off" ? null : newIssueLink(repo),
      };
    }),
  };
}

/**
 * An issue closing and a pull request merging on each repository, for a
 * person to fill in the number: 0 until they do, which no handoff takes.
 */
export function numberedClosers(repos: readonly WaitingOnRepo[]): Closer[] {
  return repos.flatMap((repo) =>
    (["issue", "merge"] as const).flatMap((kind) =>
      repo[NAMED[kind].part]
        ? [
            {
              doneWhen: { kind, sourceId: repo.sourceId, number: 0 },
              words: `${kind === "issue" ? "an issue" : "a pull request"} on ${repo.label} ${kind === "issue" ? "closing" : "merging"}`,
            },
          ]
        : [],
    ),
  );
}
