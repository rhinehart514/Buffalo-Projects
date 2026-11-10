// Compose Home from what the stores already hold. Pure: the clock and every
// record come in as arguments, so the same function draws a fixture, an
// emulator account or production.

import type { Handoff, ProjectCheck } from "@buffalo/schema";

import { composeBetween } from "./betweenModel";
import type {
  HomeWallModel,
  PendingQuestion,
  SideNote,
  StatementGroup,
  StatementLine,
  WantsModel,
} from "./contracts";
import { composeFigures, composeReach, composeTracks } from "./dashboardModel";
import { composeOpen } from "./openModel";

import type { Exchange } from "@/exchanges/contracts";
import { exchangesStatements } from "@/exchanges/statements";
import {
  WEEKLY_COHORT_NIGHT,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";
import type { Papers } from "@/papers/contracts";
import { papersStatements } from "@/papers/statements";
import type { ImportedProject } from "@/projectImport/github";
import { needsYou, type ImportState } from "@/projectImport/model";
import {
  gridStatements,
  projectName,
  shownProjects,
} from "@/projectImport/statements";
import {
  byStanding,
  standing,
  STATEMENT_FADES_DAYS,
  type Statement,
} from "@/record/statements";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";
import { WANT_WORDS, type Wants } from "@/wants/contracts";
import { wantsStatements } from "@/wants/statements";

export interface HomeInput {
  readonly name: string;
  readonly state: ImportState | null;
  readonly checks: readonly ProjectCheck[];
  readonly handoffs: readonly Handoff[];
  readonly exchanges: readonly Exchange[];
  readonly wants: Wants;
  readonly papers: Papers;
  readonly nowMs: number;
}

const OPEN_HANDOFF = new Set(["queued", "claimed"]);
const DAYS = 30;
/** Quiet this many days after real work, and a project is worth picking up. */
const PICK_UP_AFTER_DAYS = 3;
/** The busiest day fills at most this many squares (five across, sixteen up). */
const GROUND_SQUARES = 80;
/** Projects listed under "Stays true"; the rest are a link to the grid. */
const GROUPS_SHOWN = 4;

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

function sumSeries(projects: readonly ImportedProject[]): number[] {
  const total = Array<number>(DAYS).fill(0);
  for (const project of projects) {
    const series = project.commitsByDay ?? [];
    const offset = DAYS - series.length;
    series.forEach((count, index) => {
      total[offset + index] = (total[offset + index] ?? 0) + count;
    });
  }
  return total;
}

function trailingQuietDays(series: readonly number[]): number {
  let days = 0;
  for (
    let index = series.length - 1;
    index >= 0 && series[index] === 0;
    index -= 1
  ) {
    days += 1;
  }
  return days;
}

function buffaloDay(ms: number, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    ...options,
  }).format(ms);
}

function weekday(daysAgo: number, nowMs: number): string {
  return buffaloDay(nowMs - daysAgo * 86_400_000, { weekday: "long" });
}

/** The project that had momentum and lost it most recently. */
function pickUp(
  state: ImportState,
  shown: readonly ImportedProject[],
  nowMs: number,
): SideNote | undefined {
  let best: { project: ImportedProject; quiet: number; before: number } | null =
    null;
  for (const project of shown) {
    const series = project.commitsByDay ?? [];
    const quiet = trailingQuietDays(series);
    const before = series.reduce((sum, count) => sum + count, 0);
    if (quiet < PICK_UP_AFTER_DAYS || quiet >= series.length || before < 5) {
      continue;
    }
    if (
      !best ||
      quiet < best.quiet ||
      (quiet === best.quiet && before > best.before)
    ) {
      best = { project, quiet, before };
    }
  }
  if (!best) {
    return undefined;
  }
  const name = projectName(state, best.project);
  const stopped =
    best.quiet < 7 ? weekday(best.quiet, nowMs) : `${best.quiet} days ago`;
  return {
    label: "Pick up",
    statement: `${name} stopped ${stopped}, ${plural(best.before, "commit")} in.`,
    action: { label: "Open it", href: "/app/projects" },
  };
}

