"use client";

import type { CSSProperties, ReactNode } from "react";

import { times } from "./measures/words";
import styles from "./Route.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/toggle";
import { FUNDING_SECTORS } from "@/funding/contracts";
import { formatDollars } from "@/funding/display";
import {
  FUNDING_AGE_LABELS,
  FUNDING_AGES,
  FUNDING_PLACE_LABELS,
  FUNDING_PLACES,
  FUNDING_RAISED,
  FUNDING_RAISED_LABELS,
  FUNDING_SECTOR_LABELS,
  FUNDING_TEAM_LABELS,
  FUNDING_TEAMS,
  type FundingAnswers,
  fundingFitLabel,
} from "@/funding/fit";
import {
  type FundingRoute,
  type MoneyKind,
  moneyKind,
  type RouteNextFact,
  type RouteStop,
} from "@/funding/route";
import { readFacts } from "@/funding/routeLink";
import type { Around } from "@/profile/projects/around";

/*
 * The route: from where the project is now to where its owners said it is
 * going, with the open programs on the way placed by their own deadlines and
 * sized by the amount their own page states. Filled stops meet the stated
 * rules today; hollow ones wait on an answer or a look at their page. The one question that decides
 * the most sits on top, answered with a tap, and the route redraws.
 */

/** The link's word for each company fact a question asks. */
const LINK_KEY: Readonly<Record<RouteNextFact["key"], string>> = {
  place: "place",
  sector: "sector",
  team_size: "team",
  founded: "age",
  raised: "raised",
  certifications: "mwbe",
};

/** One-tap answers for the question a program's rules ask. */
function choicesFor(
  key: RouteNextFact["key"],
): readonly (readonly [string, string])[] {
  switch (key) {
    case "place":
      return FUNDING_PLACES.map((p) => [p, FUNDING_PLACE_LABELS[p]] as const);
    case "sector":
      return FUNDING_SECTORS.map((s) => [s, FUNDING_SECTOR_LABELS[s]] as const);
    case "team_size":
      return FUNDING_TEAMS.map((t) => [t, FUNDING_TEAM_LABELS[t]] as const);
    case "founded":
      return FUNDING_AGES.map((a) => [a, FUNDING_AGE_LABELS[a]] as const);
    case "raised":
      return FUNDING_RAISED.map((r) => [r, FUNDING_RAISED_LABELS[r]] as const);
    case "certifications":
      return [
        ["yes", "Yes, MWBE certified"],
        ["no", "No"],
      ];
  }
}

/** What has been answered, in the words the chips said. */
function answeredWords(answers: FundingAnswers): string[] {
  return [
    answers.place && FUNDING_PLACE_LABELS[answers.place],
    answers.sector && FUNDING_SECTOR_LABELS[answers.sector],
    answers.team && FUNDING_TEAM_LABELS[answers.team],
    answers.age
      ? FUNDING_AGE_LABELS[answers.age]
      : answers.ageIn && "Already operating",
    answers.raised && FUNDING_RAISED_LABELS[answers.raised],
    answers.mwbeCertified === undefined
      ? null
      : answers.mwbeCertified
        ? "MWBE certified"
        : "Not MWBE certified",
  ].filter((word): word is string => Boolean(word));
}

/** "$3.2M", "$120K", "$5,000": an amount said the way a person says it. */
/** Money in the route, said as every page says it: "$100,000", "$1 million". */
export function dollarsWord(amount: number): string {
  return formatDollars(amount);
}

function whenWord(stop: RouteStop): string {
  return stop.daysLeft === null
    ? "Any time"
    : stop.daysLeft === 0
      ? "Today"
      : `${stop.daysLeft} ${stop.daysLeft === 1 ? "day" : "days"}`;
}

/** A row's first figure: days to its deadline, else the most its page states. */
export function figureOf(stop: RouteStop): string {
  if (stop.daysLeft !== null) {
    return whenWord(stop);
  }
  return stop.award ? dollarsWord(stop.award.amount) : "Rolling";
}

/** Dated stops whose day can be printed without touching the one before. */
function labelled<T extends { x: number }>(stops: readonly T[]): T[] {
  const shown: T[] = [];
  for (const stop of stops) {
    const last = shown.at(-1);
    if (!last || stop.x - last.x >= 9) {
      shown.push(stop);
    }
  }
  return shown;
}

/**
 * The one question that decides the most open programs, under what has been
 * answered so far, so a wrong tap can be seen and taken back.
 */
