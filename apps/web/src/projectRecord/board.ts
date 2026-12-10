import "server-only";

import {
  companyFactsOf,
  EVENT_KIND_RULES,
  submissionDataSchema,
  type RecordEvent,
  type RecordLoop,
  type RecordSource,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { People } from "./contracts";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { readPeople } from "./people";
import {
  actOnLoop,
  claimOnProject,
  dropClaim,
  listAgentKeys,
  loadProject,
  readBrief,
  readEventsSince,
  readLatestOfKind,
  readSubmissions,
  recordEvents,
  settleClaim,
} from "./store";

import {
  fundingProgramPath,
  getOpenFunding,
  listOpenFunding,
} from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { fundingAward } from "@/funding/display";
import { fundingFit } from "@/funding/fit";
import { fundingAnswersOf } from "@/funding/projectPacket";
import { addDays, calendarDay, dayNumber } from "@/time/buffaloDate";

/*
 * One project's board, the same for everyone on it: a lane per person (what
 * they and their agents recorded this week, and what they say is next), the
 * project's own lane for what its sources showed, who has what, and the
 * money open to it by its confirmed company facts. Read by its people only.
 */

export const BOARD_DAYS = 7;
const QUIET_DAYS = 5;
const TILES = 2;
const MORE = 3;
/** The most events a board reads for its week; far beyond a team's week. */
const WEEK_EVENTS = 2000;

export interface BoardLine {
  readonly title: string;
  readonly at: string;
  readonly url: string | null;
  /** Who or what wrote it: an agent's name, a source's label, or the person. */
  readonly by: string;
}

export interface BoardLane {
  /** A person's uid, or "sources" for what the project's sources showed. */
  readonly key: string;
  readonly name: string;
  readonly initials: string;
  readonly photo: string | null;
  readonly you: boolean;
  /** Names of this person's agents that may reach the project. */
  readonly agents: readonly string[];
  /** Events per day, oldest first, today last. */
  readonly week: readonly number[];
  readonly total: number;
  readonly done: BoardLine | null;
  /** The person's own line; null when they haven't said. Never on the sources lane. */
  readonly next: { readonly text: string; readonly at: string } | null;
}

export interface BoardPerson {
  readonly uid: string;
  /** "You" for the person reading the board. */
  readonly name: string;
  readonly initials: string;
  readonly you: boolean;
}

export interface BoardItem {
  readonly loopId: string;
  readonly title: string;
  readonly holder: BoardPerson | null;
  /** The agent it was handed to by name, when it was. */
  readonly agent: string | null;
  readonly openedAt: string;
  /** Days since anything was recorded on it; set once it is quiet. */
  readonly quietDays: number | null;
}

export interface BoardProgram {
  readonly id: string;
  readonly name: string;
  readonly organizer: string;
  readonly award: string | null;
  readonly path: string;
  /** For a dated program: how many days until it closes or opens. */
  readonly due: {
    readonly what: "closes" | "opens";
    readonly days: number;
  } | null;
  /** Someone on the project took it: the open item that holds it. */
  readonly taken: {
    readonly loopId: string;
    readonly holder: BoardPerson | null;
  } | null;
  readonly submitted: boolean;
}

export interface BoardMoney {
  /** Programs whose every stated rule the confirmed facts meet. */
  readonly open: number;
  /** Programs a rule might rule out until a fact is confirmed. */
  readonly unknown: number;
  readonly total: number;
  readonly tiles: readonly BoardProgram[];
  readonly more: readonly BoardProgram[];
  /** No company fact is confirmed yet, so every rule is still a question. */
  readonly noFacts: boolean;
}

export interface ProjectBoard {
  readonly projectId: string;
  readonly lanes: readonly BoardLane[];
  readonly items: readonly BoardItem[];
  readonly money: BoardMoney;
  /** The first day the lanes count, YYYY-MM-DD in Buffalo. */
  readonly from: string;
}

/** The clientId a program's taking is recorded under: taking it twice is one item. */
export function takeClientId(programId: string): string {
  return `take:${programId}`;
}

const TAKE_TITLE = "Apply to ";

function personOf(
  people: People,
  uid: string,
  viewer: string | null,
): BoardPerson {
  const person = people[uid];
  return {
    uid,
    name: uid === viewer ? "You" : (person?.name ?? "Someone"),
    initials: person?.initials ?? "?",
    you: uid === viewer,
  };
}

/** Who an event counts for: a person (themselves or their agent), else the project's sources. */
function laneOf(event: RecordEvent): string {
  if (event.actor.kind === "person") {
    return event.actor.id;
  }
  if (event.actor.kind === "agent") {
    return event.actor.holderId;
  }
  return "sources";
}

/** Events that say work happened: not bookkeeping, not an agent's cursor, not a Next. */
function counts(event: RecordEvent): boolean {
  return !(
    EVENT_KIND_RULES[event.kind].internal ||
    event.kind === "focus" ||
    event.kind === "next"
  );
}

export interface BoardInput {
  /** The person reading; null for an agent, so nobody on the board is "You". */
  readonly viewer: string | null;
  readonly memberIds: readonly string[];
  readonly people: People;
  /** Agent names by the person holding them. */
  readonly agents: ReadonlyMap<string, readonly string[]>;
  readonly events: readonly RecordEvent[];
  readonly sources: readonly RecordSource[];
  readonly loops: readonly RecordLoop[];
  readonly programs: readonly FundingProgram[];
  readonly facts: ReturnType<typeof companyFactsOf>["facts"];
  readonly submitted: ReadonlySet<string>;
  readonly projectName: string;
  readonly projectId: string;
  readonly now: Date;
}

/** The board from what the record holds. Pure: everything it says comes from its input. */
export function boardOf(input: BoardInput): ProjectBoard {
  const today = calendarDay(input.now);
  const from = addDays(today, -(BOARD_DAYS - 1));
  const first = dayNumber(from);
  const label = new Map(input.sources.map((s) => [s.id, s.label]));

  const order = [
    ...input.memberIds.filter((uid) => uid === input.viewer),
    ...input.memberIds.filter((uid) => uid !== input.viewer),
  ];
  const keys = [...order, "sources"];
  const week = new Map(
    keys.map((key) => [key, Array<number>(BOARD_DAYS).fill(0)]),
  );
  const done = new Map<string, BoardLine>();
  const next = new Map<string, { text: string; at: string }>();

  const newestFirst = [...input.events].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  for (const event of newestFirst) {
    const key = laneOf(event);
    if (event.kind === "next") {
      if (event.actor.kind === "person" && !next.has(key)) {
        next.set(key, { text: event.title, at: event.at });
      }
      continue;
    }
    const days = week.get(key);
    if (!days || !counts(event)) {
      continue;
    }
    const index = dayNumber(calendarDay(new Date(event.at))) - first;
    if (index < 0 || index >= BOARD_DAYS) {
      continue;
    }
    days[index] = (days[index] ?? 0) + 1;
    if (!done.has(key)) {
      done.set(key, {
        title: event.title,
        at: event.at,
        url: event.url,
        by:
          event.actor.kind === "agent"
            ? event.actor.label
            : event.actor.kind === "source"
              ? (label.get(event.actor.sourceId) ?? "Its source")
              : event.actor.kind === "system"
                ? "Nightly check"
                : (input.people[key]?.name ?? "Someone"),
      });
    }
  }

  const lanes: BoardLane[] = order.map((uid) => {
    const person = input.people[uid];
    const days = week.get(uid) ?? [];
    return {
      key: uid,
      name: uid === input.viewer ? "You" : (person?.name ?? "Someone"),
      initials: person?.initials ?? "?",
      photo: person?.photo ?? null,
      you: uid === input.viewer,
      agents: input.agents.get(uid) ?? [],
      week: days,
      total: days.reduce((sum, n) => sum + n, 0),
      done: done.get(uid) ?? null,
      next: next.get(uid) ?? null,
    };
  });
  const sourceDays = week.get("sources") ?? [];
  if (input.sources.length > 0) {
    lanes.push({
      key: "sources",
      name: input.projectName,
      initials: input.projectName.slice(0, 1).toUpperCase() || "P",
      photo: null,
      you: false,
      agents: [],
      week: sourceDays,
      total: sourceDays.reduce((sum, n) => sum + n, 0),
      done: done.get("sources") ?? null,
      next: null,
    });
  }

  const lastTouch = new Map<string, string>();
  for (const event of input.events) {
    if (event.loopId) {
      const held = lastTouch.get(event.loopId);
      if (!held || held < event.at) {
        lastTouch.set(event.loopId, event.at);
      }
    }
  }
  const items: BoardItem[] = input.loops
    .filter((loop) => loop.assignee)
    .map((loop) => {
      const touched = lastTouch.get(loop.id) ?? loop.openedAt;
      const quiet = Math.floor(
        (input.now.getTime() - Date.parse(touched)) / 86_400_000,
      );
      const holderId = loop.assignee?.holderId ?? null;
      return {
        loopId: loop.id,
        title: loop.title,
        holder: holderId
          ? personOf(input.people, holderId, input.viewer)
          : null,
        agent: loop.assignee?.label ?? null,
        openedAt: loop.openedAt,
        quietDays: quiet >= QUIET_DAYS ? quiet : null,
      };
    })
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt));

  const takenBy = new Map<string, BoardProgram["taken"]>();
  for (const loop of input.loops) {
    const program = input.programs.find(
      (each) => loop.title === `${TAKE_TITLE}${each.name}`,
    );
    if (program) {
      const holderId = loop.assignee?.holderId ?? null;
      takenBy.set(program.id, {
        loopId: loop.id,
        holder: holderId
          ? personOf(input.people, holderId, input.viewer)
          : null,
      });
    }
  }
  const answers = fundingAnswersOf(input.facts, today);
  const fits = input.programs.map((program) => ({
    program,
    state: fundingFit(program, answers).state,
  }));
  const shown = (program: FundingProgram): BoardProgram => {
    const dated =
      program.status === "deadline"
        ? program.deadline
        : program.status === "upcoming"
          ? program.opensAt
          : null;
    return {
      id: program.id,
      name: program.name,
      organizer: program.organizer.name,
      award: fundingAward(program),
      path: fundingProgramPath(program.id),
      due: dated
        ? {
            what: program.status === "upcoming" ? "opens" : "closes",
            days: Math.max(0, dayNumber(dated) - dayNumber(today)),
          }
        : null,
      taken: takenBy.get(program.id) ?? null,
      submitted: input.submitted.has(program.id),
    };
  };
  const candidates = fits
    .filter((fit) => fit.state !== "not-for-you")
    .map((fit) => shown(fit.program));
  const tiles = candidates
    .filter((program) => program.due && !program.submitted)
    .sort((a, b) => (a.due?.days ?? 0) - (b.due?.days ?? 0))
    .slice(0, TILES);
  const tileIds = new Set(tiles.map((tile) => tile.id));
  const more = candidates
    .filter((program) => !tileIds.has(program.id) && program.award)
    .slice(0, MORE);

  return {
    projectId: input.projectId,
    lanes,
    items,
    money: {
      open: fits.filter((fit) => fit.state === "open").length,
      unknown: fits.filter((fit) => fit.state === "unknown").length,
      total: fits.length,
      tiles,
      more,
      noFacts: Object.keys(answers).length === 0,
    },
    from,
  };
}

