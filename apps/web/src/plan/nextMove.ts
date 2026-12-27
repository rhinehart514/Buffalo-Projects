import type { Plan, PlanAnswer, PlanPlace } from "./contracts";
import { mayChase } from "./mayChase";
import type { Schedule, Timed } from "./schedule";

import { counted, listOf } from "@/lib/counted";
import type { MakingWay, StepRule } from "@/openings/steps/contracts";
import { addDays, formatBuffaloDate } from "@/time/buffaloDate";

/**
 * The one move to make first, and why: always a time or an answer someone
 * stated, never a guess about how it will go.
 */
type Next = Plan["next"];

export const WAY_TITLES: Record<MakingWay, string> = {
  any: "Before you sell",
  home: "Made at home",
  kitchen: "Made in a licensed kitchen",
};
const IF_THIS_WAY: Record<MakingWay, string> = {
  any: "",
  home: " if you make it at home",
  kitchen: " if you make it in a licensed kitchen",
};
export const PLACE_NAMES = {
  buffalo: "Buffalo",
  erie: "Erie County",
  niagara: "Niagara County",
} as const;

const stepKey = ({ id }: StepRule) => `step:${id}`;
const sentences = (...parts: readonly (string | null | undefined | false)[]) =>
  parts
    .flatMap((part) =>
      part ? [/[.!?”]$/u.test(part) ? part : `${part}.`] : [],
    )
    .join(" ");

/** With its year only when that isn't this one. */
const dayAs = (today: string) => (day: string) =>
  formatBuffaloDate(day, {
    month: "short",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });

const lengthOf = (days: number) =>
  days >= 14 && days % 7 === 0
    ? counted(days / 7, "week")
    : counted(days, "day");

/** How long its office says, as the end of "The state …". */
const timeSaid = ({ days, means }: NonNullable<StepRule["wait"]>) =>
  ({
    "up-to": `says to allow up to ${lengthOf(days)}`,
    about: `says it takes about ${lengthOf(days)}`,
    before: `wants it at least ${lengthOf(days)} ahead`,
  })[means];

const counts = ({ steps }: Schedule) =>
  steps.filter(({ theirs }) => theirs !== "no");
/**
 * Every step that is only for making it this way is done, so this is how they
 * make it, whatever they once started on the other and whatever is still left
 * for both: sales tax, or a business name that is only maybe theirs.
 */
const settled = (way: Schedule) => {
  const own = counts(way).filter(
    ({ rule, state, theirs }) =>
      rule.way === way.way && !(theirs === "maybe" && state === "todo"),
  );
  return own.length > 0 && own.every(({ state }) => state === "done");
};

/**
 * The ways the next move is read from: the one they settled or last started;
 * before that, every way that can still make their day, so nothing here picks
 * one for them.
 */
export function waysInPlay(
  open: readonly Schedule[],
  by: string | null,
): readonly Schedule[] {
  const done = open.find(settled);
  if (done) {
    return [done];
  }
  const started = open
    .flatMap((way) =>
      way.steps.flatMap(({ rule, answer }) =>
        answer && way.way !== "any" && rule.way === way.way
          ? [{ way, on: answer.askedOn }]
          : [],
      ),
    )
    .sort((a, b) => b.on.localeCompare(a.on))[0];
  if (started) {
    return [started.way];
  }
  const inTime = open.filter(
    ({ allowUntil }) => !by || !allowUntil || allowUntil <= by,
  );
  return inTime.length ? inTime : open;
}

interface Asking {
  readonly today: string;
  readonly by: string | null;
  /** Neither barred nor refused. */
  readonly open: readonly Schedule[];
  readonly refused: readonly Schedule[];
  readonly bars: readonly StepRule[];
  readonly places: readonly PlanPlace[];
  readonly answers: ReadonlyMap<string, PlanAnswer>;
}

/** One sent, whose office's own time has run out. */
function overdue(ways: readonly Schedule[], { today }: Asking): Next {
  const day = dayAs(today);
  const late = ways
    .flatMap(counts)
    .filter(
      ({ rule, state, answer, allowUntil }) =>
        state === "waiting" &&
        answer !== null &&
        allowUntil !== null &&
        allowUntil < today &&
        mayChase(rule, answer.askedOn, today),
    )
    .sort((a, b) => (a.allowUntil ?? "").localeCompare(b.allowUntil ?? ""))[0];
  if (!late?.rule.wait || !late.answer || !late.allowUntil) {
    return null;
  }
  const { rule, answer, allowUntil } = late;
  return {
    key: stepKey(rule),
    title: `Ask ${rule.organization} where it stands`,
    why: sentences(
      `${rule.title}: you sent it ${day(answer.askedOn)}`,
      `${rule.organization} ${timeSaid(late.rule.wait)}, and that passed ${day(allowUntil)}`,
    ),
  };
}

