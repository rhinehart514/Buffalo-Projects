"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ProjectLadder } from "./measures/MeasuresOpen";
import { times } from "./measures/words";
import {
  amountWords,
  dollars,
  figureOf,
  KIND_WORD,
  RouteView,
  statedByKind,
  StopFit,
} from "./Route";
import routeStyles from "./Route.module.css";
import styles from "./Wants.module.css";

import { Link } from "@/components/common/Link";
import type { StageName } from "@/components/patterns/Instrument";
import { StageGlyph } from "@/components/patterns/Instrument";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { CheckboxChoiceCard } from "@/components/ui/ChoiceCard";
import { Toggle } from "@/components/ui/toggle";
import type { FundingAnswers } from "@/funding/fit";
import { type FundingRoute, fundingRoute } from "@/funding/route";
import { answersOfCompanyLines } from "@/funding/routeLink";
import type { Around } from "@/profile/projects/around";
import { companyFacts } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { weekApi } from "@/profile/week/weekApi";
import type { ProjectReadings } from "@/projectRecord/readings";
import { type Want, WANT_WORDS, WANTS, wantsOf } from "@/week/wants";

/*
 * What a person wants from Buffalo (12/15), asked the same way everywhere a
 * builder starts: on the door, while bringing projects in, and once on
 * Projects for a builder who was here before. Their answer chooses which
 * parts of the route they see; every part says only what its source said.
 */

function toggled(wants: readonly Want[], want: Want, on: boolean): Want[] {
  return WANTS.filter((w) => (w === want ? on : wants.includes(w)));
}

/** The four wants as cards with their sentence: the onboarding step and Projects. */
export function WantsChoice({
  wants,
  onWants,
}: {
  wants: readonly Want[];
  onWants: (wants: Want[]) => void;
}) {
  return (
    <div
      className={styles["cards"]}
      role="group"
      aria-label="What you want from Buffalo"
    >
      {WANTS.map((want) => (
        <CheckboxChoiceCard
          key={want}
          checked={wants.includes(want)}
          onCheckedChange={(on) => onWants(toggled(wants, want, on))}
          title={WANT_WORDS[want].name}
          description={WANT_WORDS[want].line}
        />
      ))}
    </div>
  );
}

/** The four wants as chips under the door's question. */
export function WantChips({
  wants,
  onWants,
}: {
  wants: readonly Want[];
  onWants: (wants: Want[]) => void;
}) {
  return (
    <div className={styles["chips"]}>
      <span className={styles["chipsLabel"]} id="wants-label">
        What do you want from Buffalo?
      </span>
      <div
        className={styles["chipRow"]}
        role="group"
        aria-labelledby="wants-label"
      >
        {WANTS.map((want) => (
          <Toggle
            key={want}
            variant="chip"
            pressed={wants.includes(want)}
            onPressedChange={(on) => onWants(toggled(wants, want, on))}
          >
            {WANT_WORDS[want].name}
          </Toggle>
        ))}
      </div>
    </div>
  );
}

/** Where a project is now, for the parts of the route that start from it. */
export interface RouteFrom {
  readonly stage: StageName;
  readonly readings: ProjectReadings | undefined;
}

/**
 * The route for what they want, one part per want, in our order. Build my
 * product is the Stage ladder and the room; Funding is every open program on
 * a line; Mentors are the programs whose own page offers mentors; Jobs is
 * the count read today and where to watch it.
 */
export function YourRoute({
  wants,
  from,
  answers,
  onAnswers,
  today,
  around,
}: {
  wants: readonly Want[];
  from: RouteFrom | null;
  answers: FundingAnswers;
  onAnswers: (answers: FundingAnswers) => void;
  today: string;
  around: Around;
}) {
  // Tuesday night is said once, in the first part that leads to it.
  const night = wants.find((w) => w !== "jobs") ?? null;
  return (
    <div className={styles["route"]}>
      {wants.map((want) => (
        <section
          key={want}
          className={styles["part"]}
          aria-labelledby={`want-${want}`}
        >
          <h3 id={`want-${want}`} className={styles["partName"]}>
            {WANT_WORDS[want].name}
          </h3>
          {want === "build" ? (
            <BuildPart from={from} around={around} night={night === want} />
          ) : want === "funding" ? (
            <FundingPart
              from={from}
              answers={answers}
              onAnswers={onAnswers}
              today={today}
              around={around}
              night={night === want}
            />
          ) : want === "mentors" ? (
            <MentorsPart around={around} night={night === want} />
          ) : (
            <JobsPart around={around} />
          )}
        </section>
      ))}
    </div>
  );
}

