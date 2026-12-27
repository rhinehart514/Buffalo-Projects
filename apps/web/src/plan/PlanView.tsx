"use client";

import { type CSSProperties, useState } from "react";

import type { Plan, PlanPlace, PlanStep, PlanWay } from "./contracts";
import styles from "./PlanView.module.css";

import { SectionHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusWord } from "@/components/ui/StatusWord";
import { counted } from "@/lib/counted";
import { addDays, dayNumber, formatBuffaloDate } from "@/time/buffaloDate";

/*
 * The way to a first sale, drawn as a road: today on the left, the day to
 * allow until on the right, and each office's own stated wait at its true
 * length between them. An answer moves the road, so it is worth saying.
 */

/** What an answer would be about. */
export interface PlanAbout {
  readonly key: string;
  readonly title: string;
  readonly organization: string;
}

const day = (iso: string) =>
  formatBuffaloDate(iso, { month: "short", year: undefined });
const longDay = (iso: string) =>
  formatBuffaloDate(iso, { month: "long", year: undefined });

/** Places shown in each group at first. */
const SHOWN = 4;

export function PlanView({
  plan,
  today,
  onAnswer,
}: {
  plan: Plan;
  today: string;
  /** Null for someone who can only read. */
  onAnswer: ((about: PlanAbout) => void) | null;
}) {
  const open = plan.ways.filter(({ barred }) => !barred);
  const barred = plan.ways.flatMap(({ title, barred: why }) =>
    why ? [{ title, why }] : [],
  );
  const [picked, setPicked] = useState<PlanWay["way"] | null>(null);
  const holdsNext = open.find(({ steps }) =>
    steps.some(({ key }) => key === plan.next?.key),
  );
  const way =
    open.find((each) => each.way === picked) ?? holdsNext ?? open[0] ?? null;
  const about = plan.next && aboutOf(plan, plan.next.key);

  return (
    <div className={styles["plan"]}>
      {way ? <Headline way={way} by={plan.by} today={today} /> : null}
      {barred.map(({ title, why }) => (
        <p key={title} className={styles["barred"]}>
          <strong>{why.text}</strong>{" "}
          <a href={why.url} target="_blank" rel="noreferrer">
            Read the rule
          </a>
        </p>
      ))}
      {plan.next ? (
        <Next
          next={plan.next}
          step={way?.steps.find(({ key }) => key === plan.next?.key)}
          place={plan.places.find(
            ({ opening }) => opening.key === plan.next?.key,
          )}
          onAnswer={onAnswer && about ? () => onAnswer(about) : null}
        />
      ) : null}
      {open.length > 1 && way ? (
        <SegmentedControl
          className={styles["ways"]}
          label="Where you make it"
          options={open.map((each) => ({
            value: each.way,
            label: each.allowUntil
              ? `${each.title}, ${day(each.allowUntil)}`
              : each.title,
          }))}
          value={way.way}
          onValueChange={setPicked}
        />
      ) : null}
      {way?.steps.length ? (
        <Road way={way} by={plan.by} today={today} onAnswer={onAnswer} />
      ) : null}
      <Places places={plan.places} onAnswer={onAnswer} />
    </div>
  );
}

function aboutOf(plan: Plan, key: string): PlanAbout | null {
  const step = plan.ways
    .flatMap(({ steps }) => steps)
    .find((each) => each.key === key);
  return (
    step ??
    plan.places.find(({ opening }) => opening.key === key)?.opening ??
    null
  );
}

function Headline({
  way: { steps, allowUntil, untimed },
  by,
  today,
}: {
  way: PlanWay;
  by: string | null;
  today: string;
}) {
  const left = steps.filter(({ state }) => state !== "done").length;
  const late = by && allowUntil ? dayNumber(allowUntil) - dayNumber(by) : null;
  return (
    <header className={styles["head"]}>
      <p className={styles["date"]}>
        {allowUntil
          ? `Allow until ${longDay(allowUntil)}`
          : left
            ? `${counted(left, "step")} left`
            : "Ready to sell"}
      </p>
      <p className={styles["under"]}>
        {!left
          ? "Every step here is done."
          : allowUntil
            ? late === null
              ? `${counted(dayNumber(allowUntil) - dayNumber(today), "day")}, by the times the offices give themselves.`
              : late > 0
                ? `That is ${counted(late, "day")} after ${longDay(by ?? allowUntil)}, by the times the offices give themselves.`
                : `In time for ${longDay(by ?? allowUntil)}, by the times the offices give themselves.`
            : "None of their offices says how long it takes."}
        {left && allowUntil && untimed
          ? ` ${counted(untimed, "step")} ${untimed === 1 ? "gives" : "give"} no time, so ${untimed === 1 ? "it isn’t" : "they aren’t"} counted.`
          : null}
      </p>
    </header>
  );
}

