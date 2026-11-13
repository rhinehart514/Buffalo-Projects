"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { CallDetail, stateWord } from "./CallDetail";
import { CallList, useNarrow } from "./CallList";
import styles from "./Instrument.module.css";
import {
  callLanes,
  dayLabel,
  personLanes,
  type LaneCover,
  type LaneMark,
  type LaneView,
} from "./lanesModel";
import { CoverImage, EmptyLine, Face, Thumb } from "./parts";
import { PersonDetail } from "./PersonDetail";
import { TRACK_DAYS, type TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const COLUMNS = TRACK_DAYS * 2 + 1;

/** The grid column a day lands in: two weeks back at 1, today in the middle. */
function column(daysFromToday: number): CSSProperties {
  return { gridColumn: TRACK_DAYS + 1 + daysFromToday };
}

/** The projects on a lane, each on its day, and the lane in words for a reader who can't see them. */
function Marks({ marks }: { marks: readonly LaneMark[] }) {
  return (
    <>
      {marks.map((mark) => {
        const thumb = (
          <Thumb
            name={mark.name}
            picture={mark.picture}
            mark={mark.icon}
            size="cover"
          />
        );
        return mark.href ? (
          <Link
            key={mark.id}
            href={mark.href}
            className={styles["laneMark"]}
            style={column(-mark.back)}
            title={mark.says}
          >
            {thumb}
            <span className={styles["srOnly"]}>{mark.says}</span>
          </Link>
        ) : (
          <span
            key={mark.id}
            className={styles["laneMark"]}
            style={column(-mark.back)}
            title={mark.says}
          >
            {thumb}
            <span className={styles["srOnly"]}>{mark.says}</span>
          </span>
        );
      })}
    </>
  );
}

function Cover({ cover, nowMs }: { cover: LaneCover; nowMs: number }) {
  const day = dayLabel(cover.days, nowMs);
  return (
    <Link
      href={cover.href}
      className={styles["trackEvent"]}
      style={column(cover.days)}
      title={`${cover.name} · ${day}`}
    >
      <span className={styles["trackCover"]} aria-hidden>
        <CoverImage src={cover.image} host={cover.host} />
      </span>
      <span className={styles["srOnly"]}>
        {cover.name}, {day}
      </span>
    </Link>
  );
}

/** One lane: its name opens what sits under it; the days are shared with Tracks. */
function Lane({
  id,
  open,
  onToggle,
  quiet,
  face,
  name,
  word,
  tone,
  move,
  children,
  detail,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  quiet: boolean;
  face: ReactNode;
  name: string;
  word: ReactNode;
  tone?: string | undefined;
  /** The one thing waiting on the owner, drawn on today. */
  move?: string | undefined;
  children: ReactNode;
  detail: ReactNode;
}) {
  const still = useReducedMotion() === true;
  return (
    <div className={styles["lane"]} role="rowgroup" data-lane-id={id}>
      <div
        className={styles["track"]}
        role="row"
        data-quiet={quiet ? "true" : undefined}
        data-open={open ? "true" : undefined}
      >
        <span role="rowheader" className={styles["trackLabel"]}>
          {face}
          <span className={styles["trackText"]}>
            <button
              type="button"
              className={styles["laneName"]}
              aria-expanded={open}
              title={name}
              onClick={onToggle}
            >
              {name}
            </button>
            <span className={styles["word"]} data-tone={tone}>
              {word}
            </span>
          </span>
        </span>
        <span role="cell" className={styles["trackDays"]}>
          <span
            className={styles["trackToday"]}
            style={column(0)}
            aria-hidden
          />
          {children}
          {move ? (
            // Your move is a word you press beside today: it opens the lane,
            // where the question waits with its answer.
            <span
              className={styles["trackNow"]}
              style={{ gridColumn: `${TRACK_DAYS + 2} / -1` }}
            >
              <button
                type="button"
                className={styles["trackMove"]}
                data-tone="yours"
                aria-expanded={open}
                aria-label={`${name}: ${move}`}
                title={move}
                onClick={onToggle}
              >
                your move
              </button>
            </span>
          ) : quiet ? (
            <span className={styles["laneEmpty"]} style={column(1)}>
              Nothing in these weeks
            </span>
          ) : null}
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          // Height and opacity in 180 ms, clipped only while it moves so
          // menus that hang from the detail are never cut off at rest.
          <m.div
            key="detail"
            initial={{ height: 0, opacity: 0, overflow: "hidden" }}
            animate={{
              height: "auto",
              opacity: 1,
              transitionEnd: { overflow: "visible" },
            }}
            exit={{ height: 0, opacity: 0, overflow: "hidden" }}
            transition={
              still
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }
            }
          >
            {detail}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * The same two weeks back and two ahead as Tracks, with a lane per person or
 * per call instead of per project. Same days, same blue column for today.
 */
export function LanesView({
  view,
  model,
  actions,
  onNew,
}: {
  view: LaneView;
  model: TableModel;
  actions: ProfileActions;
  /** Starts a new project, for a view with nothing to show. */
  onNew: () => void;
}) {
  // A link can name the person or call to open: /app?view=people&person=<id>,
  // /app?view=calls&call=<id>. Finding one from ⌘K changes it in place.
  const params = useSearchParams();
  const named = params.get(view === "people" ? "person" : "call");
  const [open, setOpen] = useState<string | null>(named);
  useEffect(() => {
    if (!named) {
      return;
    }
    setOpen(named);
    const lane = [
      ...document.querySelectorAll<HTMLElement>("[data-lane-id]"),
    ].find((item) => item.dataset["laneId"] === named);
    lane?.scrollIntoView({ block: "nearest" });
  }, [named]);
  const toggle = (id: string) => setOpen((now) => (now === id ? null : id));
  const people = view === "people" ? personLanes(model) : [];
  const calls = view === "calls" ? callLanes(model) : [];
  const narrow = useNarrow();

  if (people.length === 0 && calls.length === 0) {
    return view === "people" ? (
      <EmptyLine
        text="No people yet. Send a project and they show up here."
        action="Send a project"
        href="/app"
      />
    ) : (
      <EmptyLine
        text="No jobs or events yet. Say what you’re after and what you’ve done, and they fill in here."
        action="Add what you’re making"
        hint="n"
        onAct={onNew}
      />
    );
  }

  // A phone can't hold a title on a two-week track: calls become a dated list.
  if (narrow && view === "calls") {
    return <CallList calls={model.calls} model={model} actions={actions} />;
  }

  return (
    <div
      className={styles["tracks"]}
      role="table"
      aria-label={
        view === "people"
          ? "Your people, two weeks back and two ahead"
          : "Your calls, two weeks back and two ahead"
      }
      // SAFETY: a custom property is a valid style key that React's type omits.
      style={{ "--track-days": COLUMNS } as CSSProperties}
    >
      <div className={styles["trackHead"]} role="row">
        <span role="columnheader" className={styles["trackLabel"]}>
          <span className={styles["srOnly"]}>
            {view === "people" ? "Person" : "Call"}
          </span>
        </span>
        <span role="columnheader" className={styles["trackDays"]}>
          {[-TRACK_DAYS, -7, 0, 7, TRACK_DAYS].map((day) => (
            <span
              key={day}
              className={styles["trackDay"]}
              data-today={day === 0 ? "true" : undefined}
              style={column(day)}
            >
              {dayLabel(day, model.nowMs)}
            </span>
          ))}
        </span>
      </div>
      {people.map((lane) => {
        const { person } = lane;
        return (
          <Lane
            key={lane.id}
            id={lane.id}
            open={open === lane.id}
            onToggle={() => toggle(lane.id)}
            quiet={lane.marks.length === 0 && !lane.yourMove}
            face={<Face person={person} size={28} />}
            name={person.name}
            word={person.sub}
            move={lane.yourMove ? "Yours to answer" : undefined}
            detail={
              <div className={styles["laneBody"]}>
                <PersonDetail person={person} model={model} actions={actions} />
              </div>
            }
          >
            <Marks marks={lane.marks} />
          </Lane>
        );
      })}
      {calls.map((lane) => {
        const { call } = lane;
        return (
          <Lane
            key={lane.id}
            id={lane.id}
            open={open === lane.id}
            onToggle={() => toggle(lane.id)}
            quiet={lane.marks.length === 0 && !lane.cover}
            face={
              <Thumb name={call.from} picture={call.image} mark={call.mark} />
            }
            name={call.name}
            word={stateWord(call.state.word)}
            tone={call.state.tone}
            detail={
              <div className={styles["laneBody"]}>
                <CallDetail call={call} model={model} actions={actions} />
              </div>
            }
          >
            <Marks marks={lane.marks} />
            {lane.cover ? (
              <Cover cover={lane.cover} nowMs={model.nowMs} />
            ) : null}
          </Lane>
        );
      })}
    </div>
  );
}