function questions(
  state: ImportState,
  shown: readonly ImportedProject[],
  handoffs: readonly Handoff[],
): PendingQuestion[] {
  const held = new Set(
    handoffs
      .filter(
        (handoff) => handoff.kind === "fix" && OPEN_HANDOFF.has(handoff.status),
      )
      .map((handoff) => handoff.repo),
  );
  const byRepo = new Map(shown.map((project) => [project.fullName, project]));
  return needsYou([...shown], (project) => ({
    show: byRepo.has(project.fullName),
  }))
    .filter((item) => !held.has(item.repo))
    .map((item) => {
      const project = byRepo.get(item.repo);
      const name = project ? projectName(state, project) : item.repo;
      return {
        id: `fix:${item.repo}:${item.text}`,
        question: item.text,
        context: `${name} · seen on the nightly check`,
        yes: "Hand it to your agent",
        no: "Not now",
        onYes: { kind: "handoff", repo: item.repo, problem: item.text },
      };
    });
}

function withAgent(
  state: ImportState,
  handoffs: readonly Handoff[],
): SideNote | undefined {
  const open = handoffs.filter((handoff) => OPEN_HANDOFF.has(handoff.status));
  const [first] = open;
  if (!first) {
    return undefined;
  }
  const project = state.projects.find((item) => item.fullName === first.repo);
  const name = project ? projectName(state, project) : first.repo;
  const who = first.claimedBy
    ? first.claimedBy.replace(/^cli:/, "")
    : "Waiting for an agent";
  return {
    label:
      open.length === 1
        ? "With your agent"
        : `With your agents · ${open.length}`,
    statement: `${name}: ${first.title}`,
    detail: first.claimedBy ? `${who} has it.` : `${who} to pick it up.`,
  };
}

