// The profile as its screens read it: the projects table, the people a person
// has something with, and the calls their projects fit. Pure: every record and
// the clock come in as arguments, so the same model draws a test, an emulator
// account or production.
//
// A project is something you made, that you share, and that opens doors. The
// table's columns say that in order: who it is shared with, who opened it,
// who it reached, what it fits, and the one thing it needs next.

import type { Handoff, StoredCheck } from "@buffalo/schema";

import {
  agreementNote,
  exchangeNext,
  exchangeQuestion,
  exchangeWaiting,
  paidQuestion,
} from "./betweenModel";
import type {
  OpenModel,
  PaperRow,
  PendingQuestion,
  TableRow,
  Tone,
} from "./contracts";
import type { TeamRead } from "./homeApi";
import { composeOpen, doorLead } from "./openModel";
import {
  fallen,
  resultCell,
  resultColumns,
  type ResultCell,
  type ResultColumn,
} from "./resultsModel";

import type { Exchange } from "@/exchanges/contracts";
import { isClosed, turn } from "@/exchanges/core";
import { exchangesStatements } from "@/exchanges/statements";
import type { JobMatch, SkillJobMatch } from "@/jobs/projectMatchContract";
import type { Papers } from "@/papers/contracts";
import { papersStatements } from "@/papers/statements";
import type { CallEvent } from "@/profile/callEventContract";
import type { ImportedProject } from "@/projectImport/github";
import {
  choiceFor,
  LINKED_OWNER,
  needsYou,
  sharingOf,
  type ImportState,
  type SharingLevel,
} from "@/projectImport/model";
import {
  gridStatements,
  hostOf,
  projectName,
  shownProjects,
} from "@/projectImport/statements";
import { byStanding, standing } from "@/record/statements";
import { todayIso } from "@/time/buffaloDate";
import { WANT_WORDS, type Wants } from "@/wants/contracts";
import { wantsStatements } from "@/wants/statements";

export interface PanelLine extends TableRow {
  /** Where it stands, as the coloured word. */
  readonly state?: { readonly word: string; readonly tone: Tone } | undefined;
  readonly question?: PendingQuestion | undefined;
  /** An exchange the other side can still act on: a link to it can be copied. */
  readonly linkFor?: string | undefined;
  /** A project still out with this person: it can be taken back. */
  readonly takeBack?: string | undefined;
}

export interface PersonRef {
  readonly name: string;
  /** The first letters of their name, for a face when there is no photo. */
  readonly initials: string;
  /** Their GitHub picture, when their login is known. Never a stand-in. */
  readonly photo: string | null;
  /** True for the link anyone can open: nobody in particular. */
  readonly anyone?: true;
}

/** Something a project fits: a role or a call, and how much of it is met. */
export interface FitRef {
  readonly id: string;
  readonly name: string;
  readonly from: string;
  /** Requirements the posting states that the person's work shows, of all it states. */
  readonly score: { readonly met: number; readonly of: number } | null;
  readonly href: string;
}

/** One person who opened a shared project. */
export interface Opener {
  readonly person: PersonRef;
  readonly opens: number;
  /** The instant of their latest open. */
  readonly at: string;
  /** When they last did, short: "3 min", "mon". */
  readonly last: string;
  /** True when that was within the hour. */
  readonly fresh: boolean;
}

/** One day of a project's last week: what happened and who did it. */
export interface TimelineDay {
  /** "wed 4" */
  readonly day: string;
  readonly today: boolean;
  /** "sent", "opened", "asked": empty on a day nothing happened. */
  readonly label: string;
  readonly tone: Tone;
  readonly people: readonly PersonRef[];
}

export interface Sharing {
  /** Nothing when the row is not a project. */
  readonly level: SharingLevel | null;
  readonly word: string;
  readonly tone: Tone;
  /** Who can see it besides the owner: those who commit to it and those named. */
  readonly team: readonly PersonRef[];
  /** The ones the owner named, as they typed them: these can be taken off. */
  readonly named: readonly string[];
}

