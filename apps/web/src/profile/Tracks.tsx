"use client";

import { AnimatePresence } from "motion/react";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { AnswerPanel } from "./AnswerPanel";
import enter from "./Enter.module.css";
import { facePiles } from "./facePile";
import styles from "./Instrument.module.css";
import { ago, plural } from "./modelShared";
import { projectPath } from "./paths";
import { useRovingStops } from "./roving";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import { StageInline } from "./StageParts";
import {
  broughtWords,
  TRACK_DAYS,
  type PersonRef,
  type ProjectRow,
  type TableModel,
} from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { AgentFace } from "@/components/ui/AgentFace";
import { Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { CoverImage } from "@/components/ui/CoverImage";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";

/** What can be open under a track: its move, its agent's step, one face, its sharing. */
export type TrackPart = "reply" | "sharing" | "work" | `face:${string}`;

/** One open thing, and the track it hangs from. */
export type TrackOpen = { readonly row: string; readonly part: string } | null;

/** What a track asks to have open, or nothing to close it. */
export type TrackAsk = {
  readonly row: string;
  readonly part: TrackPart;
} | null;

/** Where a track sits in a run of selected tracks, which decides how its plate is cut. */
export type TrackLift = "solo" | "first" | "middle" | "last";

const COLUMNS = TRACK_DAYS * 2 + 1;

/** The tallest bar, so faces on the same day sit clear above it. */
const BAR_MAX = 18;

/** The grid column a day lands in: two weeks back at 1, today in the middle. */
function column(daysFromToday: number): CSSProperties {
  return { gridColumn: TRACK_DAYS + 1 + daysFromToday };
}

type Ahead = TableModel["ahead"][number];

/** Events by the day they land, soonest first: one cover per day. */
function byDay(ahead: readonly Ahead[]): (readonly Ahead[])[] {
  const days = new Map<number, Ahead[]>();
  for (const event of ahead) {
    const list = days.get(event.days);
    if (list) {
      list.push(event);
    } else {
      days.set(event.days, [event]);
    }
  }
  return [...days.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, events]) => events);
}

/** The agent's step in words: what a sighted reader gets from its face and word. */
function workWords(work: NonNullable<ProjectRow["work"]>): string {
  switch (work.state) {
    case "failed":
      return `${work.agent} stopped: ${work.title}`;
    case "done":
      return `${work.agent} finished: ${work.title}`;
    case "claimed":
      return `${work.agent} is on it: ${work.title}`;
    default:
      return `Queued for your agent: ${work.title}`;
  }
}

/**
 * One track as a sentence: its opens, who opened it when, and your move. The
 * agent's state reads out on its own mark.
 */
function trackWords(
  row: ProjectRow,
  past: readonly number[],
  own: readonly number[],
): string {
  const opens = past.reduce((sum, count) => sum + count, 0);
  const commits = own.reduce((sum, count) => sum + count, 0);
  const parts = [
    `${plural(opens, "open", "opens", true)} in ${plural(past.length, "day", "days", true)}`,
  ];
  if (commits > 0) {
    parts.push(`${commits} ${commits === 1 ? "commit" : "commits"} of yours`);
  }
  if (row.openedOn.length > 0) {
    parts.push(
      `opened by ${row.openedOn
        .map(
          ({ person, back }) =>
            `${person.name} ${back === 0 ? "today" : back === 1 ? "yesterday" : `${back} days ago`}`,
        )
        .join(", ")}`,
    );
  }
  if (row.needsYou && row.next.text) {
    parts.push(`yours to answer: ${row.next.text}`);
  }
  return `${parts.join("; ")}.`;
}

function dayLabel(daysFromToday: number, nowMs: number): string {
  if (daysFromToday === 0) {
    return "today";
  }
  return new Date(nowMs + daysFromToday * 86_400_000).toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", timeZone: "America/New_York" },
  );
}

const WORK_WORD = {
  queued: "queued",
  claimed: "on it",
  failed: "stopped",
  done: "done",
} as const;

