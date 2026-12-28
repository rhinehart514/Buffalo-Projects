/** The way from here to what they're after, drawn along the foot of the night. */
import { m } from "motion/react";
import { useEffect, useRef } from "react";

import { cx } from "../cx";
import type { Next, State, Thing } from "../model/engine";
import * as K from "../model/projectKinds";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { say } from "./parts";

import { Check, RocketMark } from "@/icons";
import type { Plan } from "@/plan/contracts";

export interface Stop {
  readonly key: string;
  readonly name: string;
  /** The day, the count or what became of it. */
  readonly note: string;
  readonly state: "done" | "waiting" | "todo";
}

const some = (n: number, one: string, many: string) =>
  n ? `${n} ${n === 1 ? one : many}` : "";

/** The official steps in order, then selling it. */
export function stepsOf(plan: Plan): Stop[] {
  const way = plan.ways.find((each) => !each.barred);
  if (!way) {
    return [];
  }
  const now = plan.places.filter(({ when }) => when === "now").length;
  return [
    ...way.steps.map(
      (step): Stop => ({
        key: step.key,
        name: step.title,
        state:
          step.state === "done" || step.state === "waiting"
            ? step.state
            : "todo",
        note:
          step.state === "done"
            ? "Done"
            : step.state === "refused"
              ? "They said no"
              : step.state === "waiting"
                ? step.askedOn
                  ? `Sent ${say(step.askedOn)}`
                  : "Sent"
                : step.maybe
                  ? "Maybe yours"
                  : step.allowUntil
                    ? `Allow until ${say(step.allowUntil)}`
                    : "",
      }),
    ),
    {
      key: "sell",
      name: "Sell it",
      state: "todo",
      note: some(now, "place taking makers", "places taking makers"),
    },
  ];
}

/** Looking for work: what fits, what went out, what came back. */
function huntOf(t: Thing, s: State, fits: number): Stop[] {
  const mine = Object.entries(s.out).filter(([key]) =>
      key.startsWith(`${t.id}/`),
    ),
    yes = mine.filter(([, o]) => o.st === "yes").length;
  return [
    {
      key: "fits",
      name: "Fits you",
      note: some(fits, "job", "jobs"),
      state: fits ? "done" : "todo",
    },
    {
      key: "sent",
      name: "Sent",
      note: some(mine.length, "job", "jobs"),
      state: mine.length ? "done" : "todo",
    },
    {
      key: "back",
      name: "They said yes",
      note: some(yes, "job", "jobs"),
      state: yes ? "done" : "todo",
    },
    { key: "start", name: "First day", note: "", state: "todo" },
  ];
}

/** Anything else they make: its parts, and how much each one opens. */
const partsOf = (t: Thing, nexts: readonly Next[]): Stop[] =>
  [...K.partsOf(t)]
    .sort(
      (a, b) => Number(t.have.includes(b.id)) - Number(t.have.includes(a.id)),
    )
    .map((p) => {
      const opens = nexts.find(({ id }) => id === p.id)?.gains.length ?? 0;
      return t.have.includes(p.id)
        ? { key: p.id, name: p.name, note: "Done", state: "done" }
        : {
            key: p.id,
            name: p.name,
            note: opens ? `Opens ${opens} more` : "",
            state: "todo",
          };
    });

export const roadOf = (
  t: Thing,
  s: State,
  plan: Plan | null | undefined,
  nexts: readonly Next[],
  fits: number,
): Stop[] =>
  t.track === "work"
    ? huntOf(t, s, fits)
    : t.track === "hire"
      ? []
      : plan
        ? stepsOf(plan)
        : partsOf(t, nexts);

export function Road({
  stops,
  at,
  on,
  pick,
}: {
  stops: readonly Stop[];
  /** Where they are now: the rocket stands here. */
  at: string | undefined;
  /** The stop the page is about. */
  on: string | undefined;
  /** Opens a stop; without it the road only shows the way. */
  pick?: ((key: string) => void) | undefined;
}) {
  const here = useRef<HTMLLIElement>(null),
    road = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // On a phone the road is longer than the screen: start where they are.
    if (road.current && here.current) {
      road.current.scrollLeft = here.current.offsetLeft - 20;
    }
  }, [at]);
  return (
    <ol className={cx("road")} aria-label="The way there" ref={road}>
      {stops.map((stop) => {
        const now = stop.key === at,
          words = (
            <>
              <i>
                {now ? (
                  <m.span layoutId="road-rocket" transition={spring}>
                    <RocketMark s={26} />
                  </m.span>
                ) : stop.state === "done" ? (
                  <Check size={13} weight="bold" aria-hidden />
                ) : null}
              </i>
              <b>{stop.name}</b>
              {stop.note && <small>{stop.note}</small>}
            </>
          );
        return (
          <li
            key={stop.key}
            ref={now ? here : undefined}
            data-state={now ? "now" : stop.state}
            aria-current={now ? "step" : undefined}
          >
            {pick ? (
              <Tap
                aria-pressed={stop.key === on}
                onClick={() => pick(stop.key)}
              >
                {words}
              </Tap>
            ) : (
              <span className={cx("stop_")}>{words}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
