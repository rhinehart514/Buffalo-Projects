// The profile as its screens read it: the projects table, the people a person
// has something with, and the calls their projects fit. Pure: every record and
// the clock come in as arguments, so the same model draws a test, an emulator
// account or production.
//
// A project is something you made, that you share, and that opens doors. The
// table's columns say that in order: who it is shared with, who opened it,
// who it reached, what it fits, and the one thing it needs next.

import type { Handoff, StoredCheck } from "@buffalo/schema";

import { composeAway, type AwayEvent } from "./awayModel";
import type { OpenModel, PendingQuestion, Tone } from "./contracts";
import {
  ANYONE,
  DAY,
  DAY_MS,
  ago,
  WEEKS,
  exchangeLine,
  person,
  unseenOf,
  plural,
  weekly,
  type PanelLine,
  type PersonRef,
} from "./modelShared";
import { composePeople, personId, type PersonModel } from "./peopleModel";
import type { TeamRead } from "./profileApi";
import type { CoOwnedProject, OwnProject, Waiting } from "./readContract";
import {
  fallen,
  resultCell,
  resultColumns,
  type ResultCell,
  type ResultColumn,
} from "./resultsModel";

import { NO_BACKGROUND, type Background } from "@/background/contracts";
import { backgroundStatements } from "@/background/statements";
import type { CallRow, FitRef } from "@/calls/contract";
import type { CallEvent } from "@/calls/eventContract";
import { composeCalls, fitsOf } from "@/calls/model";
import { composeOpen } from "@/calls/open";
import { exchangeNext, exchangeQuestion } from "@/exchanges/between";
import type { Exchange } from "@/exchanges/contracts";
import { isClosed, turn } from "@/exchanges/core";
import { exchangesStatements } from "@/exchanges/statements";
import type { JobMatch, SkillJobMatch } from "@/jobs/projectMatchContract";
import type { Papers } from "@/papers/contracts";
import { papersStatements } from "@/papers/statements";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { engagementStatements } from "@/projectEngagements/statements";
import type { ImportedProject } from "@/projectImport/github";
import {
  choiceFor,
  gridIdOf,
  LINKED_OWNER,
  needsYou,
  sharingOf,
  workProjectIdOf,
  type ImportState,
  type SharingLevel,
} from "@/projectImport/model";
import { productState, type ProductState } from "@/projectImport/productState";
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