/** The one move, with where to make it. */
function Next({
  next,
  step,
  place,
  onAnswer,
}: {
  next: NonNullable<Plan["next"]>;
  step: PlanStep | undefined;
  place: PlanPlace | undefined;
  onAnswer: (() => void) | null;
}) {
  const href =
    step?.applyUrl ??
    step?.sources[0]?.url ??
    place?.opening.sourceUrl ??
    place?.opening.url;
  const asked = step?.state === "waiting";
  return (
    <section className={styles["next"]} aria-labelledby="plan-next">
      <div className={styles["nextWords"]}>
        <h3 id="plan-next" className={styles["nextTitle"]}>
          <span className={styles["nextLabel"]}>Next</span> {next.title}
        </h3>
        <p className={styles["why"]}>{next.why}</p>
        {step?.cost ? <p className={styles["cost"]}>{step.cost}</p> : null}
      </div>
      <div className={styles["moves"]}>
        {href ? (
          <ButtonLink href={href} target="_blank" rel="noreferrer">
            {step?.applyUrl ? "Open the form" : "Open their page"}
          </ButtonLink>
        ) : null}
        {onAnswer ? (
          <Button variant="secondary" onClick={onAnswer}>
            {asked ? "They answered" : step ? "I sent it" : "I asked them"}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/** Whole months between two days, as marks along the road. */
function monthsBetween(from: string, to: string): string[] {
  const marks: string[] = [];
  let at = `${from.slice(0, 7)}-01`;
  while (at <= to && marks.length < 24) {
    if (at > from) {
      marks.push(at);
    }
    at = `${addDays(at, 32).slice(0, 7)}-01`;
  }
  return marks;
}

function Road({
  way,
  by,
  today,
  onAnswer,
}: {
  way: PlanWay;
  by: string | null;
  today: string;
  onAnswer: ((about: PlanAbout) => void) | null;
}) {
  const starts = way.steps.flatMap(({ askedOn }) => askedOn ?? []);
  const start = [today, ...starts].sort()[0] ?? today;
  const ends = [by, way.allowUntil, addDays(today, 28)].filter(
    (each) => each !== null,
  );
  const end = ends.sort().at(-1) ?? today;
  // Room past the last day, so its mark isn't cut by the edge.
  const span = Math.max(1, (dayNumber(end) - dayNumber(start)) * 1.04);
  const at = (iso: string) =>
    `${((dayNumber(iso) - dayNumber(start)) / span) * 100}%`;
  const months = monthsBetween(start, end);
  return (
    <section aria-labelledby="plan-road">
      <SectionHead
        id="plan-road"
        title="The road there"
        count={way.steps.length}
      />
      <ol
        className={styles["road"]}
        // SAFETY: custom properties aren't in CSSProperties.
        style={
          {
            "--today": at(today),
            "--by": by ? at(by) : undefined,
          } as CSSProperties
        }
      >
        <li className={styles["scale"]} aria-hidden="true">
          <span className={styles["track"]}>
            <span className={styles["now"]}>Today</span>
            {months.map((mark) => (
              <span
                key={mark}
                className={styles["month"]}
                style={{ insetInlineStart: at(mark) }}
              >
                {formatBuffaloDate(mark, {
                  month: "short",
                  day: undefined,
                  year: undefined,
                })}
              </span>
            ))}
          </span>
        </li>
        {way.steps.map((step) => (
          <Step
            key={step.key}
            step={step}
            today={today}
            at={at}
            wanted={by}
            onAnswer={onAnswer}
          />
        ))}
      </ol>
    </section>
  );
}

const STATE_TONE = {
  todo: "idle",
  waiting: "building",
  done: "done",
  refused: "failed",
} as const;

function stateWords(step: PlanStep): string {
  switch (step.state) {
    case "done":
      return step.answeredOn ? `Done ${day(step.answeredOn)}` : "Done";
    case "refused":
      return "They said no";
    case "waiting":
      return step.askedOn ? `Sent ${day(step.askedOn)}` : "Sent";
    case "todo":
      return step.ready ? "Start any time" : "After the one before";
  }
}

function Step({
  step,
  today,
  at,
  wanted,
  onAnswer,
}: {
  step: PlanStep;
  today: string;
  at: (iso: string) => string;
  wanted: string | null;
  onAnswer: ((about: PlanAbout) => void) | null;
}) {
  const from = step.askedOn ?? step.from ?? today;
  const until = step.state === "done" ? step.answeredOn : step.allowUntil;
  const missed = Boolean(
    wanted && step.sendBy && step.sendBy < today && step.state === "todo",
  );
  return (
    <li className={styles["step"]} data-state={step.state}>
      <Collapsible.Root className={styles["fold"]}>
        <div className={styles["row"]}>
          <Collapsible.Trigger className={styles["name"]}>
            <span className={styles["title"]}>{step.title}</span>
            <span className={styles["office"]}>{step.organization}</span>
          </Collapsible.Trigger>
          <span className={styles["track"]}>
            {until && until > from ? (
              <span
                className={styles["bar"]}
                style={{
                  insetInlineStart: at(from),
                  // The far edge is where the office says to allow until.
                  insetInlineEnd: `calc(100% - ${at(until)})`,
                }}
              />
            ) : (
              <span
                className={styles["dot"]}
                style={{ insetInlineStart: at(until ?? from) }}
              />
            )}
          </span>
          <span className={styles["when"]}>
            <StatusWord status={STATE_TONE[step.state]}>
              {stateWords(step)}
            </StatusWord>
            <span className={styles["days"]}>
              {step.state === "done" || step.state === "refused"
                ? null
                : step.allowUntil
                  ? `Allow until ${day(step.allowUntil)}`
                  : "No time given"}
            </span>
          </span>
          {onAnswer ? (
            <Button
              variant="secondary"
              size="xs"
              disabled={step.state === "todo" && !step.ready}
              onClick={() => onAnswer(step)}
            >
              {step.state === "todo"
                ? "I sent it"
                : step.state === "waiting"
                  ? "They answered"
                  : "Change"}
            </Button>
          ) : null}
        </div>
        <Collapsible.Panel>
          <div className={styles["detail"]}>
            <p>{step.what}</p>
            {step.who ? <p>{step.who}</p> : null}
            {step.cost ? <p>{step.cost}</p> : null}
            {step.wait ? <p>{step.wait}</p> : null}
            {step.sendBy && step.state === "todo" ? (
              <p className={missed ? styles["late"] : undefined}>
                {missed
                  ? `To make your day it had to be sent by ${longDay(step.sendBy)}.`
                  : `Send it by ${longDay(step.sendBy)} to make your day.`}
              </p>
            ) : null}
            {step.note ? <p>You noted: {step.note}</p> : null}
            {step.sources.map((source) => (
              <blockquote
                key={`${source.url}${source.quote}`}
                className={styles["quote"]}
              >
                “{source.quote}”{" "}
                <a href={source.url} target="_blank" rel="noreferrer">
                  Their page
                </a>
                , checked {day(source.checkedAt)}
              </blockquote>
            ))}
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>
    </li>
  );
}

const WHEN_WORDS: Record<PlanPlace["when"], string> = {
  now: "Taking sellers now",
  opens: "Opens later",
  ask: "Ask them: their page doesn’t say",
  "closes-first": "Closes before you’d be ready",
};
const WHEN_ORDER = ["now", "opens", "ask", "closes-first"] as const;

function Places({
  places,
  onAnswer,
}: {
  places: readonly PlanPlace[];
  onAnswer: ((about: PlanAbout) => void) | null;
}) {
  if (!places.length) {
    return null;
  }
  return (
    <section aria-labelledby="plan-places" className={styles["places"]}>
      <SectionHead
        id="plan-places"
        title="Where you could sell"
        count={places.length}
      />
      <div className={styles["groups"]}>
        {WHEN_ORDER.map((when) => (
          <PlaceGroup
            key={when}
            title={WHEN_WORDS[when]}
            places={places.filter((each) => each.when === when)}
            onAnswer={onAnswer}
          />
        ))}
      </div>
    </section>
  );
}

function PlaceGroup({
  title,
  places,
  onAnswer,
}: {
  title: string;
  places: readonly PlanPlace[];
  onAnswer: ((about: PlanAbout) => void) | null;
}) {
  const [all, setAll] = useState(false);
  if (!places.length) {
    return null;
  }
  return (
    <div className={styles["group"]}>
      <h4 className={styles["groupTitle"]}>
        {title} <span className={styles["count"]}>{places.length}</span>
      </h4>
      <ul className={styles["list"]}>
        {(all ? places : places.slice(0, SHOWN)).map(({ opening }) => (
          <li key={opening.key} className={styles["place"]}>
            <div className={styles["placeWords"]}>
              {opening.url ? (
                <a className={styles["title"]} href={opening.url}>
                  {opening.title}
                </a>
              ) : (
                <span className={styles["title"]}>{opening.title}</span>
              )}
              <span className={styles["office"]}>
                {/* The group's title already says its first fact. */}
                {opening.facts.slice(1).join(" · ")}
              </span>
              <span className={styles["days"]}>
                {[
                  opening.opensOn ? `Opens ${day(opening.opensOn)}` : null,
                  opening.closesOn ? `Closes ${day(opening.closesOn)}` : null,
                  ...(opening.contacts ?? []).map(({ value }) => value),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            {onAnswer ? (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => onAnswer(opening)}
              >
                I asked them
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {places.length > SHOWN && !all ? (
        <Button
          className={styles["more"]}
          variant="link"
          size="xs"
          onClick={() => setAll(true)}
        >
          {places.length - SHOWN} more
        </Button>
      ) : null}
    </div>
  );
}