function whyStep(
  { rule, tail, holds }: Timed,
  way: Schedule,
  undecided: boolean,
  { today, by, refused }: Asking,
): string {
  const day = dayAs(today);
  // The time that matters is the longest on what this one holds up.
  const line = [rule];
  for (let on = holds; on; ) {
    line.push(on);
    on = way.steps.find((step) => step.rule === on)?.holds ?? null;
  }
  const timed = line.reduce((longest, each) =>
    (each.wait?.days ?? 0) > (longest.wait?.days ?? 0) ? each : longest,
  );
  const several = line.filter(({ wait }) => wait).length > 1;
  const decides =
    tail > 0 && addDays(today, tail) === way.allowUntil
      ? `, so this decides your date${undecided ? IF_THIS_WAY[rule.way] : ""}`
      : "";
  const sendBy = by && tail > 0 ? addDays(by, -tail) : null;
  const no = refused
    .flatMap(counts)
    .find(({ state }) => state === "refused")?.rule;
  return sentences(
    no && `${no.title} came back no, and this way is still open`,
    timed.wait
      ? timed === rule
        ? `${rule.organization} ${timeSaid(timed.wait)}${decides}`
        : `It comes before “${timed.title}”. ${timed.organization} ${timeSaid(timed.wait)}${decides}`
      : `${rule.organization} doesn’t say how long it takes, so ask when you start`,
    several && `Adding up each office’s time, that’s ${lengthOf(tail)}`,
    by !== null &&
      by < today &&
      `The day you wanted, ${day(by)}, has passed, so pick a new one`,
    by !== null &&
      by >= today &&
      sendBy !== null &&
      (sendBy >= today
        ? `To sell by ${day(by)}, start it by ${day(sendBy)}`
        : `To sell by ${day(by)} it had to be started by ${day(sendBy)}. Ask if it can go faster, or pick a later day`),
    rule.who && `Who it’s for: ${rule.who.text}`,
    rule.place !== null && `This one is for ${PLACE_NAMES[rule.place]}`,
  );
}

/** The step they can start today that has the least room before their day. */
function readyStep(
  ways: readonly Schedule[],
  asking: Asking,
  theirs: Timed["theirs"],
): Next {
  const first = ways
    .flatMap((way) =>
      counts(way)
        .filter((step) => step.ready && step.theirs === theirs)
        .map((step) => ({ step, way })),
    )
    .sort((a, b) => b.step.tail - a.step.tail)[0];
  return first
    ? {
        key: stepKey(first.step.rule),
        title: first.step.rule.title,
        why: whyStep(first.step, first.way, ways.length > 1, asking),
      }
    : null;
}

/**
 * A place, once there is nothing left for them to send first. A step that is
 * only maybe theirs doesn't hold it up: there is no way to tell us it isn't.
 */
function aPlace(ways: readonly Schedule[], asking: Asking): Next {
  const day = dayAs(asking.today);
  const clear = ways.find((way) =>
    counts(way).every(
      ({ state, theirs }) => state !== "todo" || theirs === "maybe",
    ),
  );
  if (!clear) {
    return null;
  }
  const out = counts(clear).flatMap(({ rule, state }) =>
    state === "waiting" ? [rule.title] : [],
  );
  const maybe = counts(clear).flatMap(({ rule, state }) =>
    state === "todo" ? [rule.title] : [],
  );
  const check =
    maybe.length > 0 && `See first if you need this: ${listOf(maybe)}`;
  const said = ({ opening }: PlanPlace) => asking.answers.get(opening.key);
  const booked = asking.places.find((place) => said(place)?.said === "yes");
  if (booked) {
    const { answeredOn, note } = said(booked) ?? {};
    return {
      key: booked.opening.key,
      title: `You’re booked at ${booked.opening.title}`,
      why: sentences(
        answeredOn ? `They said yes ${day(answeredOn)}` : "They said yes",
        note ? `You noted: “${note}”` : null,
        out.length > 0 && `Still waiting to hear on ${listOf(out)}`,
        check,
      ),
    };
  }
  const free = asking.places.filter((place) => !said(place));
  const place =
    free.find(({ when }) => when === "now") ??
    free.find(({ when }) => when === "ask");
  if (!place) {
    return null;
  }
  const { key, title, closesOn } = place.opening;
  const now = place.when === "now";
  return {
    key,
    title: now ? `Apply to ${title}` : `Ask ${title} if it’s taking makers`,
    why: sentences(
      now
        ? `It’s taking new makers now${closesOn ? `, until ${day(closesOn)}` : ""}`
        : "Its page doesn’t say, so asking is how to find out",
      out.length > 0
        ? `You’re still waiting to hear on ${listOf(out)}, so ask if you can apply before then`
        : null,
      check,
    ),
  };
}

/** Every way is closed: the office that said no is who can say what would change it. */
function stuck({ today, refused, bars, answers }: Asking): Next {
  const day = dayAs(today);
  const no = refused
    .flatMap(counts)
    .filter(({ state }) => state === "refused")
    .sort((a, b) =>
      (b.answer?.answeredOn ?? "").localeCompare(a.answer?.answeredOn ?? ""),
    )[0];
  if (no) {
    const { answeredOn, note } = no.answer ?? {};
    return {
      key: stepKey(no.rule),
      title: `Ask ${no.rule.organization} what would change its answer`,
      why: sentences(
        `${no.rule.title} came back no${answeredOn ? ` ${day(answeredOn)}` : ""}, and no other way here is open`,
        note ? `You noted: “${note}”` : null,
      ),
    };
  }
  // Asked already: nothing more to do until they hear.
  const [bar] = bars.filter((each) => !answers.has(stepKey(each)));
  return bar
    ? {
        key: stepKey(bar),
        title: `Ask ${bar.organization} what would be allowed`,
        why: sentences(`Its page says: “${bar.what.source.quote}”`),
      }
    : null;
}

export function nextMove(asking: Asking): Next {
  const { open, by } = asking;
  if (!open.length) {
    return stuck(asking);
  }
  const ways = waysInPlay(open, by);
  return (
    // Until one is settled, a late answer on either way is worth asking about.
    overdue(ways.some(settled) ? ways : open, asking) ??
    readyStep(ways, asking, "yes") ??
    aPlace(ways, asking) ??
    readyStep(ways, asking, "maybe")
  );
}