export interface ProjectRow {
  readonly id: string;
  /** Set when the row is a project something can be sent or asked about. */
  readonly projectId?: string | undefined;
  readonly name: string;
  /** Where it lives, without the scheme. */
  readonly domain: string | null;
  readonly liveUrl: string | null;
  /** The picture its own page offers, served from our origin. */
  readonly picture: string | null;
  /** True when it was added by its address, not read from GitHub. */
  readonly linked?: boolean;
  /** Its site's small mark, for when there is no picture. */
  readonly icon: string | null;
  readonly sharing: Sharing;
  /** The exchange behind its general link, once one has been made. */
  readonly linkShareId: string | null;
  /** Opens per week for the last twelve weeks, oldest first. */
  readonly opens: readonly number[];
  /** Opens per day for the last 84 days, oldest first, today last. */
  readonly opensDaily: readonly number[];
  /**
   * The owner's own commits per day as GitHub reported them, oldest first,
   * today last. Empty when the source reports none (a linked project).
   */
  readonly commitsDaily: readonly number[];
  readonly opensTotal: number;
  /** Everyone it has reached, most recent first. */
  readonly people: readonly PersonRef[];
  /** Who opened it, most opens first. */
  readonly openers: readonly Opener[];
  /** What it fits, best first. Empty while it is private. */
  readonly fits: readonly FitRef[];
  /** The last seven days, oldest first, today last. */
  readonly week: readonly TimelineDay[];
  readonly next: {
    readonly text: string;
    readonly meta?: string | undefined;
    readonly tone: Tone;
    readonly question?: PendingQuestion | undefined;
    readonly href?: string | undefined;
    /** Something happened that only needs to be seen, not answered. */
    readonly news?: boolean | undefined;
  };
  /** Exchanges with news the person has not looked at yet. */
  readonly unseen: readonly string[];
  /** People it was sent to who have not opened it. */
  readonly waiting: readonly PersonRef[];
  /** True when the row needs the person: it sits on the plate. */
  readonly needsYou: boolean;
  /** What each cell opens in place. */
  readonly sharedLines: readonly PanelLine[];
  readonly fitLines: readonly PanelLine[];
  /** One cell per result column, in the model's column order. */
  readonly results: readonly ResultCell[];
  /** A teammate's project: whose it is. Only its owner can act on it. */
  readonly owner: PersonRef | null;
  /** What the person's agent is doing on it now, if anything. */
  readonly work: {
    readonly state: "queued" | "claimed" | "failed";
    readonly title: string;
    readonly by: string | null;
  } | null;
  /** Who opened it, on how many days back from today (0 = today). */
  readonly openedOn: readonly {
    readonly person: PersonRef;
    readonly back: number;
  }[];
}

export interface PersonModel extends PersonRef {
  /** Exchanges with news from them the person has not looked at yet. */
  readonly unseen: readonly string[];
  /** The projects this person has been sent. */
  readonly projects: readonly {
    readonly name: string;
    readonly picture: string | null;
  }[];
  readonly id: string;
  /** Where the tie comes from, in a few quiet words. */
  readonly sub: string;
  /** Their question, when it is the person's to answer. */
  readonly question?: PendingQuestion | undefined;
  /** Everything between the two, newest first. */
  readonly lines: readonly PanelLine[];
  readonly opens: readonly number[];
  readonly opensTotal: number;
  readonly lastOpen: string | null;
}

export interface CallRow {
  readonly id: string;
  /** A job matched to a project, an event coming up, or a public buying rule. */
  readonly kind: "job" | "event" | "rule";
  readonly name: string;
  readonly from: string;
  /** The project it was matched to, or nothing when it is about the person. */
  readonly withProject: string | null;
  readonly state: { readonly word: string; readonly tone: Tone };
  readonly score: FitRef["score"];
  /** The source's own small mark, served from our origin. */
  readonly mark: string | null;
  /** A role not yet noted as applied to: what to record when it is. */
  readonly apply?: { readonly role: string; readonly employer: string };
  /** An event nothing is being brought to yet: what to record when one is. */
  readonly bring?: { readonly event: string; readonly host: string };
  /** The event's own picture, on our site. */
  readonly image?: string | null;
  readonly next: string;
  readonly meta?: string | undefined;
  readonly href: string;
  readonly external: boolean;
  /** For a door: what it says of itself, and the papers it asks for. */
  readonly door?: {
    readonly lead: { readonly word: string; readonly tone: "good" | "quiet" };
    readonly papers: readonly PaperRow[];
  };
}

export interface TableModel {
  readonly name: string;
  /** "5 projects", "112 opens this month", "3 jobs fit", "8 events coming up". */
  readonly readout: readonly {
    readonly text: string;
    readonly tone: Tone;
    /** Where the count is listed, when it is listed somewhere. */
    readonly href?: string;
  }[];
  /** "Taking on clients. Holds a tax form." */
  readonly sentence: string;
  readonly wants: Wants;
  /** True when nothing was ever said, or it was said long enough ago to ask again. */
  readonly askWants: boolean;
  readonly rows: readonly ProjectRow[];
  /** Projects something can be sent or asked about. */
  readonly projects: readonly { readonly id: string; readonly name: string }[];
  /** The signed-in person, for their own face. */
  readonly you: PersonRef;
  /** Whether email about their projects is on. */
  readonly emails: boolean;
  /** The instant everything here was read at. */
  readonly nowMs: number;
  readonly people: readonly PersonModel[];
  readonly calls: readonly CallRow[];
  readonly open: OpenModel;
  readonly connected: boolean;
  /** Everything the record can stand behind today, strongest first. */
  readonly record: readonly PanelLine[];
  /** Every check anything has posted, one column each. */
  readonly results: readonly ResultColumn[];
  /** Buffalo's events in the next two weeks, by how many days ahead. */
  readonly ahead: readonly {
    readonly id: string;
    readonly name: string;
    readonly host: string;
    readonly days: number;
    readonly image: string | null;
    readonly href: string;
  }[];
}

export interface TableInput {
  readonly name: string;
  readonly state: ImportState | null;
  readonly checks: readonly StoredCheck[];
  readonly handoffs: readonly Handoff[];
  readonly exchanges: readonly Exchange[];
  readonly wants: Wants;
  readonly papers: Papers;
  /** Open roles whose title shares words with one of the person's projects. */
  readonly roles?: readonly JobMatch[];
  /** Openings matched on skills the person's work shows, with both quotes. */
  readonly skillMatches?: readonly SkillJobMatch[];
  /** Events coming up that a project could be brought to. */
  readonly events?: readonly CallEvent[];
  /** False when the person turned off email about their projects. */
  readonly emails?: boolean;
  /** What teammates share with the team, when the person is on one. */
  readonly team?: TeamRead | null;
  readonly nowMs: number;
}