export function FundingAsk({
  ask,
  answers,
  onAnswer,
  asked = false,
}: {
  ask: RouteNextFact | null;
  answers: FundingAnswers;
  onAnswer: (next: FundingAnswers) => void;
  /** The step's own headline is the question: show only its answers here. */
  asked?: boolean;
}) {
  const choices = ask ? choicesFor(ask.key) : [];
  const answered = answeredWords(answers);
  const answeredLine = answered.length ? (
    <p className={styles["answered"]}>
      From your answers: {answered.join(" · ")}.{" "}
      <Button variant="link" size="sm" onClick={() => onAnswer({})}>
        Clear them
      </Button>
    </p>
  ) : null;
  const question =
    ask && choices.length ? (
      <div className={styles["ask"]}>
        {asked ? null : (
          <p className={styles["question"]}>
            {ask.question}{" "}
            <span className={styles["decides"]}>
              It decides {ask.decides} more{" "}
              {ask.decides === 1 ? "program" : "programs"}.
            </span>
          </p>
        )}
        <div
          className={styles["choices"]}
          role="group"
          aria-label={ask.question}
        >
          {choices.map(([value, label]) => (
            <Toggle
              key={value}
              variant="chip"
              pressed={false}
              onPressedChange={() =>
                onAnswer({
                  ...answers,
                  ...readFacts(`${LINK_KEY[ask.key]}:${value}`),
                })
              }
            >
              {label}
            </Toggle>
          ))}
        </div>
      </div>
    ) : null;
  return (
    <>
      {answeredLine}
      {question}
    </>
  );
}

/** Where a stop sits on the line, and how big its dot is. */
function place(
  stops: readonly RouteStop[],
): { stop: RouteStop; x: number; size: number }[] {
  const dated = stops.filter((s) => s.daysLeft !== null);
  const rolling = stops.filter((s) => s.daysLeft === null);
  const span = Math.max(60, ...dated.map((s) => (s.daysLeft ?? 0) + 7));
  const top = Math.max(1, ...stops.map((s) => s.award?.amount ?? 0));
  const size = (s: RouteStop) =>
    6 + Math.round(12 * Math.sqrt((s.award?.amount ?? 0) / top));
  return [
    ...dated.map((stop) => ({
      stop,
      x: 6 + ((stop.daysLeft ?? 0) / span) * 58,
      size: size(stop),
    })),
    // Rolling ones take the far end, or the whole line when none is dated.
    ...rolling.map((stop, i) => ({
      stop,
      x: dated.length
        ? 70 + (rolling.length > 1 ? (i / (rolling.length - 1)) * 20 : 10)
        : 10 + (rolling.length > 1 ? (i / (rolling.length - 1)) * 80 : 40),
      size: size(stop),
    })),
  ];
}

/** Rows listed of each kind before "More on Funding". */
const CHECKS_SHOWN = 4;
const ASKS_SHOWN = 3;

/**
 * What a row says beside a program's name: what its stated rules say of these
 * answers, who runs it and, where its page comes first, what to look for.
 */