function BuildPart({
  from,
  around,
  night: withNight,
}: {
  from: RouteFrom | null;
  around: Around;
  night: boolean;
}) {
  const { night } = around;
  return (
    <>
      {from ? (
        <>
          <p className={styles["partLine"]}>
            Stage moves only on what a source shows. Each rung not reached names
            the source that fills it.
          </p>
          <ProjectLadder stage={from.stage} r={from.readings} />
        </>
      ) : (
        <p className={styles["partLine"]}>
          Add a repository or a site and its Stage is read: Idea, Building,
          Live, Used, Paid.
        </p>
      )}
      {withNight ? (
        <ul className={routeStyles["rows"]}>
          <li>
            <Link href={night.href} className={routeStyles["row"]}>
              <span className={routeStyles["figure"]}>Tuesdays</span>
              <span className={routeStyles["name"]}>
                Show what you built, {night.day}
              </span>
              <span className={routeStyles["quiet"]}>
                {night.hours} at {night.place}, independently operated. Free.
              </span>
            </Link>
          </li>
        </ul>
      ) : null}
    </>
  );
}

function FundingPart({
  from,
  answers,
  onAnswers,
  today,
  around,
  night,
}: {
  from: RouteFrom | null;
  answers: FundingAnswers;
  onAnswers: (answers: FundingAnswers) => void;
  today: string;
  around: Around;
  night: boolean;
}) {
  const route = useMemo(
    () => fundingRoute("all", answers, today),
    [answers, today],
  );
  const met = route.meets.length;
  const amounts = amountWords(route.meets);
  return (
    <>
      <p className={styles["partLine"]}>
        {met
          ? `${times(met, "program")} whose stated rules you meet today.${
              amounts.length
                ? ` ${met === 1 ? "Its amount is" : "Amounts are"} the most each organizer’s own page states. ${amounts.join(" ")}`
                : ""
            }`
          : route.check.length
            ? `${times(route.check.length, "program")} to check on their own page first${route.open.length ? `, ${route.open.length} more waiting on an answer` : ""}.`
            : `${times(route.open.length, "program")} open now, each waiting on an answer its own page asks for.`}
        {route.next
          ? ` Next deadline: ${route.next.name}, in ${times(route.next.daysLeft ?? 0, "day")}.`
          : ""}
      </p>
      <RouteView
        route={route}
        now={from ? <StageGlyph stage={from.stage} word /> : null}
        nowWord={from?.stage ?? "unread"}
        to="Funding"
        answers={answers}
        onAnswer={onAnswers}
        night={night ? around.night : null}
      />
    </>
  );
}

function MentorsPart({ around, night }: { around: Around; night: boolean }) {
  const shown = around.mentors.slice(0, 4);
  const more = around.mentors.length - shown.length;
  return (
    <>
      <p className={styles["partLine"]}>
        {around.mentors.length
          ? `${times(around.mentors.length, "open program")} whose own page offers mentors, in its own words.`
          : "No open program’s page offers mentors this week."}
      </p>
      <ul className={routeStyles["rows"]}>
        {shown.map((program) => (
          <li key={program.id}>
            <Link href={program.href} className={routeStyles["row"]}>
              <span className={routeStyles["figure"]}>Mentors</span>
              <span className={routeStyles["name"]}>{program.name}</span>
              <span className={routeStyles["quiet"]}>
                “{program.quote}” · {program.organizer}
              </span>
            </Link>
          </li>
        ))}
        {more > 0 ? (
          <li>
            <Link href="/funding" className={routeStyles["row"]}>
              <span className={routeStyles["figure"]}>+{more}</span>
              <span className={routeStyles["name"]}>More on Funding</span>
              <span className={routeStyles["quiet"]}>
                Each quoted from its organizer
              </span>
            </Link>
          </li>
        ) : null}
        {night ? (
          <li>
            <Link href={around.night.href} className={routeStyles["row"]}>
              <span className={routeStyles["figure"]}>Tuesdays</span>
              <span className={routeStyles["name"]}>
                Feedback from people building here
              </span>
              <span className={routeStyles["quiet"]}>
                {around.night.hours} at {around.night.place}, independently
                operated. Free.
              </span>
            </Link>
          </li>
        ) : null}
      </ul>
    </>
  );
}