const DAY_MS = 86_400_000;
const WEEKS = 12;
const OPEN_HANDOFF = new Set(["queued", "claimed"]);
const WANTS_FADE_DAYS = 30;
const DAYS = 84;
export const NOT_A_PROJECT = "everything-else";
/** Who a project's general link is made out to. */
export const ANYONE = "Anyone with the link";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const LEVEL_WORDS: Record<SharingLevel, { word: string; tone: Tone }> = {
  private: { word: "Private", tone: "quiet" },
  team: { word: "Team", tone: "ink" },
  link: { word: "Link only", tone: "quiet" },
  public: { word: "Public", tone: "ink" },
  open: { word: "Public", tone: "ink" },
};

/** A GitHub login's own picture. The host is one the page already allows. */
export function githubPhoto(login: string): string {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=112`;
}

function person(
  name: string,
  github: string | undefined,
  logins: readonly string[] = [],
): PersonRef {
  const bare = name.trim().replace(/^@/, "").toLowerCase();
  // "@login" is a GitHub login as typed; a plain name is matched to one only
  // when it is already known as someone who commits.
  const login =
    github ??
    logins.find((item) => item.toLowerCase() === bare) ??
    (/^@[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(name.trim())
      ? name.trim().slice(1)
      : undefined);
  if (name === ANYONE) {
    return { name, initials: "", photo: null, anyone: true };
  }
  return {
    name,
    initials: initials(name.replace(/^@/, "")),
    photo: login ? githubPhoto(login) : null,
  };
}

/** A source's own small mark, through the route that serves favicons from our origin. */
function markOf(url: string): string | null {
  try {
    return `/api/project-import/icon?host=${encodeURIComponent(new URL(url).hostname)}`;
  } catch {
    return null;
  }
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function ago(iso: string, nowMs: number): string {
  const minutes = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
  if (minutes < 60) {
    return minutes <= 1 ? "just now" : `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  return DAY.format(new Date(iso));
}

/** Opens per week across some exchanges, oldest week first, this week last. */
function weekly(exchanges: readonly Exchange[], nowMs: number): number[] {
  const weeks = Array<number>(WEEKS).fill(0);
  for (const exchange of exchanges) {
    for (const open of exchange.opens) {
      const back = Math.floor((nowMs - Date.parse(open)) / (7 * DAY_MS));
      if (back >= 0 && back < WEEKS) {
        weeks[WEEKS - 1 - back] = (weeks[WEEKS - 1 - back] ?? 0) + 1;
      }
    }
  }
  return weeks;
}

/** Opens per day across some exchanges, oldest day first, today last. */
function daily(exchanges: readonly Exchange[], nowMs: number): number[] {
  const days = Array<number>(DAYS).fill(0);
  for (const exchange of exchanges) {
    for (const open of exchange.opens) {
      const back = Math.floor((nowMs - Date.parse(open)) / DAY_MS);
      if (back >= 0 && back < DAYS) {
        days[DAYS - 1 - back] = (days[DAYS - 1 - back] ?? 0) + 1;
      }
    }
  }
  return days;
}

/**
 * Commits per day, ending today. The Grid counts up to the day it last read,
 * so every day since then is empty until it reads again.
 */
function commitDays(
  project: ImportedProject,
  importedAt: string,
  nowMs: number,
): number[] {
  const read = project.commitsByDay ?? [];
  const readDay = Math.floor(Date.parse(importedAt) / DAY_MS);
  const since = Number.isFinite(readDay)
    ? Math.max(0, Math.floor(nowMs / DAY_MS) - readDay)
    : 0;
  const late = Math.min(since, read.length);
  return [...read.slice(late), ...Array<number>(late).fill(0)];
}

