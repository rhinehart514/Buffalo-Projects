// The profile as one table. A row is something a person is moving forward: a
// project read from GitHub, a piece of client work, or the person themselves.
// A column is a capability, and a cell is that capability's latest result for
// that row. Pure: every record and the clock come in as arguments.

import type { Handoff, ProjectCheck } from "@buffalo/schema";

import { exchangeQuestion, exchangeWaiting } from "./betweenModel";
import type { OpenModel, PendingQuestion, TableRow } from "./contracts";
import { composeOpen } from "./openModel";

import type { Exchange } from "@/exchanges/contracts";
import { isClosed, isOverdue, payDue, turn } from "@/exchanges/core";
import { exchangesStatements } from "@/exchanges/statements";
import type { JobMatch } from "@/jobs/projectMatchContract";
import type { Papers } from "@/papers/contracts";
import { PAPER_WORDS } from "@/papers/contracts";
import { papersStatements } from "@/papers/statements";
import type { ImportedProject } from "@/projectImport/github";
import { needsYou, type ImportState } from "@/projectImport/model";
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

export type ColumnKey =
  | "live"
  | "shipping"
  | "agent"
  | "open"
  | "asked"
  | "agreed"
  | "owed";

/** `offer` is an empty cell that names what selecting it would do. */
export type CellTone = "plain" | "good" | "bad" | "quiet" | "offer";

export interface Cell {
  readonly text: string;
  readonly tone: CellTone;
  /** Fourteen days of work, oldest first, each 0 to 3. */
  readonly squares?: readonly number[];
  /** A count drawn as squares: how many of a total are done. */
  readonly marks?: { readonly filled: number; readonly total: number };
  /** A quiet qualifier set under the value: "8 days late". */
  readonly sub?: string;
}

/** One line in the panel a cell opens, with what the person can do about it. */
export interface PanelLine extends TableRow {
  readonly question?: PendingQuestion | undefined;
  /** An exchange the other side can still act on: a link to it can be copied. */
  readonly linkFor?: string | undefined;
}

export interface Panel {
  readonly title: string;
  readonly lead: string;
  readonly lines: readonly PanelLine[];
  /** Offer to start one of these for this row. */
  readonly start?: "ask" | "agreement" | undefined;
}

export interface ProjectRow {
  readonly id: string;
  /** Set when the row is a project an exchange can be about. */
  readonly projectId?: string | undefined;
  readonly name: string;
  readonly sub: string;
  readonly cells: Readonly<Record<ColumnKey, Cell>>;
  readonly next: {
    readonly text: string;
    readonly tone: CellTone;
    readonly question?: PendingQuestion | undefined;
    readonly href?: string | undefined;
  };
  readonly panels: Readonly<Partial<Record<ColumnKey, Panel>>>;
}

export interface Column {
  readonly key: ColumnKey;
  readonly label: string;
  /** What it reads and what it gives back, in one sentence. */
  readonly says: string;
  readonly align?: "end";
}

export interface Band {
  readonly label: string;
  readonly columns: readonly Column[];
}

export interface TableModel {
  readonly name: string;
  /** "Taking on clients at $90/hour. Holds a tax form." */
  readonly sentence: string;
  readonly wants: Wants;
  /** True when nothing was ever said, or it was said long enough ago to ask again. */
  readonly askWants: boolean;
  readonly bands: readonly Band[];
  readonly rows: readonly ProjectRow[];
  /** Projects an ask or agreement can be about. */
  readonly projects: readonly { readonly id: string; readonly name: string }[];
  readonly open: OpenModel;
  readonly connected: boolean;
  /**
   * Everything the Record can stand behind today, strongest first: what a
   * machine checked, what the other side of an exchange did, and what the
   * person said. Each line names who stands behind it and when.
   */
  readonly record: readonly PanelLine[];
}

export interface TableInput {
  readonly name: string;
  readonly state: ImportState | null;
  readonly checks: readonly ProjectCheck[];
  readonly handoffs: readonly Handoff[];
  readonly exchanges: readonly Exchange[];
  readonly wants: Wants;
  readonly papers: Papers;
  /** Open roles whose title shares words with one of the person's projects. */
  readonly roles?: readonly JobMatch[];
  readonly nowMs: number;
}

