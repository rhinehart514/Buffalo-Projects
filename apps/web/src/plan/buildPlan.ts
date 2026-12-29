import type {
  Plan,
  PlanAnswer,
  PlanPlace,
  PlanStep,
  PlanWay,
} from "./contracts";
import { nextMove, PLACE_NAMES, WAY_TITLES, waysInPlay } from "./nextMove";
import { scheduleOf, type Schedule, type Timed } from "./schedule";

import {
  type Opening,
  type Product,
  PRODUCT_GOODS,
} from "@/openings/contracts";
import type { MakingWay, StepRule } from "@/openings/steps/contracts";
import { addDays, formatBuffaloDate } from "@/time/buffaloDate";

export interface PlanInput {
  readonly product: Product;
  readonly by: string | null;
  readonly today: string;
  readonly rules: readonly StepRule[];
  readonly places: readonly Opening[];
  readonly answers: readonly PlanAnswer[];
}

/**
 * Where asking for one thing stands when several people on a project asked,
 * or someone asked twice: the last answer, unless they asked again after a no.
 */
function standingAnswer(all: readonly PlanAnswer[]): PlanAnswer | undefined {
  const heard = all
    .filter(({ said }) => said !== null)
    .sort(
      (a, b) =>
        (b.answeredOn ?? "").localeCompare(a.answeredOn ?? "") ||
        (a.said ?? "").localeCompare(b.said ?? ""),
    )[0];
  const waiting = all
    .filter(({ said }) => said === null)
    .sort((a, b) => b.askedOn.localeCompare(a.askedOn))[0];
  return heard?.said === "no" &&
    waiting &&
    waiting.askedOn > (heard.answeredOn ?? "")
    ? waiting
    : (heard ?? waiting);
}

function byKey(answers: readonly PlanAnswer[]): Map<string, PlanAnswer> {
  return new Map(
    [...new Set(answers.map(({ key }) => key))].flatMap((key) => {
      const answer = standingAnswer(answers.filter((each) => each.key === key));
      return answer ? [[key, answer] as const] : [];
    }),
  );
}

/** Whom a step is for, when that isn't everyone, with the place it is limited to. */
function whoOf({ who, place }: StepRule): string | null {
  const where = place && PLACE_NAMES[place];
  if (!where || who?.text.includes(where)) {
    return who?.text ?? null;
  }
  return who ? `${who.text} (${where} only)` : `${where} only`;
}

function stepOf(timed: Timed, by: string | null): PlanStep {
  const { rule, state, answer, ready, from, allowUntil, tail, theirs } = timed;
  const said = [rule.what, rule.who, rule.cost, rule.wait].flatMap((each) =>
    each ? [each.source] : [],
  );
  return {
    key: `step:${rule.id}`,
    title: rule.title,
    organization: rule.organization,
    what: rule.what.text,
    who: whoOf(rule),
    cost: rule.cost?.text ?? null,
    wait: rule.wait?.text ?? null,
    state,
    maybe: theirs !== "yes",
    ready,
    askedOn: answer?.askedOn ?? null,
    answeredOn: answer?.answeredOn ?? null,
    note: answer?.note ?? null,
    from,
    allowUntil,
    sendBy: by && state === "todo" ? addDays(by, -tail) : null,
    applyUrl: rule.applyUrl,
    sources: [
      ...new Map(
        said.map((source) => [`${source.url} ${source.quote}`, source]),
      ).values(),
    ],
  };
}

const WHENS: readonly PlanPlace["when"][] = [
  "now",
  "opens",
  "ask",
  "closes-first",
];

function whenOf(
  { status = "open", closesOn, opensOn }: Opening,
  today: string,
  allowUntil: string | null,
): PlanPlace["when"] {
  if (closesOn && closesOn < today) {
    return "ask";
  }
  if (closesOn && allowUntil && closesOn < allowUntil) {
    return "closes-first";
  }
  if (status === "later" || (opensOn && opensOn > today)) {
    return "opens";
  }
  return status === "ask" ? "ask" : "now";
}

function placesOf(
  places: readonly Opening[],
  answers: ReadonlyMap<string, PlanAnswer>,
  today: string,
  allowUntil: string | null,
): PlanPlace[] {
  const rank = ({ opening, when }: PlanPlace) => {
    const said = answers.get(opening.key)?.said;
    return said === "yes"
      ? -1
      : said === "no"
        ? WHENS.length
        : WHENS.indexOf(when);
  };
  return places
    .map((opening): PlanPlace => {
      const answer = answers.get(opening.key);
      return answer?.said === "yes"
        ? {
            opening: {
              ...opening,
              facts: [
                `You’re booked: they said yes ${formatBuffaloDate(answer.answeredOn ?? answer.askedOn, { month: "short" })}`,
                ...opening.facts,
              ],
            },
            when: "now",
          }
        : { opening, when: whenOf(opening, today, allowUntil) };
    })
    .sort((a, b) => rank(a) - rank(b));
}

/** The earliest any of these could be done; null when one states no time. */
function soonest(ways: readonly Schedule[]): string | null {
  const days = ways.map(({ allowUntil }) => allowUntil);
  return days.includes(null)
    ? null
    : (days.flatMap((day) => day ?? []).sort()[0] ?? null);
}

/** The way to a first sale, from quoted rules and what came back. Pure. */
export function buildPlan(input: PlanInput): Plan {
  const { product, by, today, places } = input;
  const rules = input.rules.filter(({ products }) =>
    products.includes(product),
  );
  const answers = byKey(input.answers);
  const stepAnswers = new Map(
    rules.flatMap(({ id }) => {
      const answer = answers.get(`step:${id}`);
      return answer ? [[id, answer] as const] : [];
    }),
  );
  const names: readonly MakingWay[] =
    PRODUCT_GOODS[product] === "food" ? ["home", "kitchen"] : ["any"];
  // Silence isn't permission: a way no rule speaks to is left out while another has rules.
  const spoken = names.filter((name) => rules.some(({ way }) => way === name));
  const ways = (spoken.length ? spoken : names).map((name) => {
    const here = rules.filter(({ way }) => way === "any" || way === name);
    const bar = here.find(({ effect }) => effect === "bars") ?? null;
    return {
      bar,
      schedule: scheduleOf(name, bar ? [] : here, stepAnswers, today),
    };
  });

  const free = ways.flatMap(({ bar, schedule }) => (bar ? [] : [schedule]));
  const open = free.filter(({ refused }) => !refused);
  const inPlay = waysInPlay(open, by);
  const planPlaces = placesOf(places, answers, today, soonest(inPlay));
  return {
    product,
    by,
    ways: ways.map(
      ({ bar, schedule }): PlanWay => ({
        way: schedule.way,
        title: WAY_TITLES[schedule.way],
        barred: bar && { text: bar.what.text, ...bar.what.source },
        steps: schedule.steps.map((step) => stepOf(step, by)),
        allowUntil: schedule.allowUntil,
        untimed: schedule.untimed,
      }),
    ),
    places: planPlaces,
    next: nextMove({
      today,
      by,
      open,
      refused: free.filter(({ refused }) => refused),
      bars: ways.flatMap(({ bar }) => bar ?? []),
      places: planPlaces,
      answers,
    }),
  };
}