function JobsPart({ around }: { around: Around }) {
  return (
    <>
      <p className={styles["partLine"]}>
        {around.jobs
          ? `${around.jobs.toLocaleString("en-US")} openings listed today across Western New York, each read from the employer’s own listing.`
          : "Openings across Western New York, each read from the employer’s own listing."}
      </p>
      <ul className={routeStyles["rows"]}>
        <li>
          <Link href="/jobs" className={routeStyles["row"]}>
            <span className={routeStyles["figure"]}>Jobs</span>
            <span className={routeStyles["name"]}>Search them</span>
            <span className={routeStyles["quiet"]}>
              Pay shows only when the employer posted it
            </span>
          </Link>
        </li>
        <li>
          <Link href="/saved" className={routeStyles["row"]}>
            <span className={routeStyles["figure"]}>Saved</span>
            <span className={routeStyles["name"]}>Your searches</span>
            <span className={routeStyles["quiet"]}>
              Save a search and see what’s new each time you look
            </span>
          </Link>
        </li>
      </ul>
    </>
  );
}

/* ---------- the route in one list, for the last step of bringing in ---------- */

const STAGE_ORDER: readonly StageName[] = [
  "idea",
  "building",
  "live",
  "used",
  "paid",
];

const STAGE_WORD: Readonly<Record<StageName, string>> = {
  idea: "Idea",
  building: "Building",
  live: "Live",
  used: "Used",
  paid: "Paid",
};

/**
 * What moves a project up to a Stage, in a builder's words: what they add or
 * what happens, never a service's name alone ("Moves when GitHub shows it"
 * read as jargon to a first-time visitor, 12/16).
 */
export const MOVES_TO: Readonly<Record<Exclude<StageName, "idea">, string>> = {
  building: "Moves up once you add where its code lives",
  live: "Moves up once its site or a release is out",
  used: "Moves up once people are visiting its site",
  paid: "Moves up once its payments come in",
};

function nextStage(stage: StageName): Exclude<StageName, "idea"> | null {
  const next = STAGE_ORDER[STAGE_ORDER.indexOf(stage) + 1];
  return next && next !== "idea" ? next : null;
}

/** The funding route for a Funding pick: every open kind, on these answers. */
export function useFundingRoute(
  wants: readonly Want[],
  answers: FundingAnswers,
  today: string,
): FundingRoute | null {
  const funding = wants.includes("funding");
  return useMemo(
    () => (funding ? fundingRoute("all", answers, today) : null),
    [funding, answers, today],
  );
}

/**
 * The step's one line: each want's figure, in our order. "Loans up to
 * $250,000, 6 programs with mentors and 3,826 openings".
 */