/** "3 min", "5 h", then the weekday, then the date. */
function shortAgo(iso: string, nowMs: number): string {
  const minutes = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
  if (minutes < 60) {
    return `${Math.max(1, minutes)} min`;
  }
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)} h`;
  }
  return minutes < 7 * 24 * 60
    ? WEEKDAY.format(new Date(iso)).split(" ").at(-1)!
    : DAY.format(new Date(iso));
}

function openersOf(
  shares: readonly Exchange[],
  logins: readonly string[],
  nowMs: number,
): Opener[] {
  return shares
    .filter((share) => share.opens.length > 0)
    .map((share) => {
      const last = share.opens.at(-1)!;
      return {
        person: person(share.with.name, share.with.github, logins),
        opens: share.opens.length,
        last: shortAgo(last, nowMs),
        fresh: nowMs - Date.parse(last) < 3_600_000,
        at: last,
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** The last seven days of one project: who it went to and who opened it. */
function weekOf(
  mine: readonly Exchange[],
  logins: readonly string[],
  nowMs: number,
): TimelineDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const back = 6 - index;
    const on = (iso: string) =>
      Math.floor((nowMs - Date.parse(iso)) / DAY_MS) === back &&
      Date.parse(iso) <= nowMs;
    const verbs: string[] = [];
    const people = new Map<string, PersonRef>();
    let latest = "";
    let latestVerb = "";
    const note = (verb: string, exchange: Exchange, at: string) => {
      if (at > latest) {
        latestVerb = verb;
      }
      if (!verbs.includes(verb)) {
        verbs.push(verb);
      }
      people.set(
        exchange.with.name.toLowerCase(),
        person(exchange.with.name, exchange.with.github, logins),
      );
      latest = at > latest ? at : latest;
    };
    for (const exchange of mine) {
      for (const move of exchange.moves) {
        if (!on(move.at)) {
          continue;
        }
        if (move.did === "sent" && exchange.kind === "share") {
          note("sent", exchange, move.at);
        } else if (move.did === "received") {
          note("asked", exchange, move.at);
        } else if (move.did === "answered" && move.by === "you") {
          note("answered", exchange, move.at);
        }
      }
      for (const open of exchange.opens) {
        if (on(open)) {
          note("opened", exchange, open);
        }
      }
    }
    const today = back === 0;
    const parts = WEEKDAY.format(new Date(nowMs - back * DAY_MS)).split(" ");
    return {
      // Intl gives "4 Wed"; the board reads "Wed 4".
      day: [...parts].reverse().join(" "),
      today,
      label:
        today && latest
          ? `${latestVerb} · ${shortAgo(latest, nowMs)} ago`
          : verbs.slice(0, 2).join(" · "),
      tone: today && latest ? "yours" : "ink",
      people: [...people.values()].slice(0, 3),
    };
  });
}

/** Exchanges whose only ask is that their news be seen. */
function unseenOf(mine: readonly Exchange[], nowMs: number): string[] {
  return mine
    .filter(
      (exchange) =>
        turn(exchange, nowMs) === "yours" &&
        exchangeQuestion(exchange, nowMs)?.onYes?.kind === "seen",
    )
    .map((exchange) => exchange.id);
}

function exchangeLine(exchange: Exchange, nowMs: number): PanelLine {
  const question = exchangeQuestion(exchange, nowMs);
  const latest = exchange.moves.at(-1);
  const whose = turn(exchange, nowMs);
  const waiting = whose === "theirs" ? exchangeWaiting(exchange, nowMs) : null;
  const answer =
    latest && latest.by === "them" && latest.note ? latest.note : undefined;
  const agreement =
    exchange.kind === "agreement" ? agreementNote(exchange, nowMs) : null;
  return {
    id: exchange.id,
    lead:
      exchange.kind === "share"
        ? `${exchange.subject}, sent to ${exchange.with.name}`
        : exchange.subject,
    state: agreement?.state,
    detail: agreement
      ? agreement.detail
      : waiting
        ? `${waiting.label}${waiting.detail ? ` · ${waiting.detail}` : ""}`
        : `${exchange.with.name} · ${
            isClosed(exchange)
              ? `${latest?.did ?? "closed"} ${latest ? DAY.format(new Date(latest.at)) : ""}`.trim()
              : exchange.kind === "share"
                ? `opened ${exchange.opens.length}×`
                : whose === "yours"
                  ? "yours to do"
                  : "open"
          }`,
    note: answer,
    question: question ?? paidQuestion(exchange, nowMs) ?? undefined,
    takeBack:
      exchange.kind === "share" && !isClosed(exchange)
        ? exchange.id
        : undefined,
    linkFor:
      !isClosed(exchange) &&
      whose === "theirs" &&
      exchange.kind !== "application"
        ? exchange.id
        : undefined,
  };
}

/** The first thing these exchanges need from the person, before anything waiting. */
function nextFrom(
  mine: readonly Exchange[],
  nowMs: number,
  fallback: ProjectRow["next"],
): ProjectRow["next"] {
  const asked = mine.flatMap((exchange) => {
    const question = exchangeQuestion(exchange, nowMs);
    return question && turn(exchange, nowMs) === "yours"
      ? [{ exchange, question }]
      : [];
  });
  // Someone waiting on an answer comes before news that only needs a look.
  const first =
    asked.find(({ question }) => question.onYes?.kind === "reply") ??
    asked.find(({ question }) => question.onYes?.kind !== "seen");
  if (first) {
    return {
      text: first.question.question,
      meta: ago(first.exchange.updatedAt, nowMs),
      tone: "yours",
      question: first.question,
    };
  }
  // News asks nothing: it is read, and looking at it is what marks it seen.
  const [news] = asked;
  if (news) {
    return {
      text: news.question.question,
      meta: ago(news.exchange.updatedAt, nowMs),
      tone: "yours",
      news: true,
    };
  }
  if (fallback.question || fallback.href) {
    return fallback;
  }
  const waiting = mine.find(
    (exchange) =>
      turn(exchange, nowMs) === "theirs" && exchange.with.name !== ANYONE,
  );
  if (!waiting) {
    return fallback;
  }
  return { ...exchangeNext(waiting, nowMs), tone: "waiting" };
}

function peopleOf(
  mine: readonly Exchange[],
  logins: readonly string[] = [],
): PersonRef[] {
  const seen = new Map<string, PersonRef>();
  for (const exchange of [...mine].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )) {
    const key = exchange.with.name.trim().toLowerCase();
    if (!seen.has(key) && exchange.with.name !== ANYONE) {
      seen.set(key, person(exchange.with.name, exchange.with.github, logins));
    }
  }
  return [...seen.values()];
}

function fitsOf(
  roles: readonly JobMatch[],
  skillMatches: readonly SkillJobMatch[],
): FitRef[] {
  const scored = new Map(skillMatches.map((match) => [match.path, match]));
  return roles
    .map((role): FitRef => {
      const skills = scored.get(role.path);
      return {
        id: role.path,
        name: role.jobTitle,
        from: role.employer,
        score: skills
          ? {
              met: skills.skills.length,
              of:
                skills.skills.length +
                skills.notShownYet.length +
                skills.credentials.length,
            }
          : null,
        href: role.path,
      };
    })
    .sort(
      (a, b) =>
        (b.score ? b.score.met / b.score.of : 0) -
        (a.score ? a.score.met / a.score.of : 0),
    );
}

function roleLines(roles: readonly JobMatch[]): PanelLine[] {
  return roles.map((role) => ({
    id: role.path,
    lead: role.jobTitle,
    detail: `${role.employer} · ${role.location}`,
    note:
      role.because.length > 0
        ? `Shares: ${role.because.join(", ")}.`
        : undefined,
    action: { label: "Open the role", href: role.path },
  }));
}

function projectRow(
  input: TableInput,
  state: ImportState,
  project: ImportedProject,
  mine: readonly Exchange[],
): ProjectRow {
  const { nowMs } = input;
  const name = projectName(state, project);
  const shares = mine.filter((exchange) => exchange.kind === "share");
  const logins = [...project.people, state.login];
  const people = peopleOf(mine, logins);
  const choice = choiceFor(state, project);
  const level = sharingOf(choice);
  const applied = mine.filter(
    (exchange) => exchange.kind === "application" && !isClosed(exchange),
  ).length;
  const own = state.login.toLowerCase();
  const team = [
    ...project.people.filter((login) => login.toLowerCase() !== own),
    ...(choice.team ?? []),
  ].map((name) => person(name, undefined, logins));
  // A role is matched to a Project record by title; a repository carries the
  // same name when the person imported it, so the names are compared.
  const roles = (input.roles ?? []).filter(
    (role) =>
      role.projectTitle.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  const handoff = input.handoffs.find(
    (item) => item.repo === project.fullName && OPEN_HANDOFF.has(item.status),
  );
  // Something added by its address has no deploys or commits to find fault with.
  const linked = project.owner === LINKED_OWNER;
  const [problem] =
    handoff || linked ? [] : needsYou([project], () => ({ show: true }));
  const quiet = [...(project.commitsByDay ?? [])]
    .reverse()
    .findIndex((count) => count > 0);
  const fallback: ProjectRow["next"] = problem
    ? {
        text: problem.label,
        meta: problem.host,
        tone: "bad",
        question: {
          id: `fix:${project.fullName}:${problem.text}`,
          question: problem.label,
          context: `${problem.host ?? name} · nightly check`,
          yes: "Hand it to your agent",
          no: "Not now",
          onYes: {
            kind: "handoff",
            repo: project.fullName,
            problem: problem.text,
          },
        },
      }
    : handoff
      ? {
          text: `${handoff.claimedBy ? handoff.claimedBy.replace(/^cli:/, "") : "An agent"} has: ${handoff.title}`,
          tone: "waiting",
        }
      : shares.length > 0 && quiet >= 3 && project.commits30d >= 5
        ? {
            text: `No commits in ${quiet} days`,
            meta: `${project.commits30d} this month`,
            tone: "ink",
          }
        : { text: "", tone: "quiet" };
  const next = nextFrom(mine, nowMs, fallback);
  const columns = resultColumns(allChecks(input));
  const results = columns.map((column) =>
    resultCell({
      repo: project.fullName,
      key: column.key,
      checks: input.checks,
      handoffs: input.handoffs,
      nowMs,
    }),
  );
  // A result that fell far enough is the project's next move, unless a
  // person is already waiting on an answer.
  const drop = next.question ? null : fallen(results, columns);
  return {
    owner: null,
    work: workOn(project.fullName, input.handoffs, nowMs),
    openedOn: openersOf(shares, logins, nowMs).flatMap((opener) => {
      const back = Math.floor((nowMs - Date.parse(opener.at)) / DAY_MS);
      return back >= 0 && back < TRACK_DAYS
        ? [{ person: opener.person, back }]
        : [];
    }),
    results,
    id: project.fullName,
    projectId: project.fullName,
    name,
    domain: project.liveUrl ? hostOf(project.liveUrl) : null,
    liveUrl: project.liveUrl,
    picture:
      choice.picture ??
      (project.pictureUrl
        ? `/api/project-import/picture?repo=${encodeURIComponent(project.fullName)}`
        : null),
    linked,
    icon: iconFor(project),
    sharing: {
      level,
      ...(applied > 0
        ? { word: `Applied to ${applied}`, tone: "waiting" as const }
        : LEVEL_WORDS[level]),
      team,
      named: choice.team ?? [],
    },
    linkShareId:
      shares.find((share) => share.with.name === ANYONE && !isClosed(share))
        ?.id ?? null,
    opens: weekly(shares, nowMs),
    opensDaily: daily(shares, nowMs),
    commitsDaily: linked ? [] : commitDays(project, state.importedAt, nowMs),
    opensTotal: shares.reduce((sum, share) => sum + share.opens.length, 0),
    people,
    openers: openersOf(shares, logins, nowMs),
    // A private project is out of every call until its owner lets it out.
    fits: level === "private" ? [] : fitsOf(roles, input.skillMatches ?? []),
    week: weekOf(mine, logins, nowMs),
    unseen: unseenOf(mine, nowMs),
    waiting: shares
      .filter(
        (share) =>
          share.opens.length === 0 &&
          !isClosed(share) &&
          share.with.name !== ANYONE,
      )
      .map((share) => person(share.with.name, share.with.github, logins)),
    next: drop
      ? {
          text: `${drop.label} score fell ${drop.delta.replace(/^[−-]/, "")}`,
          meta: "hand the fix to your agent",
          tone: "bad",
        }
      : next,
    needsYou: Boolean(next.question) || drop !== null,
    sharedLines: mine.map((exchange) => exchangeLine(exchange, nowMs)),
    fitLines: roleLines(roles),
  };
}

function personModel(
  ref: PersonRef,
  theirs: readonly Exchange[],
  projects: ReadonlyMap<string, string>,
  pictures: ReadonlyMap<string, string | null>,
  nowMs: number,
): PersonModel {
  const shares = theirs.filter((exchange) => exchange.kind === "share");
  const opens = shares.flatMap((share) => share.opens).sort();
  const asking = theirs.find(
    (exchange) =>
      exchange.kind === "answer" && turn(exchange, nowMs) === "yours",
  );
  const about = theirs
    .map((exchange) => exchange.about?.projectId)
    .map((id) => (id ? projects.get(id) : undefined))
    .find(Boolean);
  const lastOpen = opens.at(-1) ?? null;
  return {
    ...ref,
    projects: [
      ...new Set(
        shares
          .map((share) => share.about?.projectId)
          .filter((id): id is string => Boolean(id)),
      ),
    ].flatMap((id) => {
      const name = projects.get(id);
      return name ? [{ name, picture: pictures.get(id) ?? null }] : [];
    }),
    id: ref.name.trim().toLowerCase().replace(/\s+/g, "-"),
    unseen: unseenOf(theirs, nowMs),
    sub: about ? `through ${about}` : "not about one project",
    question: asking
      ? (exchangeQuestion(asking, nowMs) ?? undefined)
      : undefined,
    lines: [...theirs]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((exchange) => exchange !== asking)
      .map((exchange) => exchangeLine(exchange, nowMs)),
    opens: weekly(shares, nowMs),
    opensTotal: opens.length,
    lastOpen: lastOpen ? ago(lastOpen, nowMs) : null,
  };
}

function aboutSentence(wants: Wants): string {
  const after = wants.wants.map((want) => WANT_WORDS[want].says).join(" ");
  return `${after}${wants.terms.rate ? ` ${wants.terms.rate}.` : ""}`.trim();
}

/**
 * The latest hand-off on a project that still says something: queued or
 * claimed, or failed within the last two days.
 */
function workOn(
  repo: string,
  handoffs: readonly Handoff[],
  nowMs: number,
): ProjectRow["work"] {
  const latest = handoffs
    .filter((handoff) => handoff.repo === repo)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!latest) {
    return null;
  }
  if (latest.status === "queued" || latest.status === "claimed") {
    return {
      state: latest.status,
      title: latest.title,
      by: latest.claimedBy ?? null,
    };
  }
  const recent =
    nowMs - Date.parse(latest.result?.finishedAt ?? latest.createdAt) <
    2 * DAY_MS;
  return latest.status === "failed" && recent
    ? {
        state: "failed",
        title: latest.result?.summary ?? latest.title,
        by: latest.claimedBy ?? null,
      }
    : null;
}

/**
 * A project's icon, always from our own origin: the page's CSP refuses other
 * hosts, so the site's favicon comes through the icon proxy by its host.
 */
function iconFor(project: ImportedProject): string | null {
  if (!project.liveUrl) {
    return null;
  }
  try {
    const { hostname } = new URL(project.liveUrl);
    return `/api/project-import/icon?host=${encodeURIComponent(hostname)}`;
  } catch {
    return null;
  }
}

/** How far back and ahead the tracks reach, in days. */
export const TRACK_DAYS = 14;

/** Events from tomorrow to two weeks out, soonest first. */
function aheadOf(
  events: readonly CallEvent[],
  nowMs: number,
): TableModel["ahead"] {
  return events
    .map((event) => ({
      id: event.id,
      name: event.name,
      host: event.host,
      days: Math.round(
        (Date.parse(`${event.date.slice(0, 10)}T12:00:00Z`) - nowMs) / DAY_MS,
      ),
      image: event.image,
      href: event.href,
    }))
    .filter((event) => event.days >= 0 && event.days <= TRACK_DAYS)
    .sort((a, b) => a.days - b.days);
}

/** Every result the table can show: yours and what teammates share. */
function allChecks(input: TableInput): readonly StoredCheck[] {
  return [
    ...input.checks,
    ...(input.team?.mates.flatMap((mate) => mate.checks) ?? []),
  ];
}

/**
 * Teammates' projects, shared at Team or wider, as rows the person can read:
 * whose it is, how far it's let out, and its results. Acting on them is the
 * owner's, so they carry no moves of their own.
 */
function teammateRows(input: TableInput): ProjectRow[] {
  const columns = resultColumns(allChecks(input));
  return (input.team?.mates ?? []).flatMap((mate) =>
    mate.projects.map((project): ProjectRow => {
      const level = mate.levels.get(project.fullName) ?? "team";
      return {
        id: `${mate.uid}:${project.fullName}`,
        name: project.name,
        domain: project.liveUrl ? hostOf(project.liveUrl) : null,
        liveUrl: project.liveUrl,
        picture: null,
        linked: false,
        icon: iconFor(project),
        sharing: { level, ...LEVEL_WORDS[level], team: [], named: [] },
        linkShareId: null,
        opens: Array.from({ length: WEEKS }, () => 0),
        opensDaily: [],
        commitsDaily: [],
        opensTotal: 0,
        people: [],
        openers: [],
        fits: [],
        week: [],
        next: { text: `${mate.name}’s project`, tone: "quiet" },
        unseen: [],
        waiting: [],
        needsYou: false,
        sharedLines: [],
        fitLines: [],
        results: columns.map((column) =>
          resultCell({
            repo: project.fullName,
            key: column.key,
            checks: mate.checks,
            handoffs: mate.handoffs,
            nowMs: input.nowMs,
          }),
        ),
        owner: person(mate.name, mate.login ?? undefined),
        work: workOn(project.fullName, mate.handoffs, input.nowMs),
        openedOn: [],
      };
    }),
  );
}

export function composeTable(input: TableInput): TableModel {
  const { nowMs, state } = input;
  const today = todayIso(new Date(nowMs));
  const shown = state
    ? [...shownProjects(state, input.checks), ...(state.linked ?? [])]
    : [];
  const names = new Map(
    shown.map((project) => [
      project.fullName,
      state ? projectName(state, project) : project.name,
    ]),
  );
  const forProject = (id: string) =>
    input.exchanges.filter((exchange) => exchange.about?.projectId === id);
  const loose = input.exchanges.filter(
    (exchange) =>
      !exchange.about?.projectId || !names.has(exchange.about.projectId),
  );
  const open = composeOpen({
    wants: input.wants,
    papers: input.papers,
    todayIso: today,
  });
  const projectRows = state
    ? shown.map((project) =>
        projectRow(input, state, project, forProject(project.fullName)),
      )
    : [];
  // What isn't about one project still needs a row when it needs the person.
  const looseNext = nextFrom(loose, nowMs, { text: "", tone: "quiet" });
  const logins = state
    ? [state.login, ...shown.flatMap((project) => project.people)]
    : [];
  const loosePeople = peopleOf(loose, logins);
  const pictures = new Map(projectRows.map((row) => [row.id, row.picture]));
  const elseRow: ProjectRow[] =
    loose.length > 0
      ? [
          {
            id: NOT_A_PROJECT,
            name: "Not about one project",
            domain: null,
            liveUrl: null,
            picture: null,
            icon: null,
            sharing: {
              level: null,
              word: "",
              tone: "quiet",
              team: [],
              named: [],
            },
            linkShareId: null,
            opens: weekly([], nowMs),
            opensDaily: daily([], nowMs),
            commitsDaily: [],
            opensTotal: 0,
            people: loosePeople,
            openers: [],
            fits: [],
            week: [],
            unseen: unseenOf(loose, nowMs),
            waiting: [],
            next: looseNext,
            needsYou: Boolean(looseNext.question),
            sharedLines: loose.map((exchange) => exchangeLine(exchange, nowMs)),
            fitLines: [],
            results: [],
            owner: null,
            work: null,
            openedOn: [],
          },
        ]
      : [];
  const rows = [...projectRows, ...teammateRows(input), ...elseRow]
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        Number(b.row.needsYou) - Number(a.row.needsYou) || a.index - b.index,
    )
    .map(({ row }) => row);

  const byPerson = new Map<string, Exchange[]>();
  for (const exchange of input.exchanges) {
    if (exchange.with.name === ANYONE) {
      continue;
    }
    const key = exchange.with.name.trim().toLowerCase();
    byPerson.set(key, [...(byPerson.get(key) ?? []), exchange]);
  }
  const people = [...byPerson.values()]
    .map((theirs) => {
      const [first] = theirs;
      return first
        ? personModel(
            person(
              first.with.name,
              theirs.find((exchange) => exchange.with.github)?.with.github,
              logins,
            ),
            theirs,
            names,
            pictures,
            nowMs,
          )
        : null;
    })
    .filter((person): person is PersonModel => person !== null)
    .sort(
      (a, b) =>
        Number(Boolean(b.question)) - Number(Boolean(a.question)) ||
        b.opensTotal - a.opensTotal,
    );

  const scores = new Map(
    fitsOf(input.roles ?? [], input.skillMatches ?? []).map((fit) => [
      fit.id,
      fit.score,
    ]),
  );
  const applications = input.exchanges.filter(
    (exchange) => exchange.kind === "application",
  );
  const calls: CallRow[] = [
    ...(input.events ?? []).map((event): CallRow => {
      const going = applications.find((item) => item.subject === event.name);
      const projectId = going?.about?.projectId;
      return {
        id: event.id,
        kind: "event",
        name: event.name,
        from: `${event.host} · ${DAY.format(new Date(`${event.date}T17:00:00Z`))}`,
        withProject: projectId ? (names.get(projectId) ?? null) : null,
        state: going
          ? { word: "Going", tone: "good" }
          : { word: "Not going", tone: "ink" },
        score: null,
        mark: null,
        image: event.image,
        bring: going ? undefined : { event: event.name, host: event.host },
        next: "See the event",
        href: event.href,
        external: false,
      };
    }),
    ...(input.roles ?? []).map((role): CallRow => {
      const applied = applications.find(
        (item) => item.subject === role.jobTitle,
      );
      return {
        id: role.path,
        kind: "job",
        name: role.jobTitle,
        from: `${role.employer} · ${role.location}`,
        withProject: role.projectTitle,
        state: applied
          ? isClosed(applied)
            ? { word: "Heard back", tone: "good" }
            : { word: "Applied", tone: "waiting" }
          : { word: "Fits", tone: "yours" },
        score: scores.get(role.path) ?? null,
        mark: null,
        apply: applied
          ? undefined
          : { role: role.jobTitle, employer: role.employer },
        next: applied ? "Waiting on them" : "Open the role",
        meta:
          role.because.length > 0
            ? `shares ${role.because.join(", ")}`
            : undefined,
        href: role.path,
        external: false,
      };
    }),
    ...open.doors.map(
      ({ door, missing }): CallRow => ({
        id: door.id,
        kind: "rule",
        name: door.says,
        from: `${door.source.name} · read ${DAY.format(new Date(`${door.source.readOn}T12:00:00Z`))}`,
        withProject: null,
        state:
          missing.length === 0
            ? { word: "Ready", tone: "good" }
            : { word: `Needs ${missing.length}`, tone: "quiet" },
        score:
          door.needs.length > 0
            ? {
                met: door.needs.length - missing.length,
                of: door.needs.length,
              }
            : null,
        mark: markOf(door.source.url),
        next: door.next.label,
        meta: door.worth,
        href: door.next.href,
        external: true,
        // A door that asks for nothing has no papers to say.
        door:
          door.needs.length > 0
            ? {
                lead: doorLead(missing),
                papers: door.needs.flatMap((kind) =>
                  open.papers.filter((paper) => paper.kind === kind),
                ),
              }
            : undefined,
      }),
    ),
  ];

  const monthAgo = nowMs - 30 * DAY_MS;
  const opensThisMonth = input.exchanges
    .flatMap((exchange) => exchange.opens)
    .filter((at) => Date.parse(at) >= monthAgo).length;
  const jobsFit = calls.filter((call) => call.state.word === "Fits").length;
  const eventsAhead = (input.events ?? []).length;
  const said =
    input.wants.saidAt === null
      ? null
      : Math.floor((nowMs - Date.parse(input.wants.saidAt)) / DAY_MS);
  const record = byStanding(
    [
      ...(state ? gridStatements(state, input.checks) : []),
      ...exchangesStatements(input.exchanges),
      ...wantsStatements(input.wants, "You"),
      ...papersStatements(input.papers, "You", today),
    ],
    nowMs,
  ).map(
    (statement): PanelLine => ({
      id: statement.id,
      lead: statement.says,
      detail: `${statement.about} · ${statement.standsBehind}${statement.simulated ? ", simulated" : ""} · ${
        statement.source === "you" || statement.source === "exchange"
          ? "said"
          : "checked"
      } ${standing(statement, nowMs).checked.ago}`,
      note: statement.holds ? undefined : "This no longer holds.",
    }),
  );
  return {
    name: input.name,
    readout: [
      {
        text: `${projectRows.length} ${projectRows.length === 1 ? "project" : "projects"}`,
        tone: "quiet",
      },
      {
        text: `${opensThisMonth} ${opensThisMonth === 1 ? "open" : "opens"} this month`,
        tone: "quiet",
      },
      // Only matched jobs count as fitting; events are counted as events.
      ...(jobsFit > 0
        ? [
            {
              text: `${jobsFit} ${jobsFit === 1 ? "job fits" : "jobs fit"}`,
              tone: "yours" as const,
              href: "/app/calls",
            },
          ]
        : []),
      ...(eventsAhead > 0
        ? [
            {
              text: `${eventsAhead} ${eventsAhead === 1 ? "event" : "events"} coming up`,
              tone: "quiet" as const,
              href: "/app/calls",
            },
          ]
        : []),
    ],
    record,
    sentence: aboutSentence(input.wants),
    wants: input.wants,
    askWants:
      said === null ||
      input.wants.wants.length === 0 ||
      said >= WANTS_FADE_DAYS,
    connected: state !== null,
    you: person(input.name, state?.login || undefined),
    emails: input.emails ?? true,
    nowMs,
    open,
    projects: shown.map((project) => ({
      id: project.fullName,
      name: names.get(project.fullName) ?? project.name,
    })),
    rows,
    people,
    calls,
    results: resultColumns(allChecks(input)),
    ahead: aheadOf(input.events ?? [], nowMs),
  };
}
