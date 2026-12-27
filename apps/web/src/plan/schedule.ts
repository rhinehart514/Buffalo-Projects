import type { PlanAnswer, PlanStep, PlanWay } from "./contracts";

import type { MakingWay, StepRule } from "@/openings/steps/contracts";
import { addDays } from "@/time/buffaloDate";

/**
 * One way's steps in order, with their days. It adds up only days an office
 * states; one that states none counts as no days here and is counted apart.
 */
export interface Timed {
  readonly rule: StepRule;
  readonly state: PlanStep["state"];
  readonly answer: PlanAnswer | null;
  readonly ready: boolean;
  /** The day it was sent, or the first day it could be. */
  readonly from: string;
  readonly allowUntil: string | null;
  /** Stated days from sending this until everything that needs it is back. */
  readonly tail: number;
  /** The step that needs this one and makes `tail` longest. */
  readonly holds: StepRule | null;
  /**
   * Whether it is this person's to do: a step for one county is only maybe
   * theirs until they go to that county for something, and then another
   * county's isn't. It stays on the list either way.
   */
  readonly theirs: "yes" | "maybe" | "no";
}

export interface Schedule {
  readonly way: MakingWay;
  readonly steps: readonly Timed[];
  readonly allowUntil: PlanWay["allowUntil"];
  readonly untimed: number;
  /** A step on it came back no. */
  readonly refused: boolean;
}

const daysOf = (rule: StepRule) => rule.wait?.days ?? 0;
const latest = (days: readonly string[]) => [...days].sort().at(-1) ?? null;

/** What each step waits for on this way. A loop in the rules is cut where it closes. */
function needsOf(rules: readonly StepRule[]): Map<string, readonly string[]> {
  const byId = new Map(rules.map((rule) => [rule.id, rule]));
  const needs = new Map<string, readonly string[]>();
  const above = new Set<string>();
  const visit = (rule: StepRule) => {
    above.add(rule.id);
    const kept = rule.after.filter((id) => {
      const first = byId.get(id);
      if (!first || above.has(id)) {
        return false;
      }
      if (!needs.has(id)) {
        visit(first);
      }
      return true;
    });
    above.delete(rule.id);
    needs.set(rule.id, kept);
  };
  for (const rule of rules) {
    if (!needs.has(rule.id)) {
      visit(rule);
    }
  }
  return needs;
}

/** What a step needs comes before it; among those free to go, the longest wait first. */
function inOrder(
  rules: readonly StepRule[],
  needs: ReadonlyMap<string, readonly string[]>,
): StepRule[] {
  const left = [...rules].sort((a, b) => daysOf(b) - daysOf(a));
  const placed: StepRule[] = [];
  const done = new Set<string>();
  while (left.length) {
    const at = left.findIndex((rule) =>
      (needs.get(rule.id) ?? []).every((id) => done.has(id)),
    );
    // Loops are cut above, so one is always free; the first stands in for none.
    const [rule] = left.splice(Math.max(at, 0), 1);
    if (rule) {
      placed.push(rule);
      done.add(rule.id);
    }
  }
  return placed;
}

const SAID = { yes: "done", no: "refused", nothing: "waiting" } as const;

const countyOf = (place: NonNullable<StepRule["place"]>) =>
  place === "buffalo" ? "erie" : place;

/**
 * Where a step stands. Once an office says yes to a later step, what that one
 * needed first is behind them, whether or not they noted it.
 */
function statesOf(
  ordered: readonly StepRule[],
  needs: ReadonlyMap<string, readonly string[]>,
  answers: ReadonlyMap<string, PlanAnswer>,
): Map<string, PlanStep["state"]> {
  const states = new Map<string, PlanStep["state"]>();
  for (const rule of [...ordered].reverse()) {
    const answer = answers.get(rule.id);
    const behind = ordered.some(
      ({ id }) =>
        states.get(id) === "done" && (needs.get(id) ?? []).includes(rule.id),
    );
    states.set(
      rule.id,
      answer ? SAID[answer.said ?? "nothing"] : behind ? "done" : "todo",
    );
  }
  return states;
}

export function scheduleOf(
  way: MakingWay,
  rules: readonly StepRule[],
  answers: ReadonlyMap<string, PlanAnswer>,
  today: string,
): Schedule {
  const needs = needsOf(rules);
  const ordered = inOrder(rules, needs);
  const states = statesOf(ordered, needs, answers);
  const counties = new Set(
    rules.flatMap(({ id, place }) =>
      place && answers.has(id) ? [countyOf(place)] : [],
    ),
  );

  const tails = new Map<string, { days: number; holds: StepRule | null }>();
  for (const rule of [...ordered].reverse()) {
    const longest = ordered
      .filter(
        ({ id }) =>
          states.get(id) !== "done" && (needs.get(id) ?? []).includes(rule.id),
      )
      .sort(
        (a, b) => (tails.get(b.id)?.days ?? 0) - (tails.get(a.id)?.days ?? 0),
      )[0];
    tails.set(rule.id, {
      days: daysOf(rule) + (longest ? (tails.get(longest.id)?.days ?? 0) : 0),
      holds: longest ?? null,
    });
  }

  /** The day each would be behind them; null once a no stands before it. */
  const over = new Map<string, string | null>();
  const steps = ordered.map((rule): Timed => {
    const state = states.get(rule.id) ?? "todo";
    const answer = answers.get(rule.id) ?? null;
    const before = (needs.get(rule.id) ?? []).map((id) => over.get(id) ?? null);
    const stopped = state === "todo" && before.includes(null);
    const from =
      state === "waiting" && answer
        ? answer.askedOn
        : (latest([today, ...before.filter((day) => day !== null)]) ?? today);
    const until = addDays(from, daysOf(rule));
    const cut = state === "refused" || stopped;
    over.set(
      rule.id,
      cut ? null : state === "done" ? today : latest([today, until]),
    );
    return {
      rule,
      state,
      answer,
      ready:
        state === "todo" &&
        (needs.get(rule.id) ?? []).every((id) => states.get(id) === "done"),
      from: answer?.askedOn ?? from,
      allowUntil: cut || state === "done" || !rule.wait ? null : until,
      tail: tails.get(rule.id)?.days ?? 0,
      holds: tails.get(rule.id)?.holds ?? null,
      theirs:
        !rule.place || counties.has(countyOf(rule.place))
          ? "yes"
          : counties.size
            ? "no"
            : "maybe",
    };
  });

  const counted = steps.filter(({ theirs }) => theirs !== "no");
  const sure = steps.filter(({ theirs }) => theirs === "yes");
  const refused = counted.some(({ state }) => state === "refused");
  return {
    way,
    steps,
    refused,
    // A way that got a no has no day to wait for. One only maybe theirs
    // doesn't move the day: most people it lists won't need it.
    allowUntil: refused
      ? null
      : latest(sure.flatMap(({ allowUntil }) => allowUntil ?? [])),
    untimed: sure.filter(({ rule, state }) => !rule.wait && state !== "done")
      .length,
  };
}