/** One person who opened a shared project. */
export interface Opener {
  readonly person: PersonRef;
  readonly opens: number;
  /** The instant of their latest open. */
  readonly at: string;
  /** Every instant they opened it, oldest first. */
  readonly times: readonly string[];
  /** When they last did, short: "3 min", "mon". */
  readonly last: string;
  /** True when that was within the hour. */
  readonly fresh: boolean;
  /** The share it opened: what taking the link back closes. */
  readonly exchangeId: string;
  /** False once the link was taken back or the exchange ended. */
  readonly live: boolean;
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

/** One thing the hand-off record says happened, and when. */
export interface WorkStep {
  readonly id: "asked" | "claimed" | "done" | "failed";
  readonly at: string;
  readonly text: string;
}

export interface ProjectRow {
  readonly id: string;
  /** Set when the row is a project something can be sent or asked about. */
  readonly projectId?: string | undefined;
  /** The Work Project this row is, once one is tied to it. Asks live on it. */
  readonly workProjectId?: string | undefined;
  readonly name: string;
  /** One line about it: the owner's own, else what its page says of itself. */
  readonly line: string | null;
  /** True once the owner has named it in their own words. */
  readonly named?: boolean;
  /** Where it lives, without the scheme. */
  readonly domain: string | null;
  readonly liveUrl: string | null;
  /** The picture its own page offers, served from our origin. */
  readonly picture: string | null;
  /** True when it was added by its address, not read from GitHub. */
  readonly linked?: boolean;
  /** How many others co-own its Work Project. It can't be removed while any do. */
  readonly coOwners?: number;
  /** Its site's small mark, for when there is no picture. */
  readonly icon: string | null;
  readonly sharing: Sharing;
  /** Where it stands, from its evidence. Null for the row about what is no project. */
  readonly product: ProductState | null;
  /** Job applications still open that bring this project. Never part of the sharing word. */
  readonly applied: number;
  /** Events the person said they are going to, bringing this project. */
  readonly going: number;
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
  /** Set on a Project the person co-owns: the builder whose collection holds it. */
  readonly coOwnerOf?: string | undefined;
  /** What the person's agent is doing on it now, if anything. */
  readonly work: {
    readonly state: "queued" | "claimed" | "failed" | "done";
    /** What the track says: the step, or for a stopped one why it stopped. */
    readonly title: string;
    readonly by: string | null;
    /** Who has it, as a name: "Your assistant" until something claims it. */
    readonly agent: string;
    /** What was asked, as the hand-off was titled. */
    readonly asked: string;
    /** When it last changed: queued, picked up, or finished. */
    readonly at: string;
    readonly kind: "fix" | "check";
    /** The result it was about, when it was about one. */
    readonly analysis?: string | undefined;
    /** What the hand-off reported when it stopped. Only a stopped step has one. */
    readonly error: string | null;
    /** Where a finished step left its result, when it reported one. */
    readonly url: string | null;
    /** The hand-off record in order: asked, picked up, finished. Nothing else. */
    readonly steps: readonly WorkStep[];
  } | null;
  /** Who opened it, on how many days back from today (0 = today). */
  readonly openedOn: readonly {
    readonly person: PersonRef;
    readonly back: number;
    /** The instant of that open. */
    readonly at: string;
    /** Their People thread. */
    readonly personId: string;
    /** The share that is theirs, and whether its link still opens. */
    readonly exchangeId: string;
    readonly live: boolean;
  }[];
}

export type { CallRow, FitRef } from "@/calls/contract";
export { ANYONE, githubPhoto } from "./modelShared";
export type { PanelLine, PersonRef } from "./modelShared";
export type { PersonModel } from "./peopleModel";

export interface TableModel {
  readonly name: string;
  /** "5 projects", "112 opens this month", "3 jobs fit", "8 events coming up". */
  /** Projects on the screen, not counting the row for what is about none. */
  readonly projectCount: number;
  readonly readout: readonly {
    readonly text: string;
    readonly tone: Tone;
    /** Where the count is listed, when it is listed somewhere. */
    readonly href?: string;
  }[];
  /** "Taking on clients. Holds a tax form." */
  readonly sentence: string;
  readonly wants: Wants;
  readonly background: Background;
  /** True when nothing was ever said, or it was said long enough ago to ask again. */
  readonly askWants: boolean;
  readonly rows: readonly ProjectRow[];
  /** Everything waiting on the person, newest first: the board's "Needs you". */
  readonly waiting: readonly Waiting[];
  /** Whether goals and parts (the Project model) are open to this account. */
  readonly modelEnabled: boolean;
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
  /** What the records say happened, newest first. The screen cuts it to the last look. */
  readonly away: readonly AwayEvent[];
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
  /** What the person has done, in their own lines. */
  readonly background?: Background;
  readonly papers: Papers;
  /** Projects someone else started that the person co-owns. */
  readonly coOwned?: readonly CoOwnedProject[];
  /** The person's own Work Projects: the name and line a tied row shows. */
  readonly own?: readonly OwnProject[];
  /** Replies owed, credits to confirm and asks to approve. */
  readonly waiting?: readonly Waiting[];
  readonly modelEnabled?: boolean;
  /** Credits both sides kept: on the person's own Projects, and where they are the party. */
  readonly credits?: {
    readonly onProjects: readonly PublicEngagementCredit[];
    readonly asParty: readonly PublicEngagementCredit[];
  };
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

const OPEN_HANDOFF = new Set(["queued", "claimed"]);
const WANTS_FADE_DAYS = 30;
const DAYS = 84;
export const NOT_A_PROJECT = "everything-else";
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
};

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
        times: share.opens,
        exchangeId: share.id,
        live: !isClosed(share),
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
          // A copied link goes to nobody in particular: nothing was sent.
          if (exchange.with.name !== ANYONE) {
            note("sent", exchange, move.at);
          }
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

/** When other people answered or asked about a project: their own moves. */
function answersOf(mine: readonly Exchange[]): string[] {
  return mine.flatMap((exchange) =>
    exchange.moves
      .filter(
        (move) =>
          move.by === "them" &&
          (move.did === "answered" || move.did === "received"),
      )
      .map((move) => move.at),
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

/** The Work Project a Grid entry is tied to, when it is the person's own. */
function ownProjectOf(
  input: TableInput,
  state: ImportState,
  project: ImportedProject,
): OwnProject | undefined {
  const id = workProjectIdOf(state, project.fullName);
  return id ? input.own?.find((own) => own.id === id) : undefined;
}

/**
 * One project has one name: its Work Project's, which every page reads and a
 * rename writes. An entry with no Work Project yet keeps its own.
 */
function rowName(
  input: TableInput,
  state: ImportState,
  project: ImportedProject,
): string {
  return (
    ownProjectOf(input, state, project)?.title || projectName(state, project)
  );
}

function projectRow(
  input: TableInput,
  state: ImportState,
  project: ImportedProject,
  mine: readonly Exchange[],
): ProjectRow {
  const { nowMs } = input;
  const work = ownProjectOf(input, state, project);
  const name = rowName(input, state, project);
  const shares = mine.filter((exchange) => exchange.kind === "share");
  const logins = [...project.people, state.login];
  const people = peopleOf(mine, logins);
  const choice = choiceFor(state, project);
  const level = sharingOf(choice);
  // Going to an event is an application whose subject is the event's name.
  const eventNames = new Set((input.events ?? []).map((event) => event.name));
  const open = mine.filter(
    (exchange) => exchange.kind === "application" && !isClosed(exchange),
  );
  const going = open.filter((exchange) =>
    eventNames.has(exchange.subject),
  ).length;
  const applied = open.length - going;
  const own = state.login.toLowerCase();
  const team = [
    ...project.people.filter((login) => login.toLowerCase() !== own),
    ...(choice.team ?? []),
  ].map((name) => person(name, undefined, logins));
  // A role is matched to a Project, and a row is the Project its Grid entry is
  // tied to. Nothing is placed by a repository or a name.
  const workProjectId = workProjectIdOf(state, project.fullName);
  const roles = (input.roles ?? []).filter(
    (role) => workProjectId !== undefined && role.projectId === workProjectId,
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
          yes: "Hand it to your assistant",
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
          text:
            handoff.status === "claimed"
              ? `${agentOf(handoff.claimedBy)} is on it: ${lowerFirst(handoff.title)}`
              : `Queued for your assistant: ${lowerFirst(handoff.title)}`,
          meta:
            handoff.status === "claimed"
              ? `started ${ago(handoff.claimedAt ?? handoff.createdAt, nowMs)}`
              : `asked ${ago(handoff.createdAt, nowMs)}`,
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
        ? [
            {
              person: opener.person,
              back,
              at: opener.at,
              personId: personId(opener.person.name),
              exchangeId: opener.exchangeId,
              live: opener.live,
            },
          ]
        : [];
    }),
    results,
    product: productState({
      nowMs,
      hasRepo: !linked,
      address: project.liveUrl,
      ownPicture: Boolean(choice.picture),
      siteStatus: project.liveStatus,
      siteCheckedAt: linked ? project.pushedAt : state.importedAt,
      deploy: project.lastDeploy,
      commits30d: project.commits30d,
      lastCommitAt: project.lastCommit?.at ?? null,
      pushedAt: project.pushedAt,
      opens: shares.flatMap((share) => share.opens),
      answers: answersOf(mine),
      checks: input.checks.filter((check) => check.repo === project.fullName),
    }),
    id: project.fullName,
    projectId: project.fullName,
    workProjectId,
    name,
    // The Work Project is the one record every place reads, so its line wins.
    line:
      work?.description || choice.description || project.description || null,
    named: Boolean(choice.title) || work !== undefined,
    coOwners: work?.coOwners ?? 0,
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
      ...LEVEL_WORDS[level],
      team,
      named: choice.team ?? [],
    },
    applied,
    going,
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
          meta: "hand the fix to your assistant",
          tone: "bad",
        }
      : next,
    needsYou: Boolean(next.question) || drop !== null,
    sharedLines: mine.map((exchange) => exchangeLine(exchange, nowMs)),
    fitLines: roleLines(roles),
  };
}