function night(nowMs: number): SideNote | undefined {
  const [next] = upcomingCohortNights(todayIso(new Date(nowMs)), 1);
  if (!next) {
    return undefined;
  }
  const isToday = next === todayIso(new Date(nowMs));
  const day = isToday
    ? "Tonight"
    : buffaloDay(Date.parse(`${next}T12:00:00Z`), {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
  return {
    label: `${day} · ${WEEKLY_COHORT_NIGHT.hours}`,
    statement: `Build night at ${WEEKLY_COHORT_NIGHT.place}.`,
    action: { label: "Details", href: WEEKLY_COHORT_NIGHT.path },
  };
}

function marks(nowMs: number): string[] {
  return [DAYS - 1, 21, 14, 7, 0].map((daysAgo) =>
    daysAgo === 0
      ? "Today"
      : buffaloDay(nowMs - daysAgo * 86_400_000, {
          month: "short",
          day: "numeric",
        }),
  );
}

/** What the person is after, and whether Home should ask them again. */
function wantsModel(wants: Wants, nowMs: number): WantsModel {
  const line = wants.wants.map((want) => WANT_WORDS[want].says).join(" ");
  if (wants.saidAt === null || wants.wants.length === 0) {
    return {
      chosen: wants.wants,
      line,
      ask: true,
      prompt: "What are you after?",
    };
  }
  const days = Math.floor((nowMs - Date.parse(wants.saidAt)) / 86_400_000);
  return {
    chosen: wants.wants,
    line,
    ask: days >= STATEMENT_FADES_DAYS,
    prompt: `You said this ${plural(days, "day")} ago. Still true?`,
  };
}

/** What the Grid adds to Home. Empty for someone who hasn't connected GitHub. */
function gridPart(input: HomeInput) {
  const { state, nowMs } = input;
  if (!state) {
    return {
      connected: false,
      groundLine: "Connect GitHub and your projects fill in every night.",
      questions: [],
      withAgent: undefined,
      pickUp: undefined,
      statements: [],
      series: Array<number>(DAYS).fill(0),
      perSquare: 1,
    };
  }
  const shown = shownProjects(state, input.checks);
  const series = sumSeries(shown);
  const total = series.reduce((sum, count) => sum + count, 0);
  const perSquare = Math.max(
    1,
    Math.ceil(Math.max(...series) / GROUND_SQUARES),
  );
  return {
    connected: true,
    groundLine: `${plural(total, "commit")} across ${plural(shown.length, "project")} in 30 days.${perSquare > 1 ? ` A square is ${perSquare} commits.` : ""}`,
    questions: questions(state, shown, input.handoffs),
    withAgent: withAgent(state, input.handoffs),
    pickUp: pickUp(state, shown, nowMs),
    statements: gridStatements(state, input.checks),
    series,
    perSquare,
  };
}

function staysTrue(
  all: readonly Statement[],
  nowMs: number,
): HomeWallModel["staysTrue"] {
  const statements = byStanding(all, nowMs);
  const lead = statements.find((statement) => statement.holds);
  const leadChecked = lead ? standing(lead, nowMs).checked.ago : null;
  const grouped = new Map<string, StatementLine[]>();
  for (const statement of statements) {
    if (statement === lead) {
      continue;
    }
    const { checked, weight } = standing(statement, nowMs);
    const lines = grouped.get(statement.about) ?? [];
    const when =
      statement.source === "you" || statement.source === "exchange"
        ? `said ${checked.ago}`
        : `checked ${checked.ago}`;
    lines.push({
      id: statement.id,
      says: statement.says,
      behind: `${statement.standsBehind}${statement.simulated ? ", simulated" : ""} · ${when}`,
      weight,
      holds: statement.holds,
    });
    grouped.set(statement.about, lines);
  }
  // Map order follows byStanding, so the strongest subject reads first.
  const groups: StatementGroup[] = [...grouped].map(([about, lines]) => ({
    about,
    lines,
  }));
  const hidden = groups.length - GROUPS_SHOWN;
  return {
    statement: lead
      ? `${lead.about}: ${lead.says.replace(/\.$/, "")}, ${leadChecked}.`
      : "Nothing to stand behind yet.",
    groups: groups.slice(0, GROUPS_SHOWN),
    more:
      hidden > 0
        ? {
            label: `${hidden.toLocaleString("en-US")} more on your record`,
            href: "/app/import",
          }
        : undefined,
  };
}

export function composeHome(input: HomeInput): HomeWallModel {
  const { nowMs } = input;
  const grid = gridPart(input);
  const between = composeBetween(input.exchanges, nowMs);
  const today = todayIso(new Date(nowMs));
  const open = composeOpen({
    wants: input.wants,
    papers: input.papers,
    todayIso: today,
  });
  const all = [
    ...grid.statements,
    ...exchangesStatements(input.exchanges),
    ...wantsStatements(input.wants, "You"),
    ...papersStatements(input.papers, "You", today),
  ];
  return {
    name: input.name,
    wants: wantsModel(input.wants, nowMs),
    open,
    figures: composeFigures({
      doors: open.doors,
      exchanges: input.exchanges,
      papers: open.papers,
      holding: all.filter((statement) => statement.holds).length,
      broken: all.filter((statement) => !statement.holds).length,
      nowMs,
    }),
    reach: composeReach(open.doors),
    calendar: composeTracks(input.exchanges, nowMs),
    waiting: between.waiting,
    night: night(nowMs),
    connected: grid.connected,
    groundLine: grid.groundLine,
    // What another person is waiting on comes before what a nightly check found.
    questions: [...between.questions, ...grid.questions],
    withAgent: grid.withAgent,
    pickUp: grid.pickUp,
    staysTrue: staysTrue(all, nowMs),
    series: grid.series,
    perSquare: grid.perSquare,
    latestDays: 7,
    marks: marks(nowMs),
  };
}