/** The board for one of the people on a project, or for one of their agents. */
export async function readProjectBoard(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<ProjectBoard> {
  const today = calendarDay(now);
  // A day early: an event's day is Buffalo's, its stamp is UTC.
  const since = `${addDays(today, -BOARD_DAYS)}T00:00:00.000Z`;
  const [brief, submissions] = await Promise.all([
    readBrief(db, grant, projectId, now),
    readSubmissions(db, grant, projectId),
  ]);
  const { project } = brief;
  // The week and every Next, read whole: the brief's feed stops at its newest 200.
  const [week, nexts] = await Promise.all([
    readEventsSince(db, projectId, since, WEEK_EVENTS),
    readLatestOfKind(db, projectId, "next"),
  ]);
  const seen = new Set(week.map((event) => event.id));
  const events = [
    ...week,
    ...brief.recent.filter((event) => !seen.has(event.id)),
    ...nexts.filter((event) => !seen.has(event.id)),
  ].filter(
    (event, index, all) => all.findIndex((e) => e.id === event.id) === index,
  );
  const holders = [
    ...project.memberIds,
    ...brief.openLoops.flatMap((loop) =>
      loop.assignee ? [loop.assignee.holderId] : [],
    ),
  ];
  const [people, keys] = await Promise.all([
    readPeople(holders),
    Promise.all(
      project.memberIds.map(
        async (uid) =>
          [
            uid,
            (await listAgentKeys(db, uid).catch(() => []))
              .filter(
                (key) =>
                  !key.revokedAt &&
                  (key.projectIds === null ||
                    key.projectIds.includes(project.id)),
              )
              .map((key) => key.label)
              .filter((label, index, all) => all.indexOf(label) === index),
          ] as const,
      ),
    ),
  ]);
  return boardOf({
    // An agent reads names: "You" would mean its holder, which it can't tell.
    viewer: grant.actor.kind === "person" ? grant.principalId : null,
    memberIds: project.memberIds,
    people,
    agents: new Map(keys),
    events,
    sources: brief.sources,
    loops: brief.openLoops,
    programs: listOpenFunding(today),
    facts: companyFactsOf(project.brief).facts,
    submitted: new Set(
      submissions.flatMap((event) => {
        const data = submissionDataSchema.safeParse(event.data);
        return data.success ? [data.data.programId] : [];
      }),
    ),
    projectName: project.name,
    projectId: project.id,
    now,
  });
}

/** A person's own Next on a project: it replaces their last one. Empty clears nothing. */
export async function sayNext(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  text: string,
  now: Date,
): Promise<void> {
  if (grant.actor.kind !== "person") {
    throw new RecordRuleBroken("forbidden", "Only a person says what's next");
  }
  await recordEvents(
    db,
    grant,
    projectId,
    [
      {
        clientId: `next:${grant.principalId}:${now.getTime()}`,
        kind: "next",
        title: text,
      },
    ],
    now,
  );
}

/**
 * Someone on the project takes an open program: one open item, "Apply to …",
 * handed to them. Taking it again returns the same item.
 */
export async function takeProgram(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  programId: string,
  now: Date,
): Promise<string> {
  const program = getOpenFunding(programId, calendarDay(now));
  if (!program) {
    throw new RecordRuleBroken("not-found", "That program isn't open today");
  }
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  // One taking per program per project, whoever clicks: the claim is the
  // project's, not the person's, so two teammates can't both start applying.
  const key = takeClientId(program.id);
  const claim = await claimOnProject(
    db,
    projectId,
    key,
    grant.principalId,
    now,
  );
  if (claim.state === "taken") {
    throw new RecordRuleBroken(
      "conflict",
      "Someone on the project already took it",
    );
  }
  if (claim.loopId) {
    return claim.loopId;
  }
  try {
    const [result] = await recordEvents(
      db,
      grant,
      projectId,
      [
        {
          // Per claim: a retry is the same item, a claim after the last
          // item closed starts a new one.
          clientId: `${key}:${Date.parse(claim.at)}`,
          kind: "task",
          title: `${TAKE_TITLE}${program.name}`,
          url: program.applyUrl ?? program.sourceUrl,
        },
      ],
      now,
    );
    const loopId = result?.loopId;
    if (!loopId) {
      throw new RecordRuleBroken(
        "conflict",
        "Someone on the project already took it",
      );
    }
    await actOnLoop(
      db,
      grant,
      projectId,
      loopId,
      { action: "assign", to: { holderId: grant.principalId, label: null } },
      now,
    );
    await settleClaim(db, projectId, key, loopId);
    return loopId;
  } catch (error) {
    await dropClaim(db, projectId, key, grant.principalId).catch(
      () => undefined,
    );
    throw error;
  }
}