function aboutSentence(wants: Wants): string {
  const after = wants.wants.map((want) => WANT_WORDS[want].says).join(" ");
  return `${after}${wants.terms.rate ? ` ${wants.terms.rate}.` : ""}`.trim();
}

/** "Fix GitHub" inside a sentence: "fix GitHub", but "SEO check" stays. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text)
    ? `${text.charAt(0).toLowerCase()}${text.slice(1)}`
    : text;
}

/** Who has a step: "cli:laptop" reads as "laptop". */
export function agentOf(by: string | null | undefined): string {
  return by ? by.replace(/^cli:/, "") : "Your assistant";
}

/** The hand-off as the record holds it: asked, picked up, finished. */
function stepsOf(handoff: Handoff): WorkStep[] {
  const { result } = handoff;
  return [
    {
      id: "asked",
      at: handoff.createdAt,
      text: `Asked: ${handoff.title}`,
    },
    ...(handoff.claimedAt
      ? [
          {
            id: "claimed" as const,
            at: handoff.claimedAt,
            text: `${agentOf(handoff.claimedBy)} picked it up`,
          },
        ]
      : []),
    ...(result
      ? [
          {
            id:
              handoff.status === "failed"
                ? ("failed" as const)
                : ("done" as const),
            at: result.finishedAt,
            text:
              handoff.status === "failed"
                ? `Stopped: ${result.summary}`
                : result.summary,
          },
        ]
      : []),
  ];
}