export function StopFit({
  stop,
  answers,
}: {
  stop: RouteStop;
  answers: FundingAnswers;
}) {
  return (
    <span className={styles["about"]}>
      <span className={styles["quiet"]}>
        {[
          fundingFitLabel(stop.fit, answers),
          stop.organizer === stop.name ? null : stop.organizer,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      {stop.fit === "check" && stop.notes.length ? (
        <span className={styles["notes"]}>
          {stop.notes.map((note) => note.line).join(" ")}
        </span>
      ) : null}
    </span>
  );
}

export function RouteView({
  route,
  now,
  nowWord,
  to,
  answers,
  onAnswer,
  night,
  asked = false,
}: {
  route: FundingRoute;
  /** The step's own headline is the question: show only its answers here. */
  asked?: boolean;
  /** Where the projects are now: their Stage. */
  now: ReactNode;
  /** The same, said in words for the line's accessible name. */
  nowWord: string;
  /** Where they're going: "Money". */
  to: string;
  answers: FundingAnswers;
  onAnswer: (next: FundingAnswers) => void;
  /** Tuesday night, closing the list; null when the page shows it elsewhere. */
  night: Around["night"] | null;
}) {
  const stops = [...route.meets, ...route.check, ...route.open];
  const placed = place(stops);
  const dated = placed.filter((p) => p.stop.daysLeft !== null);
  const rolling = placed.length - dated.length;
  const listed = [
    ...route.meets,
    ...route.check.slice(0, CHECKS_SHOWN),
    ...route.open.slice(0, ASKS_SHOWN),
  ];
  const more = stops.length - listed.length;
  return (
    <div className={styles["route"]}>
      <FundingAsk
        ask={route.nextFact}
        answers={answers}
        onAnswer={onAnswer}
        asked={asked}
      />

      <div
        className={styles["line"]}
        role="img"
        aria-label={`From now (${nowWord}) to ${to}: ${times(route.meets.length, "program")} whose stated rules fit, ${route.check.length} to check on their page first, ${route.open.length} waiting on one answer${route.next ? `, the next deadline in ${whenWord(route.next)}` : ""}.`}
      >
        <span className={styles["track"]} />
        <span className={styles["end"]} data-at="start">
          <span className={styles["endWord"]}>Now</span>
          <span className={styles["endName"]}>{now}</span>
        </span>
        {placed.map(({ stop, x, size }) => (
          <span
            key={stop.id}
            className={styles["stop"]}
            data-fit={stop.fit}
            style={{ "--x": `${x}%`, "--size": `${size}px` } as CSSProperties}
          />
        ))}
        {labelled(dated).map(({ stop, x }) => (
          <span
            key={`${stop.id}-label`}
            className={styles["stopLabel"]}
            style={{ "--x": `${x}%` } as CSSProperties}
          >
            {whenWord(stop)}
          </span>
        ))}
        {rolling ? (
          <span
            className={styles["rollingLabel"]}
            data-alone={dated.length ? undefined : ""}
          >
            Any time · {rolling}
          </span>
        ) : null}
        <span className={styles["end"]} data-at="end">
          <span className={styles["endWord"]}>Going</span>
          <span className={styles["endName"]}>{to}</span>
        </span>
      </div>

      <ul className={styles["rows"]} aria-label={`On the way to ${to}`}>
        {listed.map((stop) => (
          <li key={stop.id}>
            <Link
              href={stop.path}
              className={styles["row"]}
              data-fit={stop.fit}
            >
              <span className={styles["figure"]}>{figureOf(stop)}</span>
              <span className={styles["name"]}>{stop.name}</span>
              <StopFit stop={stop} answers={answers} />
            </Link>
          </li>
        ))}
        {more > 0 ? (
          <li>
            <Link href="/funding" className={styles["row"]} data-fit="unknown">
              <span className={styles["figure"]}>+{more}</span>
              <span className={styles["name"]}>More on Funding</span>
              <span className={styles["quiet"]}>
                Each with the rules its own page states
              </span>
            </Link>
          </li>
        ) : null}
        {night ? (
          <li>
            <Link href={night.href} className={styles["row"]}>
              <span className={styles["figure"]}>Weekly</span>
              <span className={styles["name"]}>Tuesday nights</span>
              <span className={styles["quiet"]}>
                {night.hours} at {night.place}, independently operated. Free.
              </span>
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

export const KIND_WORD: Readonly<Record<MoneyKind, string>> = {
  grants: "grants",
  investment: "investment",
  loans: "loans",
  programs: "program awards",
};

/** The kinds in the order totals are said. */
const KIND_ORDER: readonly MoneyKind[] = [
  "grants",
  "investment",
  "loans",
  "programs",
];

const SMALL = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];

/** "two", "12": small counts in words, as a person says them. */
function countWord(n: number): string {
  return SMALL[n] ?? String(n);
}

/** "$120,000": a stated amount in whole dollars, never shortened. */
export function dollars(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

/** The most any one program states, per kind, and how many state one. Never a sum: nobody is offered every program's most at once. */
export function statedByKind(
  meets: readonly Pick<RouteStop, "kind" | "award">[],
): { kind: MoneyKind; amount: number; programs: number }[] {
  return KIND_ORDER.flatMap((kind) => {
    const of = meets.filter(
      (s) => moneyKind(s.kind) === kind && (s.award?.amount ?? 0) > 0,
    );
    return of.length
      ? [
          {
            kind,
            amount: Math.max(...of.map((s) => s.award?.amount ?? 0)),
            programs: of.length,
          },
        ]
      : [];
  });
}

/**
 * The stated amounts of the programs whose rules fit, in plain words: "Loans up
 * to $100,000 from two programs. The other two state no amount."
 * Counted only over programs whose own page states an amount. Nothing when
 * none does.
 */
export function amountWords(
  meets: readonly Pick<RouteStop, "kind" | "award">[],
): string[] {
  const met = meets.length;
  const stated = statedByKind(meets);
  if (!stated.length) {
    return [];
  }
  const words = stated.map((t) => {
    const kind = KIND_WORD[t.kind];
    return `${kind.charAt(0).toUpperCase()}${kind.slice(1)} up to ${dollars(t.amount)}${
      t.programs > 1 ? ` from ${countWord(t.programs)} programs` : ""
    }.`;
  });
  const rest = met - stated.reduce((n, t) => n + t.programs, 0);
  return rest > 0
    ? [
        ...words,
        `The other ${rest === 1 ? "one states" : `${countWord(rest)} state`} no amount.`,
      ]
    : words;
}
