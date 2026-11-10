// Compose Home from what the stores already hold. Pure: the clock and every
// record come in as arguments, so the same function draws a fixture, an
// emulator account or production.

import type { Handoff, ProjectCheck } from "@buffalo/schema";

import type {
  HomeWallModel,
  PendingQuestion,
  SideNote,
  StatementGroup,
  StatementLine,
} from "./contracts";

import {
  WEEKLY_COHORT_NIGHT,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";
import type { ImportedProject } from "@/projectImport/github";
import { needsYou, type ImportState } from "@/projectImport/model";
import {
  gridStatements,
  projectName,
  shownProjects,
} from "@/projectImport/statements";
import { byStanding, standing } from "@/record/statements";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

export interface HomeInput {
  readonly name: string;
  readonly state: ImportState | null;
  readonly checks: readonly ProjectCheck[];
  readonly handoffs: readonly Handoff[];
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

export function composeHome(input: HomeInput): HomeWallModel {
  const { state, nowMs } = input;
  const base = {
    name: input.name,
    night: night(nowMs),
    perSquare: 1,
    latestDays: 7,
    marks: marks(nowMs),
  };
  if (!state) {
    return {
      ...base,
      connected: false,
      groundLine: "Bring your projects in and this fills itself every night.",
      questions: [],
      staysTrue: {
        statement: "Nothing to stand behind yet.",
        groups: [],
      },
      series: Array<number>(DAYS).fill(0),
    };
  }
  const shown = shownProjects(state, input.checks);
  const series = sumSeries(shown);
  const total = series.reduce((sum, count) => sum + count, 0);
  const perSquare = Math.max(
    1,
    Math.ceil(Math.max(...series) / GROUND_SQUARES),
  );
  const statements = byStanding(gridStatements(state, input.checks), nowMs);
  const lead = statements.find((statement) => statement.holds);
  const leadChecked = lead ? standing(lead, nowMs).checked.ago : null;
  const grouped = new Map<string, StatementLine[]>();
  for (const statement of statements) {
    if (statement === lead) {
      continue;
    }
    const { checked, weight } = standing(statement, nowMs);
    const lines = grouped.get(statement.about) ?? [];
    lines.push({
      id: statement.id,
      says: statement.says,
      behind: `${statement.standsBehind}${statement.simulated ? ", simulated" : ""} · checked ${checked.ago}`,
      weight,
      holds: statement.holds,
    });
    grouped.set(statement.about, lines);
  }
  // Map order follows byStanding, so the strongest project reads first.
  const groups: StatementGroup[] = [...grouped].map(([about, lines]) => ({
    about,
    lines,
  }));
  const hidden = groups.length - GROUPS_SHOWN;
  return {
    ...base,
    connected: true,
    perSquare,
    groundLine: `${plural(total, "commit")} across ${plural(shown.length, "project")} in 30 days.${perSquare > 1 ? ` A square is ${perSquare} commits.` : ""}`,
    questions: questions(state, shown, input.handoffs),
    withAgent: withAgent(state, input.handoffs),
    pickUp: pickUp(state, shown, nowMs),
    staysTrue: {
      statement: lead
        ? `${lead.about}: ${lead.says.replace(/\.$/, "")}, ${leadChecked}.`
        : "Nothing holds right now.",
      groups: groups.slice(0, GROUPS_SHOWN),
      more:
        hidden > 0
          ? {
              label: `${plural(hidden, "more project")} on your grid`,
              href: "/app/import",
            }
          : undefined,
    },
    series,
  };
}