export function routeLine(
  wants: readonly Want[],
  from: RouteFrom | null,
  route: FundingRoute | null,
  around: Around,
): string {
  const parts = wants.flatMap((want): string[] => {
    if (want === "build") {
      const next = from ? nextStage(from.stage) : null;
      return from
        ? [
            next
              ? `${STAGE_WORD[from.stage]} now, ${STAGE_WORD[next]} next`
              : `${STAGE_WORD[from.stage]} now`,
          ]
        : [];
    }
    if (want === "funding" && route) {
      const stated = statedByKind(route.meets).map(
        (t) => `${KIND_WORD[t.kind]} up to ${dollars(t.amount)}`,
      );
      return stated.length
        ? stated
        : [
            times(
              route.meets.length + route.check.length + route.open.length,
              "funding program",
            ),
          ];
    }
    if (want === "mentors") {
      return around.mentors.length
        ? [`${times(around.mentors.length, "program")} with mentors`]
        : [];
    }
    if (want === "jobs" && around.jobs) {
      return [`${around.jobs.toLocaleString("en-US")} openings`];
    }
    return [];
  });
  if (!parts.length) {
    return "Your route in Buffalo";
  }
  const said =
    parts.length === 1
      ? parts[0]!
      : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/**
 * Every want's next stops as one list of rows: the Stage rung next and what
 * fills it, the soonest programs, mentors in their organizer's words, the
 * openings, and Tuesday night once.
 */
export function RouteRows({
  wants,
  from,
  route,
  answers,
  around,
}: {
  wants: readonly Want[];
  from: RouteFrom | null;
  route: FundingRoute | null;
  /** What the route was read with; no fit is said without any. */
  answers: FundingAnswers;
  around: Around;
}) {
  const next = from ? nextStage(from.stage) : null;
  // Soonest deadline first, so the rows agree with the line above them.
  const stops = route
    ? [...route.meets, ...route.check, ...route.open]
        .sort(
          (a, b) =>
            (a.daysLeft ?? Number.POSITIVE_INFINITY) -
            (b.daysLeft ?? Number.POSITIVE_INFINITY),
        )
        .slice(0, 3)
    : [];
  const { night } = around;
  return (
    <ul className={routeStyles["rows"]} aria-label="Your route">
      {wants.includes("build") && from ? (
        <li>
          <div className={routeStyles["row"]}>
            <span className={routeStyles["figure"]}>
              <StageGlyph stage={from.stage} word />
            </span>
            <span className={routeStyles["name"]}>
              {next ? `Next: ${STAGE_WORD[next]}` : "The top rung"}
            </span>
            <span className={routeStyles["quiet"]}>
              {next ? MOVES_TO[next] : "Read from your payments"}
            </span>
          </div>
        </li>
      ) : null}
      {stops.map((stop) => (
        <li key={stop.id}>
          <Link
            href={stop.path}
            className={routeStyles["row"]}
            data-fit={stop.fit}
          >
            <span className={routeStyles["figure"]}>{figureOf(stop)}</span>
            <span className={routeStyles["name"]}>{stop.name}</span>
            <StopFit stop={stop} answers={answers} />
          </Link>
        </li>
      ))}
      {wants.includes("mentors")
        ? around.mentors
            .filter((program) => !stops.some((stop) => stop.id === program.id))
            .slice(0, 2)
            .map((program) => (
              <li key={`mentors-${program.id}`}>
                <Link href={program.href} className={routeStyles["row"]}>
                  <span className={routeStyles["figure"]}>Mentors</span>
                  <span className={routeStyles["name"]}>{program.name}</span>
                  <span className={routeStyles["quiet"]}>
                    “{program.quote}”
                  </span>
                </Link>
              </li>
            ))
        : null}
      {wants.includes("jobs") ? (
        <li>
          <Link href="/jobs" className={routeStyles["row"]}>
            <span className={routeStyles["figure"]}>
              {around.jobs ? around.jobs.toLocaleString("en-US") : "Jobs"}
            </span>
            <span className={routeStyles["name"]}>
              Openings across Western New York
            </span>
            <span className={routeStyles["quiet"]}>
              Read from each employer’s own listing today
            </span>
          </Link>
        </li>
      ) : null}
      {wants.some((want) => want !== "jobs") ? (
        <li>
          <Link href={night.href} className={routeStyles["row"]}>
            <span className={routeStyles["figure"]}>Weekly</span>
            <span className={routeStyles["name"]}>Tuesday nights</span>
            <span className={routeStyles["quiet"]}>
              {night.hours} at {night.place}, independently operated. Free.
            </span>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

/* ---------- carried through sign-in ---------- */

const STASH = "buffalo-wants";

/** Kept in this browser until the person is signed in and it is saved. */
export function stashWants(wants: readonly Want[]): void {
  try {
    if (wants.length) {
      window.localStorage.setItem(STASH, wants.join(","));
    } else {
      window.localStorage.removeItem(STASH);
    }
  } catch {
    // Private mode: the link still carries them.
  }
}

/** What was picked before signing in, once; null when nothing was. */
export function takeStashedWants(): string | null {
  try {
    const value = window.localStorage.getItem(STASH);
    window.localStorage.removeItem(STASH);
    return value;
  } catch {
    return null;
  }
}

/* ---------- on Projects, for everyone signed in ---------- */

export interface YourWants {
  /** null until read. */
  readonly wants: readonly Want[] | null;
  readonly asking: boolean;
  readonly ask: () => void;
  readonly cancel: () => void;
  readonly save: (wants: readonly Want[]) => Promise<void>;
  /** Saved without a word: a chip pressed before any project. */
  readonly keep: (wants: readonly Want[]) => void;
}

/**
 * What this person wants from Buffalo: read once, and when nothing is saved
 * yet, what they picked in this browser before signing in is saved for them.
 */
export function useYourWants(uid: string | null): YourWants {
  const [wants, setWants] = useState<readonly Want[] | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void (async () => {
      const saved = await weekApi.wants().catch(() => [] as Want[]);
      const picked = wantsOf(takeStashedWants());
      if (!saved.length && picked.length) {
        await weekApi
          .change({ action: "wants", wants: picked })
          .catch(() => null);
      }
      if (live) {
        setWants(saved.length ? saved : picked);
      }
    })();
    return () => {
      live = false;
    };
  }, [uid]);
  const save = useCallback(async (next: readonly Want[]) => {
    await weekApi.change({ action: "wants", wants: [...next] });
    setWants(next);
    setAsking(false);
    say({
      look: "toast",
      text: "Saved. Only you and your agent see it.",
      irreversible: true,
    });
  }, []);
  const keep = useCallback((next: readonly Want[]) => {
    setWants(next);
    void weekApi
      .change({ action: "wants", wants: [...next] })
      .catch(() => null);
  }, []);
  return {
    wants,
    asking,
    ask: () => setAsking(true),
    cancel: () => setAsking(false),
    save,
    keep,
  };
}

/**
 * The question, on Projects, for a builder who hasn't answered it: under
 * the table, the four wants as chips and one move, so the projects stay on
 * the first screen.
 */
export function WantsAsk({ yours }: { yours: YourWants }) {
  const [picked, setPicked] = useState<Want[]>(() => [...(yours.wants ?? [])]);
  const [saving, setSaving] = useState(false);
  return (
    <section className={styles["ask"]} aria-labelledby="wants-ask">
      <div className={styles["askHead"]}>
        <h2 id="wants-ask" className={styles["partName"]}>
          What do you want from Buffalo?
        </h2>
        <p className={styles["askNote"]}>
          Pick any. Only you and your agent see it.
        </p>
      </div>
      <div className={styles["askFoot"]}>
        <div
          className={styles["chipRow"]}
          role="group"
          aria-labelledby="wants-ask"
        >
          {WANTS.map((want) => (
            <Toggle
              key={want}
              variant="chip"
              pressed={picked.includes(want)}
              onPressedChange={(on) => setPicked(toggled(picked, want, on))}
            >
              {WANT_WORDS[want].name}
            </Toggle>
          ))}
        </div>
        <Button
          variant="secondary"
          size="sm"
          working={saving ? "Saving" : undefined}
          onClick={() => {
            if (!picked.length) {
              say({
                look: "toast",
                text: "Pick one or more first.",
                irreversible: true,
              });
              return;
            }
            setSaving(true);
            void yours
              .save(picked)
              .catch(() =>
                say({
                  look: "toast",
                  tone: "failed",
                  text: "That didn’t save. Try again.",
                  irreversible: true,
                }),
              )
              .finally(() => setSaving(false));
          }}
        >
          Show what’s open
        </Button>
        {yours.wants?.length ? (
          <Button variant="ghost" size="sm" onClick={yours.cancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/**
 * What the project's people already said about it, as the route's answers.
 * Undefined until read; a read that fails starts from no answers.
 */
function useSavedAnswers(
  projectId: string | null,
  today: string,
): FundingAnswers | undefined {
  const [read, setRead] = useState<{
    readonly projectId: string;
    readonly answers: FundingAnswers;
  } | null>(null);
  useEffect(() => {
    if (!projectId) {
      return;
    }
    let live = true;
    void ownerToken()
      .then((token) => companyFacts(token, projectId))
      .catch(() => ({ ok: false as const }))
      .then((result) => {
        if (live) {
          setRead({
            projectId,
            answers: result.ok
              ? answersOfCompanyLines(
                  result.value.map((row) => row.text),
                  today,
                )
              : {},
          });
        }
      });
    return () => {
      live = false;
    };
  }, [projectId, today]);
  if (!projectId) {
    return {};
  }
  return read?.projectId === projectId ? read.answers : undefined;
}

/**
 * Your route on Projects, under the table, with a way to change what you
 * want. It starts from what the first project's company facts already say.
 */
export function WantsRoute({
  yours,
  projectId,
  from,
  today,
  around,
}: {
  yours: YourWants;
  /** The project the route starts from. */
  projectId: string | null;
  from: RouteFrom | null;
  today: string;
  around: Around;
}) {
  const saved = useSavedAnswers(projectId, today);
  // What they tap here stands over what was saved, for this visit.
  const [tapped, setTapped] = useState<FundingAnswers | null>(null);
  const answers = tapped ?? saved;
  if (!yours.wants?.length || !answers) {
    return null;
  }
  return (
    <section className={styles["onProjects"]} aria-labelledby="your-route">
      <div className={styles["routeHead"]}>
        <h2 id="your-route" className={styles["partName"]}>
          Your route
        </h2>
        <Button variant="link" size="sm" onClick={yours.ask}>
          Change what you want
        </Button>
      </div>
      <YourRoute
        wants={yours.wants}
        from={from}
        answers={answers}
        onAnswers={setTapped}
        today={today}
        around={around}
      />
    </section>
  );
}