const DAY_MS = 86_400_000;
const OPEN_HANDOFF = new Set(["queued", "claimed"]);
const WANTS_FADE_DAYS = 30;
const YOU = "you";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

const NONE: Cell = { text: "", tone: "quiet" };

function dollars(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function list(words: readonly string[]): string {
  return words.length <= 1
    ? (words[0] ?? "")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** "8 days late", counted from the earliest missed date. */
function lateBy(late: readonly Exchange[], nowMs: number): string {
  const earliest = late
    .map((exchange) => payDue(exchange))
    .filter((due): due is string => due !== null)
    .sort()[0];
  const days = earliest
    ? Math.max(1, Math.floor((nowMs - Date.parse(earliest)) / DAY_MS))
    : 1;
  return `${days} ${days === 1 ? "day" : "days"} late`;
}

/** "due Dec 6", the soonest date among what is unpaid. */
function dueBy(unpaid: readonly Exchange[]): string | undefined {
  const soonest = unpaid
    .map((exchange) => payDue(exchange))
    .filter((due): due is string => due !== null)
    .sort()[0];
  return soonest ? `due ${DAY.format(new Date(soonest))}` : undefined;
}

/** Fourteen days of commits as levels 0 to 3, so a busy day and a quiet one differ. */
function shippingSquares(project: ImportedProject): number[] {
  const days = (project.commitsByDay ?? []).slice(-14);
  const padded = [...Array<number>(14 - days.length).fill(0), ...days];
  const most = Math.max(1, ...padded);
  return padded.map((count) =>
    count === 0 ? 0 : Math.max(1, Math.ceil((count / most) * 3)),
  );
}

function exchangeLine(exchange: Exchange, nowMs: number): PanelLine {
  const question = exchangeQuestion(exchange, nowMs);
  const latest = exchange.moves.at(-1);
  const whose = turn(exchange, nowMs);
  const waiting = whose === "theirs" ? exchangeWaiting(exchange, nowMs) : null;
  const answer =
    latest && latest.by === "them" && latest.note ? latest.note : undefined;
  const due = payDue(exchange);
  return {
    id: exchange.id,
    lead: exchange.subject,
    detail: waiting
      ? waiting.label
      : `${exchange.with.name} · ${
          isClosed(exchange)
            ? `${latest?.did ?? "closed"} ${latest ? DAY.format(new Date(latest.at)) : ""}`.trim()
            : whose === "yours"
              ? "your move"
              : "open"
        }`,
    note: isOverdue(exchange, nowMs)
      ? `Late since ${DAY.format(new Date(due ?? exchange.updatedAt))}.`
      : answer,
    figure: exchange.terms ? dollars(exchange.terms.amountCents) : undefined,
    question: question ?? undefined,
    linkFor:
      !isClosed(exchange) &&
      whose === "theirs" &&
      exchange.kind !== "application"
        ? exchange.id
        : undefined,
  };
}

/** The exchange columns for one row, from the exchanges that belong to it. */
function exchangeCells(
  mine: readonly Exchange[],
  nowMs: number,
): Pick<Record<ColumnKey, Cell>, "asked" | "agreed" | "owed"> & {
  panels: Partial<Record<ColumnKey, Panel>>;
} {
  const asks = mine.filter(
    (exchange) => exchange.kind === "ask" || exchange.kind === "answer",
  );
  const agreements = mine.filter((exchange) => exchange.kind === "agreement");
  // Only questions the person put to someone count; ones put to them are listed, not counted.
  const sent = asks.filter((exchange) => exchange.kind === "ask");
  const answered = sent.filter(
    (exchange) => exchange.moves.at(-1)?.did === "answered",
  ).length;
  const signed = agreements.filter((exchange) =>
    exchange.moves.some((move) => move.did === "signed"),
  );
  const unpaid = agreements.filter(
    (exchange) => exchange.moves.at(-1)?.did === "delivered",
  );
  const late = unpaid.filter((exchange) => isOverdue(exchange, nowMs));
  const sum = (items: readonly Exchange[]) =>
    items.reduce((total, item) => total + (item.terms?.amountCents ?? 0), 0);
  const lines = (items: readonly Exchange[]) =>
    items.map((exchange) => exchangeLine(exchange, nowMs));
  return {
    asked:
      sent.length === 0
        ? { text: "ask", tone: "offer" }
        : {
            text: `${answered} of ${sent.length}`,
            tone: answered > 0 ? "good" : "plain",
            marks: { filled: answered, total: Math.min(sent.length, 8) },
            sub: "answered",
          },
    agreed:
      agreements.length === 0
        ? { text: "agree", tone: "offer" }
        : signed.length === 0
          ? { text: "unsigned", tone: "quiet" }
          : { text: dollars(sum(signed)), tone: "plain" },
    owed:
      unpaid.length === 0
        ? NONE
        : {
            text: dollars(sum(unpaid)),
            tone: late.length > 0 ? "bad" : "plain",
            sub: late.length > 0 ? lateBy(late, nowMs) : dueBy(unpaid),
          },
    panels: {
      asked: {
        title: "Asked",
        lead:
          sent.length === 0
            ? "Nobody has been asked about this yet."
            : `${answered} of ${sent.length} answered.`,
        lines: lines(asks),
        start: "ask",
      },
      agreed: {
        title: "Agreed",
        lead:
          agreements.length === 0
            ? "No agreement for this yet."
            : `${dollars(sum(signed))} signed for.`,
        lines: lines(agreements),
        start: "agreement",
      },
      ...(unpaid.length > 0
        ? {
            owed: {
              title: "Owed",
              lead: `${dollars(sum(unpaid))} delivered and not yet paid.`,
              lines: lines(unpaid),
            },
          }
        : null),
    },
  };
}

/** The first thing this row needs: the person's own move before anything waiting. */
function nextFor(
  mine: readonly Exchange[],
  nowMs: number,
  fallback: ProjectRow["next"],
): ProjectRow["next"] {
  for (const exchange of mine) {
    const question = exchangeQuestion(exchange, nowMs);
    if (question && turn(exchange, nowMs) === "yours") {
      return { text: question.question, tone: "plain", question };
    }
  }
  if (fallback.question || fallback.href) {
    return fallback;
  }
  const waiting = mine.find((exchange) => turn(exchange, nowMs) === "theirs");
  return waiting
    ? { text: exchangeWaiting(waiting, nowMs).label, tone: "quiet" }
    : fallback;
}

/** The open roles that belong on one row, as an Open cell and its panel. */
function rolesFor(
  roles: readonly JobMatch[],
): { cell: Cell; panel: Panel } | null {
  if (roles.length === 0) {
    return null;
  }
  return {
    cell: {
      text: String(roles.length),
      tone: "plain",
      sub: roles.length === 1 ? "role" : "roles",
    },
    panel: {
      title: "Open",
      lead: `${roles.length} open ${roles.length === 1 ? "role shares" : "roles share"} words with this project.`,
      lines: roles.map((role) => ({
        id: role.path,
        lead: role.jobTitle,
        detail: `${role.employer} · ${role.location}`,
        note:
          role.because.length > 0
            ? `Shares: ${list(role.because)}.`
            : undefined,
        action: { label: "Open the role", href: role.path },
      })),
    },
  };
}

function projectRow(
  input: TableInput,
  state: ImportState,
  project: ImportedProject,
  mine: readonly Exchange[],
): ProjectRow {
  const { nowMs } = input;
  const name = projectName(state, project);
  const facts = gridStatements(state, input.checks).filter(
    (statement) => statement.about === name,
  );
  const factLines = (sources: readonly string[]): PanelLine[] =>
    facts
      .filter((statement) => sources.includes(statement.source))
      .map((statement) => ({
        id: statement.id,
        lead: statement.says,
        detail: `${statement.standsBehind}${statement.simulated ? ", simulated" : ""} · checked ${standing(statement, nowMs).checked.ago}`,
        note: statement.holds ? undefined : "This no longer holds.",
      }));
  const handoff = input.handoffs.find(
    (item) => item.repo === project.fullName && OPEN_HANDOFF.has(item.status),
  );
  const checks = input.checks.filter(
    (check) => check.repo === project.fullName,
  );
  const [problem] = handoff ? [] : needsYou([project], () => ({ show: true }));
  const quiet = [...(project.commitsByDay ?? [])]
    .reverse()
    .findIndex((count) => count > 0);
  const up =
    project.liveStatus !== null &&
    project.liveStatus >= 200 &&
    project.liveStatus < 400;
  const exchange = exchangeCells(mine, nowMs);
  // A role is matched to a Project record by title; a repository carries the
  // same name when the person imported it, so the names are compared.
  const roles = rolesFor(
    (input.roles ?? []).filter(
      (role) =>
        role.projectTitle.trim().toLowerCase() === name.trim().toLowerCase(),
    ),
  );
  const fallback: ProjectRow["next"] = problem
    ? {
        text: problem.text,
        tone: "bad",
        question: {
          id: `fix:${project.fullName}:${problem.text}`,
          question: problem.text,
          context: `${name} · seen on the nightly check`,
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
          tone: "quiet",
        }
      : quiet >= 3 && project.commits30d >= 5
        ? {
            text: `Stopped ${quiet} days ago, ${project.commits30d} commits in.`,
            tone: "plain",
            href: "/app/projects",
          }
        : { text: "", tone: "quiet" };
  return {
    id: project.fullName,
    projectId: project.fullName,
    name,
    // What the row is read from sits under its name, not in a column of its own.
    sub: project.liveUrl
      ? `${project.fullName} · ${hostOf(project.liveUrl)}`
      : project.fullName,
    cells: {
      live: !project.liveUrl
        ? NONE
        : up
          ? { text: "up", tone: "good" }
          : {
              text: project.liveStatus ? String(project.liveStatus) : "down",
              tone: "bad",
            },
      shipping: {
        text: project.commitsCapped
          ? `${project.commits30d}+`
          : String(project.commits30d),
        tone: project.commits30d > 0 ? "plain" : "quiet",
        squares: shippingSquares(project),
      },
      agent: handoff
        ? { text: "has a fix", tone: "plain" }
        : checks.length > 0
          ? { text: `${checks.length} checked`, tone: "plain" }
          : NONE,
      open: roles?.cell ?? NONE,
      asked: exchange.asked,
      agreed: exchange.agreed,
      owed: exchange.owed,
    },
    next: nextFor(mine, nowMs, fallback),
    panels: {
      ...exchange.panels,
      open: roles?.panel,
      live: {
        title: "Live",
        lead: project.liveUrl
          ? `${hostOf(project.liveUrl)} is opened every night.`
          : "No site is linked from this repository.",
        lines: factLines(["site", "deploy"]),
      },
      shipping: {
        title: "Shipping",
        lead: `${project.commits30d} commits in the last 30 days.`,
        lines: factLines(["github"]),
      },
      ...(checks.length > 0 || handoff
        ? {
            agent: {
              title: "Your agent",
              lead: handoff
                ? `${handoff.title}.`
                : "What your own agent found the last time it looked.",
              lines: factLines(["agent-check"]),
            },
          }
        : null),
    },
  };
}

/** A piece of client work that isn't tied to a repository: one agreement, one row. */
function workRow(exchange: Exchange, nowMs: number): ProjectRow {
  const cells = exchangeCells([exchange], nowMs);
  return {
    id: `work:${exchange.id}`,
    name: exchange.subject,
    sub: `Work for ${exchange.with.name}`,
    cells: {
      live: NONE,
      shipping: NONE,
      agent: NONE,
      open: NONE,
      asked: NONE,
      agreed: cells.agreed,
      owed: cells.owed,
    },
    next: nextFor([exchange], nowMs, { text: "", tone: "quiet" }),
    panels: {
      agreed: cells.panels.agreed
        ? { ...cells.panels.agreed, start: undefined }
        : undefined,
      owed: cells.panels.owed,
    },
  };
}

function aboutSentence(wants: Wants, papers: Papers, today: string): string {
  const after = wants.wants.map((want) => WANT_WORDS[want].says).join(" ");
  const rate = wants.terms.rate ? ` ${wants.terms.rate}.` : "";
  const held = papers.papers
    .filter(
      (paper) => paper.goodUntil === undefined || paper.goodUntil >= today,
    )
    .map((paper) => PAPER_WORDS[paper.kind].inline);
  return `${after}${rate}${held.length > 0 ? ` Holds ${list(held)}.` : ""}`.trim();
}

const ORDER: Record<CellTone, number> = {
  bad: 0,
  plain: 1,
  good: 1,
  offer: 2,
  quiet: 3,
};

export function composeTable(input: TableInput): TableModel {
  const { nowMs, state } = input;
  const today = todayIso(new Date(nowMs));
  const shown = state ? shownProjects(state, input.checks) : [];
  const known = new Set(shown.map((project) => project.fullName));
  const forProject = (id: string) =>
    input.exchanges.filter((exchange) => exchange.about?.projectId === id);
  const loose = input.exchanges.filter(
    (exchange) =>
      !exchange.about?.projectId || !known.has(exchange.about.projectId),
  );
  const work = loose.filter((exchange) => exchange.kind === "agreement");
  const mine = loose.filter((exchange) => exchange.kind !== "agreement");
  const open = composeOpen({
    wants: input.wants,
    papers: input.papers,
    todayIso: today,
  });
  const ready = open.doors.filter((door) => door.missing.length === 0).length;
  const yours = exchangeCells(mine, nowMs);
  const you: ProjectRow = {
    id: YOU,
    name: "You",
    sub: "Not about one project",
    cells: {
      live: NONE,
      shipping: NONE,
      agent: NONE,
      open:
        open.doors.length === 0
          ? { text: "say what you’re after", tone: "offer" }
          : {
              text: String(open.doors.length),
              tone: ready > 0 ? "good" : "plain",
              marks: { filled: ready, total: Math.min(open.doors.length, 8) },
              sub: `${ready} ready`,
            },
      asked: yours.asked,
      agreed: NONE,
      owed: NONE,
    },
    next: nextFor(mine, nowMs, { text: "", tone: "quiet" }),
    panels: {
      asked: yours.panels.asked,
      open: {
        title: "Open to you",
        lead: open.lead,
        lines: open.rows,
      },
    },
  };
  const rows = [
    ...(state
      ? shown.map((project) =>
          projectRow(input, state, project, forProject(project.fullName)),
        )
      : []),
    ...work.map((exchange) => workRow(exchange, nowMs)),
    you,
  ]
    .map((row, index) => ({ row, index }))
    // What needs the person rises; the person's own row always closes the table.
    .sort((a, b) => {
      if ((a.row.id === YOU) !== (b.row.id === YOU)) {
        return a.row.id === YOU ? 1 : -1;
      }
      const rank = (row: ProjectRow) =>
        row.next.question ? 0 : row.next.text ? ORDER[row.next.tone] : 4;
      return rank(a.row) - rank(b.row) || a.index - b.index;
    })
    .map(({ row }) => row);
  const usesAgent = rows.some((row) => row.cells.agent.text !== "");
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
    record,
    sentence: aboutSentence(input.wants, input.papers, today),
    wants: input.wants,
    askWants:
      said === null ||
      input.wants.wants.length === 0 ||
      said >= WANTS_FADE_DAYS,
    connected: state !== null,
    open,
    projects: shown.map((project) => ({
      id: project.fullName,
      name: state ? projectName(state, project) : project.name,
    })),
    rows,
    bands: [
      {
        label: "Checked every night",
        columns: [
          {
            key: "live",
            label: "Live",
            says: "Opens the site linked from the repository and reports what answered.",
          },
          {
            key: "shipping",
            label: "Shipping",
            says: "Counts commits from GitHub. The squares are the last 14 days.",
          },
          // An agent's work is one capability, shown only once someone uses it.
          ...(usesAgent
            ? [
                {
                  key: "agent" as const,
                  label: "Agent",
                  says: "What your own agent checked or is fixing for this project.",
                },
              ]
            : []),
        ],
      },
      {
        label: "Out in Buffalo",
        columns: [
          {
            key: "open",
            label: "Open",
            says: "What you can reach, from sources Buffalo Projects opened and dated.",
          },
          {
            key: "asked",
            label: "Asked",
            says: "People and organizations you put a question to, and who answered.",
          },
          {
            key: "agreed",
            label: "Agreed",
            says: "Work someone signed for.",
            align: "end",
          },
          {
            key: "owed",
            label: "Owed",
            says: "Work delivered and not yet paid.",
            align: "end",
          },
        ],
      },
    ],
  };
}