/**
 * The latest hand-off on a project that still says something: queued or
 * claimed, or finished or failed within the last two days.
 */
function workOn(
  repo: string,
  handoffs: readonly Handoff[],
  nowMs: number,
): ProjectRow["work"] {
  // The newest hand-off for this project, the first of any tied.
  let latest: Handoff | undefined;
  for (const handoff of handoffs) {
    if (
      handoff.repo === repo &&
      (!latest || handoff.createdAt.localeCompare(latest.createdAt) > 0)
    ) {
      latest = handoff;
    }
  }
  if (!latest) {
    return null;
  }
  const common = {
    by: latest.claimedBy ?? null,
    agent: agentOf(latest.claimedBy),
    asked: latest.title,
    kind: latest.kind,
    analysis: latest.analysis,
    steps: stepsOf(latest),
  };
  if (latest.status === "queued" || latest.status === "claimed") {
    return {
      ...common,
      state: latest.status,
      title: latest.title,
      at:
        latest.status === "claimed"
          ? (latest.claimedAt ?? latest.createdAt)
          : latest.createdAt,
      error: null,
      url: null,
    };
  }
  if (latest.status !== "failed" && latest.status !== "done") {
    return null;
  }
  const { result } = latest;
  // A finished step with no report says nothing; a stopped one always does.
  if (latest.status === "done" && !result) {
    return null;
  }
  const at = result?.finishedAt ?? latest.createdAt;
  if (nowMs - Date.parse(at) >= 2 * DAY_MS) {
    return null;
  }
  return {
    ...common,
    state: latest.status,
    title: result?.summary ?? latest.title,
    at,
    error: latest.status === "failed" ? (result?.summary ?? null) : null,
    url: result?.url ?? null,
  };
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

/**
 * What a project has been brought to, by kind: "Applied to 2", "Going to 1",
 * or both in one line. Null when it has been brought to nothing.
 */
export function broughtWords(
  row: Pick<ProjectRow, "applied" | "going">,
): string | null {
  const applied = row.applied > 0 ? `Applied to ${row.applied}` : null;
  // Where the project is going, said as events, never a bare "to 2".
  const going =
    row.going > 0
      ? `${applied ? "at" : "At"} ${row.going} ${row.going === 1 ? "event" : "events"}`
      : null;
  return [applied, going].filter(Boolean).join(" · ") || null;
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
        line: project.description ?? null,
        domain: project.liveUrl ? hostOf(project.liveUrl) : null,
        liveUrl: project.liveUrl,
        picture: null,
        linked: false,
        icon: iconFor(project),
        sharing: { level, ...LEVEL_WORDS[level], team: [], named: [] },
        product: productState({
          nowMs: input.nowMs,
          hasRepo: project.owner !== LINKED_OWNER,
          address: project.liveUrl,
          siteStatus: project.liveStatus,
          siteCheckedAt: null,
          deploy: project.lastDeploy,
          commits30d: project.commits30d,
          lastCommitAt: project.lastCommit?.at ?? null,
          pushedAt: project.pushedAt,
          opens: [],
          answers: [],
          checks: mate.checks.filter(
            (check) => check.repo === project.fullName,
          ),
        }),
        applied: 0,
        going: 0,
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

/** The board id of a project kept only as a Work Project, with no Grid entry. */
export const WORK_ROW = "work/";

/**
 * The person's own Work Projects that no Grid entry stands for (made before
 * the board, or whose entry was taken off). One project, one row: each is
 * merged in here as it is read, with its own name, line and privacy, and
 * nothing is written to make it fit.
 */
function workOnlyRows(input: TableInput): ProjectRow[] {
  const { state, nowMs } = input;
  const entries = new Set(
    [...(state?.projects ?? []), ...(state?.linked ?? [])].map(
      (entry) => entry.fullName,
    ),
  );
  const shown = new Set(
    Object.entries(state?.workProjectIds ?? {})
      .filter(([gridId]) => entries.has(gridId))
      .map(([, id]) => id),
  );
  const columns = resultColumns(allChecks(input));
  return (input.own ?? [])
    .filter((project) => !shown.has(project.id))
    .map((project): ProjectRow => {
      const level: SharingLevel =
        project.privacy === "encrypted" ? "private" : project.privacy;
      return {
        id: `${WORK_ROW}${project.id}`,
        workProjectId: project.id,
        name: project.title,
        line: project.description || null,
        named: true,
        domain: project.liveUrl ? hostOf(project.liveUrl) : null,
        liveUrl: project.liveUrl,
        picture: null,
        linked: true,
        coOwners: project.coOwners,
        icon: null,
        sharing: { level, ...LEVEL_WORDS[level], team: [], named: [] },
        product: productState({
          nowMs,
          hasRepo: false,
          address: project.liveUrl,
          siteStatus: null,
          siteCheckedAt: null,
          deploy: null,
          commits30d: 0,
          lastCommitAt: null,
          pushedAt: project.lastActiveAt,
          opens: [],
          answers: [],
          checks: [],
        }),
        applied: 0,
        going: 0,
        linkShareId: null,
        opens: Array.from({ length: WEEKS }, () => 0),
        opensDaily: [],
        commitsDaily: [],
        opensTotal: 0,
        people: [],
        openers: [],
        fits: [],
        week: [],
        next: { text: "", tone: "quiet" },
        unseen: [],
        waiting: [],
        needsYou: false,
        sharedLines: [],
        fitLines: [],
        results: columns.map((column) =>
          resultCell({
            repo: project.id,
            key: column.key,
            checks: [],
            handoffs: [],
            nowMs,
          }),
        ),
        owner: null,
        work: null,
        openedOn: [],
      };
    });
}

/**
 * Projects the person co-owns but did not start. They read as the starter's
 * rows do, and carry the Work Project so what comes in on it shows in place
 * for every owner.
 */
function coOwnedRows(input: TableInput): ProjectRow[] {
  const columns = resultColumns(allChecks(input));
  return (input.coOwned ?? []).map((project): ProjectRow => {
    const level: SharingLevel =
      project.privacy === "encrypted" ? "private" : project.privacy;
    return {
      id: `co-owned/${project.projectId}`,
      workProjectId: project.projectId,
      name: project.title,
      line: project.description || null,
      domain: project.liveUrl ? hostOf(project.liveUrl) : null,
      liveUrl: project.liveUrl,
      picture: null,
      icon: null,
      sharing: { level, ...LEVEL_WORDS[level], team: [], named: [] },
      product: null,
      applied: 0,
      going: 0,
      linkShareId: null,
      opens: Array.from({ length: WEEKS }, () => 0),
      opensDaily: [],
      commitsDaily: [],
      opensTotal: 0,
      people: [],
      openers: [],
      fits: [],
      week: [],
      next: {
        text: `${project.ownerName}’s project, and yours`,
        tone: "quiet",
      },
      unseen: [],
      waiting: [],
      needsYou: false,
      sharedLines: [],
      fitLines: [],
      results: columns.map((column) =>
        resultCell({
          repo: project.projectId,
          key: column.key,
          checks: [],
          handoffs: [],
          nowMs: input.nowMs,
        }),
      ),
      owner: person(project.ownerName, undefined),
      coOwnerOf: project.ownerId,
      work: null,
      openedOn: [],
    };
  });
}

/**
 * An exchange says which project it is about by its Work Project; the rows of
 * this table are the Grid's entries. One left as it was written before the two
 * were tied names an entry already.
 */
function inGridTerms(exchange: Exchange, state: ImportState | null): Exchange {
  const gridId =
    exchange.about?.projectId && state
      ? gridIdOf(state, exchange.about.projectId)
      : undefined;
  return gridId
    ? { ...exchange, about: { ...exchange.about, projectId: gridId } }
    : exchange;
}

export function composeTable(given: TableInput): TableModel {
  const input = {
    ...given,
    exchanges: given.exchanges.map((exchange) =>
      inGridTerms(exchange, given.state),
    ),
  };
  const { nowMs, state } = input;
  const today = todayIso(new Date(nowMs));
  const shown = state
    ? [...shownProjects(state, input.checks), ...(state.linked ?? [])]
    : [];
  const names = new Map(
    shown.map((project) => [
      project.fullName,
      state ? rowName(input, state, project) : project.name,
    ]),
  );
  // Grouped once, so each row reads its own instead of scanning them all.
  const byProject = new Map<string, Exchange[]>();
  for (const exchange of input.exchanges) {
    const id = exchange.about?.projectId;
    if (id) {
      const group = byProject.get(id);
      if (group) {
        group.push(exchange);
      } else {
        byProject.set(id, [exchange]);
      }
    }
  }
  const forProject = (id: string): readonly Exchange[] =>
    byProject.get(id) ?? [];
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
            name: "Other conversations",
            line: null,
            domain: null,
            liveUrl: null,
            picture: null,
            icon: null,
            // What it holds, as the line under the name.
            sharing: {
              level: null,
              word:
                loosePeople.length > 0
                  ? `With ${plural(loosePeople.length, "person", "people", true)}`
                  : plural(loose.length, "thing", "things", true),
              tone: "quiet",
              team: [],
              named: [],
            },
            product: null,
            applied: 0,
            going: 0,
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
  const waitingOn = new Set(
    (input.waiting ?? []).map((item) => item.projectId),
  );
  const workRows = workOnlyRows(input);
  const rows = [
    ...projectRows,
    ...workRows,
    ...teammateRows(input),
    ...coOwnedRows(input),
    ...elseRow,
  ]
    // A row something waits on goes up: a question in an exchange, or a
    // reply, credit or draft ask on its Work Project.
    .map((row) =>
      row.workProjectId && waitingOn.has(row.workProjectId)
        ? { ...row, needsYou: true }
        : row,
    )
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        Number(b.row.needsYou) - Number(a.row.needsYou) || a.index - b.index,
    )
    .map(({ row }) => row);

  const people = composePeople({
    exchanges: input.exchanges,
    logins,
    names,
    pictures,
    nowMs,
  });

  const calls = composeCalls({
    events: input.events ?? [],
    roles: input.roles ?? [],
    skillMatches: input.skillMatches ?? [],
    exchanges: input.exchanges,
    open,
    names,
    wants: input.wants.wants,
  });

  const monthAgo = nowMs - 30 * DAY_MS;
  const opensThisMonth = input.exchanges
    .flatMap((exchange) => exchange.opens)
    .filter((at) => Date.parse(at) >= monthAgo).length;
  const said =
    input.wants.saidAt === null
      ? null
      : Math.floor((nowMs - Date.parse(input.wants.saidAt)) / DAY_MS);
  const record = byStanding(
    [
      ...(state ? gridStatements(state, input.checks) : []),
      ...exchangesStatements(input.exchanges),
      ...wantsStatements(input.wants, "You"),
      ...backgroundStatements(input.background ?? NO_BACKGROUND, "You"),
      ...papersStatements(input.papers, "You", today),
      ...engagementStatements(input.credits?.onProjects ?? [], "project"),
      ...engagementStatements(input.credits?.asParty ?? [], "party"),
    ],
    nowMs,
  ).map(
    (statement): PanelLine => ({
      id: statement.id,
      lead: statement.says,
      detail: `${statement.about} · ${statement.standsBehind}${statement.simulated ? ", simulated" : ""} · ${
        statement.source === "you" ||
        statement.source === "exchange" ||
        statement.source === "credit"
          ? "said"
          : "checked"
      } ${standing(statement, nowMs).checked.ago}`,
      note: statement.holds ? undefined : "This no longer holds.",
    }),
  );
  return {
    name: input.name,
    projectCount: projectRows.length + workRows.length,
    readout: [
      {
        text: `${projectRows.length + workRows.length} ${projectRows.length + workRows.length === 1 ? "project" : "projects"}`,
        tone: "quiet",
      },
      // A zero says nothing worth a place on the line.
      ...(opensThisMonth > 0
        ? [
            {
              text: `${opensThisMonth} ${opensThisMonth === 1 ? "open" : "opens"} this month`,
              tone: "quiet" as const,
            },
          ]
        : []),
    ],
    record,
    sentence: aboutSentence(input.wants),
    wants: input.wants,
    background: input.background ?? NO_BACKGROUND,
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
    waiting: input.waiting ?? [],
    modelEnabled: input.modelEnabled ?? false,
    people,
    calls,
    results: resultColumns(allChecks(input)),
    away: composeAway(input.handoffs, input.exchanges),
    ahead: aheadOf(input.events ?? [], nowMs),
  };
}