const WORK_TONE = {
  queued: "quiet",
  claimed: "ink",
  failed: "bad",
  done: "good",
} as const;

/**
 * The agent's step on one project as a trail, from the hand-off record and
 * nothing else: asked, picked up, finished or stopped, each with its time.
 * When nothing has picked it up it says so, and where to connect one. A step
 * that stopped can be asked again.
 */
function WorkPanel({
  row,
  work,
  nowMs,
  you,
  actions,
  onClose,
}: {
  row: ProjectRow;
  work: NonNullable<ProjectRow["work"]>;
  nowMs: number;
  you: PersonRef;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  const [again, setAgain] = useState(false);
  const repo = row.projectId;
  const unclaimed = work.state === "queued" && !work.by;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      className={cn(styles["panel"], styles["trackPanel"])}
      aria-label={`${work.agent} on ${row.name}`}
      {...FLOAT}
    >
      <p className={styles["trailHead"]}>
        <AgentFace size={24} />
        <span className={styles["lead"]}>{work.agent}</span>
        <span className={styles["word"]} data-tone={WORK_TONE[work.state]}>
          {WORK_WORD[work.state]}
        </span>
      </p>
      <ol className={styles["trail"]} aria-label="What the hand-off says">
        {work.steps.map((step) => (
          <li key={step.id} data-step={step.id}>
            <span className={styles["mono"]}>{ago(step.at, nowMs)}</span>
            {step.id === "asked" ? (
              <Face person={you} size={18} />
            ) : (
              <AgentFace size={18} />
            )}
            <span
              className={styles["trailText"]}
              data-tone={step.id === "failed" ? "bad" : undefined}
            >
              {step.text}
            </span>
          </li>
        ))}
        {work.state === "claimed" ? (
          <li data-step="pending">
            <span className={styles["mono"]} />
            <span className={styles["trailDot"]} aria-hidden />
            <span className={styles["trailText"]} data-tone="quiet">
              Working. It reports here.
            </span>
          </li>
        ) : null}
        {unclaimed ? (
          <li data-step="pending">
            <span className={styles["mono"]} />
            <span className={styles["trailDot"]} aria-hidden />
            <span className={styles["trailText"]} data-tone="quiet">
              Nothing is running this yet.
            </span>
          </li>
        ) : null}
      </ol>
      <div className={styles["actions"]}>
        {unclaimed ? (
          <Link
            href="/app/settings#sources"
            className={styles["quiet"]}
            data-size="small"
          >
            Connect an agent
            <Icon name="chevronRight" size={14} />
          </Link>
        ) : null}
        {work.url ? (
          <a
            href={work.url}
            target="_blank"
            rel="noreferrer"
            className={styles["quiet"]}
            data-size="small"
          >
            Open result
            <Icon name="external" size={14} />
          </a>
        ) : null}
        {work.state === "failed" && repo && !row.owner ? (
          <Button
            variant="move"
            size="sm"
            working={again ? "Asking" : undefined}
            onClick={() => {
              setAgain(true);
              void actions
                .handOff({
                  repo,
                  kind: work.kind,
                  analysis: work.analysis,
                  problem: work.kind === "fix" ? work.asked : undefined,
                })
                .then(
                  () => {
                    say({
                      text: "Your agent has it again.",
                      irreversible: true,
                    });
                    onClose();
                  },
                  () => {
                    say({
                      text: "Couldn’t ask your agent again. The run still shows as stopped.",
                      keep: true,
                      irreversible: true,
                    });
                    setAgain(false);
                  },
                );
            }}
          >
            Run again
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}

type Opener = ProjectRow["openedOn"][number];

/**
 * One person who opened a track, and what the owner can do about it: send
 * them another project, read their thread, or take their link back. Passing
 * it on is theirs to do, so it is not offered here.
 */
function FaceSheet({
  row,
  opener,
  column: at,
  others,
  nowMs,
  actions,
  onSend,
  onClose,
}: {
  row: ProjectRow;
  opener: Opener;
  /** The grid column of the face, which is where the sheet hangs from. */
  column: number;
  /** Other projects of yours they have not been sent. */
  others: readonly ProjectRow[];
  nowMs: number;
  actions: ProfileActions;
  onSend: (project: ProjectRow) => void;
  onClose: () => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => sheet.current?.focus(), []);
  const [busy, setBusy] = useState(false);
  const { person } = opener;
  const opens = row.openers.find(
    (one) => one.exchangeId === opener.exchangeId,
  )?.opens;
  return (
    <Panel
      ref={sheet}
      tabIndex={-1}
      className={cn(styles["panel"], styles["trackSheet"])}
      aria-label={`${person.name} opened ${row.name}`}
      // SAFETY: a custom property is a valid style key that React's type omits.
      style={{ "--x": `${((at - 0.5) / COLUMNS) * 100}%` } as CSSProperties}
      {...FLOAT}
    >
      <div className={styles["trackWho"]}>
        <Face person={person} size={28} />
        <span className={styles["trackWhoText"]}>
          <span className={styles["lead"]}>{person.name}</span>
          <span className={styles["mono"]}>
            Opened {ago(opener.at, nowMs)}
            {opens && opens > 1 ? ` · ${opens} times` : ""}
          </span>
        </span>
      </div>
      {others.length > 0 && !person.anyone ? (
        <div className={styles["trackSend"]}>
          <span className={styles["mono"]}>Send them</span>
          {others.map((other) => (
            <button
              key={other.id}
              type="button"
              className={styles["chip"]}
              onClick={() => onSend(other)}
            >
              {other.name}
            </button>
          ))}
        </div>
      ) : null}
      <div className={styles["actions"]}>
        {person.anyone ? null : (
          <Link
            href={`/app?view=people&person=${encodeURIComponent(opener.personId)}`}
            className={styles["quiet"]}
            data-size="small"
          >
            Their thread
          </Link>
        )}
        {opener.live ? (
          // Taking a link back can't be undone, so it is asked twice.
          <ConfirmButton
            label="Take back"
            confirm="Take back the link"
            keep="Keep it"
            busy={busy}
            onConfirm={() => {
              setBusy(true);
              void actions
                .takeBack(opener.exchangeId)
                .then(
                  () => {
                    say({
                      text: "Link closed. They can no longer open it.",
                      irreversible: true,
                    });
                    onClose();
                  },
                  () =>
                    say({
                      text: "Couldn’t take the link back. It still opens.",
                      keep: true,
                      irreversible: true,
                    }),
                )
                .finally(() => setBusy(false));
            }}
          />
        ) : (
          <span className={styles["mono"]}>Link closed</span>
        )}
      </div>
    </Panel>
  );
}

/** How far apart the days are, in px, as the track is laid out now. */
function useDayPitch(days: { readonly current: HTMLElement | null }): number {
  const [pitch, setPitch] = useState(32);
  useLayoutEffect(() => {
    const node = days.current;
    if (!node) {
      return undefined;
    }
    const read = () => setPitch(Math.round(node.clientWidth / COLUMNS));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, [days]);
  return pitch;
}

/** Whether a person's name is already among those a project has reached. */
function reached(row: ProjectRow, person: PersonRef): boolean {
  return row.people.some((one) => one.name === person.name);
}

function TrackRow({
  model,
  row,
  actions,
  opened,
  onOpen,
  selected,
  lift,
  cursor,
  stop,
  onSelect,
  onCursor,
  capsule,
  sendingTo,
  onSendTo,
}: {
  model: TableModel;
  row: ProjectRow;
  actions: ProfileActions;
  opened: TrackOpen;
  onOpen: (next: TrackAsk) => void;
  selected: boolean;
  lift: TrackLift | undefined;
  cursor: boolean;
  /** The track Tab lands on: the cursor's, else the first. */
  stop: boolean;
  onSelect: () => void;
  onCursor: () => void;
  /** Drawn under the last selected track: the capsule, or what it opened. */
  capsule: ReactNode;
  /** The face whose send panel is open, and the project it sends. */
  sendingTo: { face: string; project: ProjectRow } | null;
  onSendTo: (next: { face: string; project: ProjectRow } | null) => void;
}) {
  const self = useRef<HTMLDivElement>(null);
  // The cursor is real focus, as on the Work rows: Space acts on what has it.
  useEffect(() => {
    const node = self.current;
    if (cursor && node && !node.contains(document.activeElement)) {
      node.focus();
    }
  }, [cursor]);
  const mine = opened?.row === row.id ? opened.part : null;
  // One tab stop for the track; its controls join once it is focused or open.
  const roving = useRovingStops(self, mine !== null);
  const toggle = (part: TrackPart) =>
    onOpen(mine === part ? null : { row: row.id, part });
  const past = row.opensDaily.slice(-(TRACK_DAYS + 1));
  const most = Math.max(1, ...past);
  // The owner's own commits on the same days, today last.
  const own = past.map(
    (_, index) => row.commitsDaily.at(index - past.length) ?? 0,
  );
  const mostOwn = Math.max(1, ...own);
  // Quiet is the Product state's word (nothing moved in 30 days), so a track
  // fades exactly when its project says Quiet. With no Product state (a row
  // that isn't one project), an empty window with nothing waiting fades it.
  const quiet = row.product
    ? row.product.quiet && !row.needsYou && !row.work
    : past.every((count) => count === 0) &&
      own.every((count) => count === 0) &&
      !row.needsYou &&
      !row.work;
  const faces = row.openedOn.slice(0, 12);
  const days = useRef<HTMLSpanElement>(null);
  // Faces on one day make a pile; piles that would touch become one.
  const piles = facePiles(
    faces.map((opener) => ({ id: opener.exchangeId, back: opener.back })),
    useDayPitch(days),
  );
  const sharing = row.projectId && row.sharing.level;
  const sending =
    sendingTo && mine === `face:${sendingTo.face}` ? sendingTo : null;
  const moveWords = `Your move on ${row.name}: ${row.next.text}`;
  // Beside today, on the empty days ahead of it.
  const nowAt: CSSProperties = {
    gridColumn: `${TRACK_DAYS + 2} / -1`,
  };
  return (
    <div
      ref={self}
      className={styles["track"]}
      role="row"
      tabIndex={stop ? 0 : -1}
      data-quiet={quiet ? "true" : undefined}
      data-open={mine !== null}
      data-lift={lift}
      data-cursor={cursor ? "true" : undefined}
      onFocus={(event) => {
        roving.onFocus(event);
        if (event.target.matches(":focus-visible")) {
          onCursor();
        }
      }}
      onBlur={roving.onBlur}
    >
      {row.projectId ? (
        <span role="cell" className={styles["trackSelect"]}>
          <button
            type="button"
            className={styles["checkHit"]}
            role="checkbox"
            aria-checked={selected}
            aria-label={`Select ${row.name}`}
            onClick={onSelect}
          >
            <Check state={selected ? "on" : "off"} />
          </button>
        </span>
      ) : null}
      <span role="rowheader" className={styles["trackLabel"]}>
        <Thumb name={row.name} picture={row.picture} mark={row.icon} />
        <span className={styles["trackText"]}>
          {row.projectId ? (
            <Link
              href={projectPath(row)}
              className={styles["trackName"]}
              title={row.name}
            >
              {row.name}
            </Link>
          ) : (
            <span className={styles["trackName"]} title={row.name}>
              {row.name}
            </span>
          )}
          <span className={styles["trackSub"]}>
            {sharing ? (
              <button
                type="button"
                className={styles["trackSharing"]}
                aria-haspopup="dialog"
                aria-expanded={mine === "sharing"}
                aria-label={`Sharing for ${row.name}: ${row.sharing.word}`}
                onClick={() => toggle("sharing")}
              >
                <span className={styles["word"]} data-tone={row.sharing.tone}>
                  {row.sharing.word}
                </span>
              </button>
            ) : (
              <span className={styles["word"]} data-tone={row.sharing.tone}>
                {row.owner ? `${row.owner.name}’s · ` : ""}
                {row.sharing.word}
              </span>
            )}
            {row.product ? <StageInline product={row.product} /> : null}
            {broughtWords(row) ? (
              <span className={styles["label"]}>{broughtWords(row)}</span>
            ) : null}
          </span>
        </span>
      </span>
      <span role="cell" className={styles["trackDays"]} ref={days}>
        {/* The track in words, for whoever can't see the bars and faces. */}
        <span className={styles["srOnly"]}>{trackWords(row, past, own)}</span>
        <span className={styles["trackToday"]} style={column(0)} aria-hidden />
        {past.map((count, index) => {
          const back = past.length - 1 - index;
          const commits = own[index] ?? 0;
          // A day with nothing on it is one faint tick, not two.
          if (count === 0 && commits === 0) {
            return (
              <span
                key={back}
                className={styles["trackBar"]}
                data-zero="true"
                style={{ ...column(-back), height: 2 }}
                aria-hidden
              />
            );
          }
          return (
            <span
              key={back}
              className={styles["trackPair"]}
              style={column(-back)}
              aria-hidden
            >
              {commits > 0 ? (
                <span
                  className={styles["trackBar"]}
                  data-kind="own"
                  style={{
                    height: Math.max(
                      4,
                      Math.round((commits / mostOwn) * BAR_MAX),
                    ),
                  }}
                  title={`${commits} ${commits === 1 ? "commit" : "commits"} of yours`}
                />
              ) : null}
              {count > 0 ? (
                <span
                  className={styles["trackBar"]}
                  data-today={back === 0 ? "true" : undefined}
                  style={{
                    height: Math.max(4, Math.round((count / most) * BAR_MAX)),
                  }}
                  title={`${count} ${count === 1 ? "open" : "opens"}`}
                />
              ) : null}
            </span>
          );
        })}
        {piles.map((pile) => (
          <span
            key={pile.back}
            className={styles["trackPile"]}
            style={column(-pile.back)}
          >
            <span className={styles["trackPileFaces"]}>
              {pile.faces.map((id) => {
                const opener = faces.find((one) => one.exchangeId === id);
                if (!opener) {
                  return null;
                }
                const part = `face:${opener.exchangeId}` as const;
                const when =
                  opener.back === 0
                    ? "today"
                    : opener.back === 1
                      ? "yesterday"
                      : `${opener.back} days ago`;
                return (
                  <button
                    key={opener.exchangeId}
                    type="button"
                    className={styles["trackFace"]}
                    aria-haspopup="dialog"
                    aria-expanded={mine === part}
                    aria-label={`${opener.person.name} opened ${row.name} ${when}`}
                    onClick={() => {
                      onSendTo(null);
                      toggle(part);
                    }}
                  >
                    <Face person={opener.person} size={22} />
                  </button>
                );
              })}
              {pile.more > 0 ? (
                <Link
                  href="/app?view=people"
                  className={styles["trackFace"]}
                  aria-label={`${plural(pile.more, "more person", "more people", true)} opened ${row.name}`}
                >
                  <span className={styles["trackFaceMore"]}>+{pile.more}</span>
                </Link>
              ) : null}
            </span>
          </span>
        ))}
        <AnimatePresence>
          {faces.map((opener) =>
            mine === `face:${opener.exchangeId}` && !sending ? (
              <FaceSheet
                key={opener.exchangeId}
                row={row}
                opener={opener}
                column={TRACK_DAYS + 1 - opener.back}
                others={model.rows
                  .filter(
                    (one) =>
                      one.projectId &&
                      !one.owner &&
                      one.id !== row.id &&
                      !reached(one, opener.person),
                  )
                  .slice(0, 4)}
                nowMs={model.nowMs}
                actions={actions}
                onSend={(project) =>
                  onSendTo({ face: opener.exchangeId, project })
                }
                onClose={() => onOpen(null)}
              />
            ) : null,
          )}
        </AnimatePresence>
        {/* Now, just after today: the agent's step, then your move. */}
        {row.work || row.needsYou ? (
          <span className={styles["trackNow"]} style={nowAt}>
            {row.work ? (
              <button
                type="button"
                className={styles["trackWork"]}
                data-state={row.work.state}
                aria-haspopup="dialog"
                aria-expanded={mine === "work"}
                aria-label={workWords(row.work)}
                title={workWords(row.work)}
                onClick={() => toggle("work")}
              >
                <AgentFace size={20} working={row.work.state === "claimed"} />
                <span
                  className={styles["word"]}
                  data-tone={WORK_TONE[row.work.state]}
                >
                  {WORK_WORD[row.work.state]}
                </span>
                {row.work.url ? (
                  <span className={styles["trackLinked"]}>
                    <Icon name="external" size={12} />
                  </span>
                ) : null}
              </button>
            ) : null}
            {row.needsYou ? (
              // Your move is a word you press: it opens the move in place, or
              // goes where the move is.
              row.next.question ? (
                <button
                  type="button"
                  className={styles["trackMove"]}
                  data-tone="yours"
                  aria-haspopup="dialog"
                  aria-expanded={mine === "reply"}
                  aria-label={moveWords}
                  title={row.next.text}
                  onClick={() => toggle("reply")}
                >
                  Yours to answer
                </button>
              ) : (
                <Link
                  href={
                    row.next.href ??
                    (row.projectId ? projectPath(row) : "/app?view=people")
                  }
                  className={styles["trackMove"]}
                  data-tone="yours"
                  aria-label={moveWords}
                  title={row.next.text}
                >
                  Yours to answer
                </Link>
              )
            ) : null}
          </span>
        ) : null}
      </span>
      <div className={styles["trackFloats"]}>
        <AnimatePresence mode="wait" initial={false}>
          {mine === "reply" && row.next.question ? (
            <AnswerPanel
              key="reply"
              question={row.next.question}
              text={row.next.text}
              onAnswer={actions.answer}
              onClose={() => onOpen(null)}
            />
          ) : mine === "work" && row.work ? (
            <WorkPanel
              key="work"
              row={row}
              work={row.work}
              nowMs={model.nowMs}
              you={model.you}
              actions={actions}
              onClose={() => onOpen(null)}
            />
          ) : mine === "sharing" && sharing ? (
            <SharingMenu
              key="sharing"
              row={row}
              actions={actions}
              you={model.you}
              onClose={() => onOpen(null)}
            />
          ) : sending ? (
            <SendPanel
              key={`send-${sending.face}`}
              rows={[sending.project]}
              to={
                faces.find((one) => one.exchangeId === sending.face)?.person
                  .name
              }
              known={model.people}
              actions={actions}
              onClose={() => {
                onSendTo(null);
                onOpen(null);
              }}
            />
          ) : null}
        </AnimatePresence>
        {capsule}
      </div>
    </div>
  );
}

/**
 * Projects, where they stand: two weeks back and two ahead, one track each.
 * Who opened what sits on the day it happened; what's coming in Buffalo sits
 * on the day it lands. Today is the blue column; "your move" beside it is
 * yours to answer. A track selects like a Work row and takes the same capsule.
 */
export function TracksView({
  model,
  rows,
  actions,
  opened,
  onOpen,
  selected,
  lifts,
  cursor,
  onSelect,
  onCursor,
  capsule,
}: {
  model: TableModel;
  rows: readonly ProjectRow[];
  actions: ProfileActions;
  opened: TrackOpen;
  onOpen: (next: TrackAsk) => void;
  selected: readonly string[];
  /** Each row's place in a run of selected rows, in the order of `rows`. */
  lifts: readonly (TrackLift | undefined)[];
  cursor: string | null;
  onSelect: (id: string) => void;
  onCursor: (id: string) => void;
  /** What hangs under the last selected track. */
  capsule: (row: ProjectRow) => ReactNode;
}) {
  const [sendingTo, setSendingTo] = useState<{
    face: string;
    project: ProjectRow;
  } | null>(null);
  // A send panel belongs to the sheet that opened it: Escape closes both.
  // Put right during render, so the panel never paints once without its sheet.
  if (!opened && sendingTo !== null) {
    setSendingTo(null);
  }
  const chosen = new Set(selected);
  const stopId = rows.some((row) => row.id === cursor) ? cursor : rows[0]?.id;
  // Coming up is one stop too; its covers join the order once it has focus.
  const lane = useRef<HTMLDivElement>(null);
  const laneStops = useRovingStops(lane, false);
  return (
    <div
      className={cn(styles["tracks"], enter["view"])}
      role="table"
      aria-label="Your projects, two weeks back and two ahead"
      // SAFETY: a custom property is a valid style key that React's type omits.
      style={{ "--track-days": COLUMNS } as CSSProperties}
    >
      {rows.length === 0 && model.ahead.length === 0 ? null : (
        <div className={styles["trackHead"]} role="row">
          <span role="columnheader" className={styles["trackLabel"]}>
            <span className={styles["srOnly"]}>Project</span>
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
      )}
      {model.ahead.length > 0 ? (
        <div
          ref={lane}
          className={styles["track"]}
          role="row"
          tabIndex={0}
          data-lane="buffalo"
          onFocus={laneStops.onFocus}
          onBlur={laneStops.onBlur}
        >
          <span role="rowheader" className={styles["trackLabel"]}>
            <span className={styles["trackName"]}>Coming up</span>
            <span className={cn(styles["label"], styles["trackWide"])}>
              {plural(model.ahead.length, "event", "events", true)}
            </span>
          </span>
          <span role="cell" className={styles["trackDays"]}>
            <span
              className={styles["trackToday"]}
              style={column(0)}
              aria-hidden
            />
            {byDay(model.ahead).map((events) => {
              const [first] = events;
              if (!first) {
                return null;
              }
              const day = dayLabel(first.days, model.nowMs);
              const names = events.map((event) => event.name).join(", ");
              // One cover per day; a day with more than one opens the week.
              return (
                <Link
                  key={first.id}
                  href={events.length > 1 ? "/app" : first.href}
                  className={styles["trackEvent"]}
                  style={column(first.days)}
                  title={
                    events.length > 1
                      ? `${names} · ${day}`
                      : `${first.name} · ${first.host} · ${day}`
                  }
                >
                  <span className={styles["trackCover"]} aria-hidden>
                    <CoverImage src={first.image} host={first.host} />
                  </span>
                  {events.length > 1 ? (
                    <span className={styles["trackMore"]} aria-hidden>
                      +{events.length - 1}
                    </span>
                  ) : null}
                  <span className={styles["srOnly"]}>
                    {names}, {day}
                  </span>
                </Link>
              );
            })}
            {/* Too narrow for a cover a finger can hit: the count, to the week. */}
            <Link href="/app" className={styles["trackAll"]}>
              {model.ahead.length}{" "}
              {model.ahead.length === 1 ? "event" : "events"} in two weeks
            </Link>
          </span>
        </div>
      ) : null}
      {rows.map((row, index) => {
        return (
          <TrackRow
            key={row.id}
            model={model}
            row={row}
            actions={actions}
            opened={opened}
            onOpen={onOpen}
            selected={chosen.has(row.id)}
            lift={lifts[index]}
            cursor={cursor === row.id}
            stop={row.id === stopId}
            onSelect={() => onSelect(row.id)}
            onCursor={() => onCursor(row.id)}
            capsule={capsule(row)}
            sendingTo={sendingTo}
            onSendTo={setSendingTo}
          />
        );
      })}
    </div>
  );
}
