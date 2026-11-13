"use client";

import { AnimatePresence, m } from "motion/react";
import { Link, useTransitionRouter } from "next-view-transitions";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { AddProject } from "./AddProject";
import { Away } from "./Away";
import { Find } from "./Find";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import { LanesView } from "./Lanes";
import { plural } from "./modelShared";
import {
  Bars,
  Check,
  Count,
  Face,
  FLOAT,
  Icon,
  Key,
  Move,
  Reply,
  Thumb,
  useSay,
} from "./parts";
import { pictureMorph, projectPath } from "./paths";
import { AddCheck, ResultCellView, ResultPanel } from "./Results";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import type { PersonRef, ProjectRow, TableModel } from "./tableModel";
import { TracksView, type TrackPart } from "./Tracks";
import type { ProfileActions } from "./useProfile";
import { useView } from "./view";
import { ViewSwitch } from "./ViewSwitch";

import type { SharingLevel } from "@/projectImport/model";
import { WANT_WORDS, wantKindSchema, type WantKind } from "@/wants/contracts";

type Opened = {
  readonly row: string;
  /** A result opens as "result:<key>". */
  readonly part: "sharing" | "reply" | `result:${string}` | TrackPart;
} | null;

/**
 * Tracks: where each project stands, two weeks back and two ahead.
 * Work: how far each project went. Results: what every check says about it.
 */
type Layout = "tracks" | "work" | "results";
const LAYOUTS: readonly Layout[] = ["tracks", "work", "results"];

/** Where a row sits in a run of selected rows, which decides how its plate is cut. */
type Lift = "solo" | "first" | "middle" | "last";

const FACES_SHOWN = 2;

/** A row's place in line, which is how long it waits before it arrives. */
function nth(index: number): CSSProperties {
  // SAFETY: a custom property is a valid style key that React's type omits.
  return { "--i": index } as CSSProperties;
}

/**
 * A capsule action's words: the full label, and on a phone a short one so
 * every action fits beside the others. The full label stays its name.
 */
function Said({ long, short }: { long: string; short: string }) {
  return (
    <>
      <span className={styles["long"]}>{long}</span>
      <span className={styles["short"]} aria-hidden>
        {short}
      </span>
    </>
  );
}

/**
 * What you're after. Asked on the plate above the table, never in place of
 * it: the projects are already there to look at while it is answered.
 */
function Wants({
  model,
  actions,
  onDone,
}: {
  model: TableModel;
  actions: ProfileActions;
  onDone: () => void;
}) {
  const say = useSay();
  const [chosen, setChosen] = useState<readonly WantKind[]>(model.wants.wants);
  const [busy, setBusy] = useState(false);
  return (
    <m.section
      className={styles["ask"]}
      aria-label="What you want"
      // Fades and rises; the table below moves at once, never frame by frame.
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{
        opacity: 0,
        y: -8,
        transition: { duration: 0.15, ease: "easeOut" },
      }}
      transition={{ type: "spring", duration: 0.3, bounce: 0 }}
    >
      <div className={styles["askInner"]}>
        <h2 className={styles["lead"]}>What are you looking for?</h2>
        <div className={styles["chips"]}>
          {wantKindSchema.options.map((want) => {
            const on = chosen.includes(want);
            return (
              <button
                key={want}
                type="button"
                className={styles["chip"]}
                aria-pressed={on}
                title={WANT_WORDS[want].says}
                onClick={() =>
                  setChosen((current) =>
                    on
                      ? current.filter((item) => item !== want)
                      : [...current, want],
                  )
                }
              >
                {WANT_WORDS[want].choice}
              </button>
            );
          })}
        </div>
        <div className={styles["actions"]}>
          <Move
            size="small"
            working={busy ? "Saving" : undefined}
            disabled={chosen.length === 0}
            onClick={() => {
              setBusy(true);
              void actions
                .saveWants({ wants: [...chosen], terms: model.wants.terms })
                .then(
                  () => {
                    say({ text: "Saved. Calls now match this." });
                    onDone();
                  },
                  () =>
                    say({
                      text: "Couldn’t save what you’re looking for. Try again.",
                    }),
                )
                .finally(() => setBusy(false));
            }}
          >
            Save
          </Move>
          {model.askWants ? null : (
            <button
              type="button"
              className={styles["quiet"]}
              data-size="small"
              onClick={onDone}
            >
              Close
            </button>
          )}
        </div>
      </div>
    </m.section>
  );
}

function Row({
  row,
  index,
  opened,
  selected,
  lift,
  cursor,
  stop,
  capsule,
  onOpen,
  onSelect,
  onCursor,
  actions,
  you,
  layout,
  results,
}: {
  row: ProjectRow;
  index: number;
  layout: Layout;
  results: TableModel["results"];
  opened: Opened;
  selected: boolean;
  lift: Lift | undefined;
  cursor: boolean;
  /** The row Tab lands on in the table: the cursor's, else the first. */
  stop: boolean;
  /** Drawn under the last selected row: the capsule, or what it opened. */
  capsule: ReactNode;
  onOpen: (next: Opened) => void;
  onSelect: () => void;
  /** The keyboard reached this row, so the cursor is here now. */
  onCursor: () => void;
  actions: ProfileActions;
  you: PersonRef;
}) {
  const self = useRef<HTMLDivElement>(null);
  // The cursor is real focus: moving it focuses the row, so a screen reader
  // reads the row it landed on and Space and Enter act on what has focus.
  useEffect(() => {
    const node = self.current;
    if (cursor && node && !node.contains(document.activeElement)) {
      node.focus();
    }
  }, [cursor]);
  // On Tracks this table is kept offstage: what is open belongs to the track,
  // so a second copy of it never opens here (two menus fight over focus).
  const mine =
    layout !== "tracks" && opened?.row === row.id ? opened.part : null;
  const toggle = (part: NonNullable<Opened>["part"]) =>
    onOpen(mine === part ? null : { row: row.id, part });
  const [fit] = row.fits;
  const more = row.people.length - FACES_SHOWN;
  const href = row.projectId ? projectPath(row) : "/app?view=people";
  return (
    <div
      ref={self}
      className={styles["row"]}
      role="row"
      tabIndex={stop ? 0 : -1}
      data-open={mine !== null}
      data-lift={lift}
      data-cursor={cursor ? "true" : undefined}
      style={nth(index)}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) {
          onCursor();
        }
      }}
    >
      <div className={styles["selectCell"]} role="cell">
        {row.projectId ? (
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
        ) : null}
      </div>
      <div className={styles["project"]} role="rowheader">
        <Thumb
          name={row.name}
          picture={row.picture}
          mark={row.icon}
          morph={row.projectId ? pictureMorph(row) : undefined}
        />
        {row.projectId ? (
          <Link href={href} className={styles["name"]} title={row.name}>
            {row.name}
          </Link>
        ) : (
          <span className={styles["name"]} title={row.name}>
            {row.name}
          </span>
        )}
        {row.applied > 0 ? (
          <span className={styles["mono"]}>Applied to {row.applied}</span>
        ) : null}
        {row.owner ? (
          <span
            className={styles["ownedBy"]}
            title={`${row.owner.name}’s project`}
          >
            <Face person={row.owner} size={18} />
          </span>
        ) : null}
      </div>
      <div className={styles["sharedCell"]} role="cell">
        {row.projectId && row.sharing.level ? (
          <>
            <button
              type="button"
              className={styles["cell"]}
              aria-haspopup="dialog"
              aria-expanded={mine === "sharing"}
              aria-label={`Sharing for ${row.name}: ${row.sharing.word}`}
              onClick={() => toggle("sharing")}
            >
              <span
                key={row.sharing.word}
                className={`${styles["word"]} ${styles["swap"]}`}
                data-tone={row.sharing.tone}
              >
                {row.sharing.word}
              </span>
              <span className={styles["chevron"]}>
                <Icon name="chevronDown" size={14} />
              </span>
            </button>
            <AnimatePresence>
              {mine === "sharing" ? (
                <SharingMenu
                  key="menu"
                  row={row}
                  actions={actions}
                  you={you}
                  onClose={() => onOpen(null)}
                />
              ) : null}
            </AnimatePresence>
          </>
        ) : null}
      </div>
      {layout === "results" ? (
        <>
          {results.map((column, at) => {
            const cell = row.results[at];
            return (
              <div
                key={column.key}
                className={styles["resultCell"]}
                role="cell"
                data-label={column.label}
              >
                {cell && (row.projectId || row.owner) ? (
                  <ResultCellView
                    cell={cell}
                    column={column}
                    project={row.name}
                    open={mine === `result:${column.key}`}
                    onToggle={() => toggle(`result:${column.key}`)}
                  />
                ) : null}
              </div>
            );
          })}
          <div role="cell" aria-hidden className={styles["resultSpacer"]} />
        </>
      ) : (
        <>
          <div className={styles["opensCell"]} role="cell">
            <Bars
              weeks={row.opens}
              label={`${plural(row.opensTotal, "open", "opens", true)} in twelve weeks`}
            />
          </div>
          <div className={styles["peopleCell"]} role="cell">
            {row.people.length > 0 ? (
              <Link
                href="/app?view=people"
                className={styles["faces"]}
                aria-label={plural(row.people.length, "person", "people", true)}
              >
                {row.people.slice(0, FACES_SHOWN).map((person) => (
                  <Face key={person.name} person={person} />
                ))}
                {more > 0 ? (
                  <span className={styles["mono"]}>+{more}</span>
                ) : null}
              </Link>
            ) : (
              <span className={styles["faint"]}>—</span>
            )}
          </div>
          <div className={styles["fitsCell"]} role="cell">
            {fit ? (
              <Link
                href={fit.href}
                className={styles["fit"]}
                title={`${fit.name} · ${fit.from}`}
              >
                <Thumb name={fit.from} size="cover" />
                <span>{fit.name}</span>
                {fit.score ? (
                  <span className={styles["mono"]} style={{ flex: "none" }}>
                    {fit.score.met} of {fit.score.of}
                  </span>
                ) : row.fits.length > 1 ? (
                  <span className={styles["mono"]} style={{ flex: "none" }}>
                    +{row.fits.length - 1}
                  </span>
                ) : null}
              </Link>
            ) : (
              <span className={styles["faint"]}>—</span>
            )}
          </div>
        </>
      )}
      <div className={styles["next"]} role="cell">
        {row.next.question ? (
          <>
            <button
              type="button"
              className={styles["nextText"]}
              title={row.next.text}
              aria-expanded={mine === "reply"}
              onClick={() => toggle("reply")}
            >
              {row.next.text}
            </button>
            {row.next.meta ? (
              <span className={styles["mono"]} title={row.next.meta}>
                {row.next.meta}
              </span>
            ) : null}
            <Key>↵</Key>
          </>
        ) : row.next.news || row.next.href ? (
          <>
            <Link
              href={row.next.href ?? href}
              className={styles["nextText"]}
              title={row.next.text}
              data-tone={row.next.news ? "yours" : undefined}
              data-unread={row.next.news ? "true" : undefined}
            >
              {row.next.text}
            </Link>
            {row.next.meta ? (
              <span className={styles["mono"]} title={row.next.meta}>
                {row.next.meta}
              </span>
            ) : null}
          </>
        ) : row.next.text ? (
          <>
            <span
              className={styles["nextText"]}
              title={row.next.text}
              data-tone={row.next.tone}
            >
              {row.next.text}
            </span>
            {row.next.meta ? (
              <span className={styles["mono"]} title={row.next.meta}>
                {row.next.meta}
              </span>
            ) : null}
          </>
        ) : (
          <span className={styles["faint"]}>—</span>
        )}
      </div>
      {/* What floats under the row still belongs to one of its cells. */}
      <div className={styles["floats"]} role="cell">
        <AnimatePresence mode="wait" initial={false}>
          {mine === "reply" && row.next.question && layout !== "tracks" ? (
            <m.div
              key="reply"
              className={styles["panel"]}
              role="dialog"
              aria-label="Answer"
              {...FLOAT}
            >
              <p className={styles["statement"]}>{row.next.text}</p>
              <Reply
                key={row.next.question.id}
                question={row.next.question}
                onAnswer={async (question, answer, note) => {
                  await actions.answer(question, answer, note);
                  onOpen(null);
                }}
              />
            </m.div>
          ) : mine?.startsWith("result:") ? (
            (() => {
              const key = mine.slice("result:".length);
              const at = results.findIndex((column) => column.key === key);
              const column = results[at];
              const cell = row.results[at];
              return column && cell ? (
                <ResultPanel
                  key={mine}
                  cell={cell}
                  column={column}
                  row={row}
                  actions={actions}
                  onClose={() => onOpen(null)}
                />
              ) : null;
            })()
          ) : null}
        </AnimatePresence>
        {capsule}
      </div>
    </div>
  );
}

/**
 * Projects: the table at the centre of the profile. A row is something you
 * made, shown as its own picture. Reading across: how far you have let it
 * out, how often it was opened, who it reached, what it fits, and the one
 * thing it needs. A row you select lifts onto the plate, and the dark capsule
 * arrives with what can be done to it. Everything here can be done from the
 * keyboard, and anything that changes who can see a project can be undone.
 */
export function ProjectsScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const router = useTransitionRouter();
  const say = useSay();
  const [opened, setOpened] = useState<Opened>(null);
  const [layout, setLayout] = useState<Layout>("tracks");
  // Projects, or the same days by person or by call.
  const view = useView();
  const lanes = view !== "projects";
  const [addingCheck, setAddingCheck] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [changing, setChanging] = useState(false);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState<string | null>(null);

  const shown = model.rows;
  const pickable = shown.filter((row) => row.projectId);
  // A column nobody has a value in isn't drawn (Work only; Results has its own).
  const noPeople =
    layout !== "results" && model.rows.every((row) => row.people.length === 0);
  const noFits =
    layout !== "results" && model.rows.every((row) => row.fits.length === 0);
  const picked = pickable.filter((row) => selected.includes(row.id));
  const clear = () => {
    setSelected([]);
    setSending(false);
  };

  async function toAll(level: SharingLevel, verb: string, done: string) {
    const before = picked.map((row) => ({
      id: row.projectId,
      level: row.sharing.level,
      named: row.sharing.named,
    }));
    setWorking(verb);
    try {
      await Promise.all(
        picked.flatMap((row) =>
          row.projectId
            ? [actions.share(row.projectId, level, row.sharing.named)]
            : [],
        ),
      );
      const names =
        picked.length === 1
          ? (picked[0]?.name ?? "It")
          : `${picked.length} projects`;
      clear();
      say({
        text: `${names} ${picked.length === 1 ? "is" : "are"} ${done}`,
        undo: () => {
          for (const was of before) {
            if (was.id && was.level) {
              void actions.share(was.id, was.level, was.named);
            }
          }
        },
      });
    } catch {
      say({
        text: "Couldn’t change who can see it. Nothing changed. Try again.",
      });
    } finally {
      setWorking(null);
    }
  }

  async function toThisWeek() {
    const [row] = picked;
    if (!row) {
      return;
    }
    setWorking("Suggesting");
    try {
      await actions.suggestThisWeek(row);
      say({ text: `${row.name} is suggested for This Week in Buffalo.` });
    } catch {
      say({
        text: "Couldn’t suggest it. Make it public first, then try again.",
      });
    } finally {
      setWorking(null);
    }
  }

  async function copyLinks() {
    setWorking("Copying");
    try {
      const opened = picked.filter(
        (row) =>
          row.sharing.level === "private" || row.sharing.level === "team",
      );
      const links = await Promise.all(
        picked.map((row) => actions.copyLink(row)),
      );
      await navigator.clipboard.writeText(links.join("\n"));
      // A link anyone can open widened these; Undo narrows them again.
      const widened = opened.map((row) => ({
        id: row.projectId,
        level: row.sharing.level,
        named: row.sharing.named,
      }));
      say({
        text:
          links.length === 1
            ? opened.length > 0
              ? "Link copied. Anyone with it can open this now."
              : `Link to ${picked[0]?.name ?? "it"} copied. Anyone you hand it to can open it.`
            : `${links.length} links copied${opened.length > 0 ? `. Anyone with them can open ${opened.length === links.length ? "all of them" : opened.length} now.` : ""}`,
        undo:
          widened.length > 0
            ? () => {
                for (const was of widened) {
                  if (was.id && was.level) {
                    actions
                      .share(was.id, was.level, was.named)
                      .catch(() =>
                        say({ text: "Couldn’t put it back. Try again." }),
                      );
                  }
                }
              }
            : undefined,
      });
    } catch {
      say({ text: "The link couldn’t be copied." });
    } finally {
      setWorking(null);
    }
  }

  // The key handler is bound once; it reaches this render's values through here.
  const keys = useRef({ picked, shown, cursor, toAll, copyLinks, clear });
  useEffect(() => {
    // People and Calls have no rows to move over.
    keys.current = {
      picked,
      shown: lanes ? [] : shown,
      cursor,
      toAll,
      copyLinks,
      clear,
    };
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const now = keys.current;
      if (event.key === "Escape") {
        setOpened(null);
        now.clear();
        setChanging(false);
        setAdding(false);
        setAddingCheck(false);
        setCursor(null);
        return;
      }
      // A key on a focused control is that control's: Enter on a button
      // presses it, letters in a field or a menu are typing.
      if (!shortcutAllowed(event)) {
        return;
      }
      const any = now.picked.length > 0;
      const at = now.shown.findIndex((row) => row.id === now.cursor);
      const under = now.shown[at];
      if (event.key === "ArrowDown" || event.key === "j") {
        event.preventDefault();
        setCursor(
          now.shown[Math.min(now.shown.length - 1, at + 1)]?.id ?? null,
        );
      } else if (event.key === "ArrowUp" || event.key === "k") {
        event.preventDefault();
        setCursor(now.shown[Math.max(0, at - 1)]?.id ?? null);
      } else if (event.key === " " && under?.projectId) {
        event.preventDefault();
        setSelected((current) =>
          current.includes(under.id)
            ? current.filter((id) => id !== under.id)
            : [...current, under.id],
        );
      } else if (event.key === "b" && !any) {
        event.preventDefault();
        setOpened(null);
        setLayout(
          (current) =>
            LAYOUTS[(LAYOUTS.indexOf(current) + 1) % LAYOUTS.length] ??
            "tracks",
        );
      } else if (event.key === "n" && !any) {
        event.preventDefault();
        setAdding(true);
      } else if (any && event.key === "c") {
        void now.copyLinks();
      } else if (any && event.key === "p") {
        // Or the letter lands in the field the panel is about to focus.
        event.preventDefault();
        setSending(true);
      } else if (any && event.key === "x") {
        void now.toAll("private", "Making private", "private");
      } else if (any && event.key === "Enter") {
        event.preventDefault();
        void now.toAll("team", "Sharing", "shared with the team");
      } else if (event.key === "Enter" && under?.projectId) {
        event.preventDefault();
        router.push(projectPath(under));
      } else if (event.key === "s" && under?.projectId) {
        event.preventDefault();
        setOpened({ row: under.id, part: "sharing" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  // Someone with nothing of their own still sees what their team shares.
  if (!lanes && !model.connected && !model.rows.some((row) => row.owner)) {
    return (
      <div className={styles["column"]}>
        <div className={styles["block"]}>
          <h1 className={styles["display"]}>What did you make?</h1>
          <p className={styles["statement"]} data-tone="quiet">
            Each thing you’ve made becomes a row you can share, with a count of
            who opened it.
          </p>
          <AddProject actions={actions} />
        </div>
      </div>
    );
  }

  const all =
    pickable.length > 0 && picked.length === pickable.length
      ? "on"
      : picked.length > 0
        ? "some"
        : "off";
  const lastLifted = [...shown]
    .reverse()
    .find((row) => selected.includes(row.id));
  const liftOf = (index: number): Lift | undefined => {
    const on = (at: number) => {
      const row = shown[at];
      return row !== undefined && selected.includes(row.id);
    };
    if (!on(index)) {
      return undefined;
    }
    const before = on(index - 1);
    const after = on(index + 1);
    return before && after
      ? "middle"
      : before
        ? "last"
        : after
          ? "first"
          : "solo";
  };

  // What hangs under the last lifted row, in Work and Results and on Tracks.
  const capsuleFor = (row: ProjectRow): ReactNode => (
    // One at a time: the capsule leaves before the send panel
    // arrives in its place, so the two never overlap.
    <AnimatePresence mode="wait" initial={false}>
      {row !== lastLifted ? null : sending ? (
        <SendPanel
          key="send-all"
          rows={picked}
          known={model.people}
          actions={actions}
          onClose={() => setSending(false)}
        />
      ) : (
        <m.div
          key="capsule"
          className={styles["capsule"]}
          role="toolbar"
          aria-label="Selected projects"
          {...FLOAT}
        >
          <span>
            <b>
              <Count to={picked.length} />
            </b>
            <span className={styles["long"]}> selected</span>
          </span>
          <button
            type="button"
            disabled={working !== null}
            onClick={() => void copyLinks()}
          >
            <Said
              long={
                working === "Copying"
                  ? "Copying"
                  : picked.length > 1
                    ? "Copy links"
                    : "Copy link"
              }
              short={working === "Copying" ? "Copying" : "Copy"}
            />
            <Key on="dark">c</Key>
          </button>
          <button type="button" onClick={() => setSending(true)}>
            <Said long="Send to someone" short="Send" />
            <Key on="dark">p</Key>
          </button>
          {picked.length === 1 ? (
            <button
              type="button"
              disabled={
                working !== null ||
                (picked[0]?.sharing.level !== "public" &&
                  picked[0]?.sharing.level !== "open")
              }
              title={
                picked[0]?.sharing.level === "public" ||
                picked[0]?.sharing.level === "open"
                  ? "Suggest it for This Week in Buffalo"
                  : "Make it public first"
              }
              onClick={() => void toThisWeek()}
            >
              <Said long="Put in This Week" short="This Week" />
            </button>
          ) : null}
          {picked.length === 1 &&
          picked[0]?.sharing.level !== "public" &&
          picked[0]?.sharing.level !== "open" ? (
            <span>Make it public first</span>
          ) : null}
          <button
            type="button"
            data-primary="true"
            disabled={working !== null}
            onClick={() =>
              void toAll("team", "Sharing", "shared with the team")
            }
          >
            <Said
              long={working === "Sharing" ? "Sharing" : "Share with team"}
              short={working === "Sharing" ? "Sharing" : "Share"}
            />
            <Key on="blue">↵</Key>
          </button>
          <button
            type="button"
            disabled={working !== null}
            onClick={() => void toAll("private", "Making private", "private")}
          >
            <Said long="Make private" short="Private" />
            <Key on="dark">x</Key>
          </button>
          <button
            type="button"
            className={styles["escOnly"]}
            aria-label="Clear the selection"
            onClick={clear}
          >
            <span className={styles["short"]}>
              <Icon name="x" size={16} />
            </span>
            <Key on="dark">esc</Key>
          </button>
        </m.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>
            {view === "people"
              ? "People"
              : view === "calls"
                ? "Calls"
                : "Projects"}
          </h1>
          {/* The readout counts projects; People and Calls count on the switch. */}
          {lanes ? null : (
            <p className={styles["readout"]}>
              {model.readout.map((item, index) => (
                <span key={index} style={{ display: "contents" }}>
                  {index > 0 ? <span aria-hidden>·</span> : null}
                  {item.href ? (
                    <Link
                      href={item.href}
                      data-tone={item.tone === "yours" ? "yours" : undefined}
                    >
                      {item.text}
                    </Link>
                  ) : (
                    <span>{item.text}</span>
                  )}
                </span>
              ))}
            </p>
          )}
        </div>
        <div className={styles["tools"]}>
          <Find
            model={model}
            selection={picked.length > 0}
            onAction={(action) => {
              if (action === "new-project") {
                setAdding(true);
              } else {
                void copyLinks();
              }
            }}
          />
          <button
            type="button"
            className={`${styles["quiet"]} ${styles["newProject"]}`}
            aria-expanded={adding}
            data-new-project=""
            onClick={() => setAdding((open) => !open)}
          >
            <Icon name="plus" />
            New project
            <Key>n</Key>
          </button>
          <AnimatePresence>
            {adding ? (
              <AddProject
                key="add"
                floating
                actions={actions}
                onClose={() => setAdding(false)}
              />
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {model.askWants || changing ? (
          <Wants
            key="wants"
            model={model}
            actions={actions}
            onDone={() => setChanging(false)}
          />
        ) : null}
      </AnimatePresence>

      <Away events={model.away} nowMs={model.nowMs} />

      <div className={styles["layoutBar"]}>
        <ViewSwitch view={view} model={model} />
        {lanes ? null : (
          <div className={styles["segmented"]} role="group" aria-label="Layout">
            {(
              [
                ["tracks", "Tracks"],
                ["work", "Work"],
                ["results", "Results"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={layout === value}
                className={styles["segment"]}
                onClick={() => {
                  setOpened(null);
                  setLayout(value);
                }}
              >
                {label}
              </button>
            ))}
            <Key>b</Key>
          </div>
        )}
        {!lanes && layout === "results" && model.results.length === 0 ? (
          <span className={styles["mono"]}>
            results are checks your agent or your scripts post about each
            project · + asks your agent to run one
          </span>
        ) : null}
      </div>
      {lanes ? (
        <LanesView key={view} view={view} model={model} actions={actions} />
      ) : null}
      {!lanes && layout === "tracks" ? (
        <TracksView
          model={model}
          rows={shown}
          actions={actions}
          opened={opened}
          onOpen={setOpened}
          selected={selected}
          lifts={shown.map((_, index) => liftOf(index))}
          cursor={cursor}
          onSelect={(id) =>
            setSelected((current) =>
              current.includes(id)
                ? current.filter((one) => one !== id)
                : [...current, id],
            )
          }
          onCursor={setCursor}
          capsule={capsuleFor}
        />
      ) : null}
      {/* Kept mounted and moved offstage rather than display: none, so
          showing it again never replays a picture or a word. */}
      <div
        data-offstage={layout === "tracks" || lanes ? "" : undefined}
        inert={layout === "tracks" || lanes}
        className={`${styles["table"]} ${layout === "results" ? styles["resultsTable"] : ""}`}
        role="table"
        aria-label="Your projects"
        data-empty-people={noPeople ? "" : undefined}
        data-empty-fits={noFits ? "" : undefined}
        style={
          layout === "results"
            ? // SAFETY: a custom property is a valid style key that React's type omits.
              ({ "--results": model.results.length } as CSSProperties)
            : undefined
        }
      >
        <div className={styles["columns"]} role="row">
          <span role="columnheader" style={{ padding: 0 }}>
            <button
              type="button"
              className={styles["checkHit"]}
              role="checkbox"
              aria-checked={
                all === "on" ? true : all === "some" ? "mixed" : false
              }
              aria-label="Select every project"
              onClick={() =>
                all === "off"
                  ? setSelected(pickable.map((row) => row.id))
                  : clear()
              }
            >
              <Check state={all} />
            </button>
          </span>
          {(layout === "results"
            ? ["Project", "Who can see"]
            : [
                "Project",
                "Who can see",
                "Opens, last 12 weeks",
                "People",
                "Fits",
              ]
          ).map((label) => (
            <span
              key={label}
              role="columnheader"
              className={
                label === "People"
                  ? styles["peopleHead"]
                  : label === "Fits"
                    ? styles["fitsHead"]
                    : undefined
              }
            >
              {label}
            </span>
          ))}
          {layout === "results" ? (
            <>
              {model.results.map((column) => (
                <span
                  key={column.key}
                  role="columnheader"
                  className={styles["resultHead"]}
                >
                  <span>{column.label}</span>
                  <span className={styles["mono"]}>{column.by}</span>
                </span>
              ))}
              <span role="columnheader" className={styles["addColumn"]}>
                <button
                  type="button"
                  className={styles["quiet"]}
                  data-size="small"
                  aria-label="Add a column"
                  aria-expanded={addingCheck}
                  onClick={() => {
                    // One popover at a time: "Add a column" closes a result's.
                    setOpened(null);
                    setAddingCheck((on) => !on);
                  }}
                >
                  <Icon name="plus" size={14} />
                </button>
                <AnimatePresence>
                  {addingCheck ? (
                    <AddCheck
                      key="add"
                      rows={shown}
                      actions={actions}
                      onClose={() => setAddingCheck(false)}
                    />
                  ) : null}
                </AnimatePresence>
              </span>
            </>
          ) : null}
          <span role="columnheader">Next</span>
        </div>
        {shown.map((row, index) => (
          <Row
            key={row.id}
            row={row}
            index={index}
            layout={layout}
            results={model.results}
            opened={opened}
            selected={selected.includes(row.id)}
            lift={liftOf(index)}
            cursor={cursor === row.id}
            stop={
              row.id ===
              (shown.some((one) => one.id === cursor) ? cursor : shown[0]?.id)
            }
            onCursor={() => setCursor(row.id)}
            onOpen={(next) => {
              // One popover at a time: a row's panel closes "Add a column".
              if (next) {
                setAddingCheck(false);
              }
              setOpened(next);
            }}
            onSelect={() =>
              setSelected((current) =>
                current.includes(row.id)
                  ? current.filter((id) => id !== row.id)
                  : [...current, row.id],
              )
            }
            actions={actions}
            you={model.you}
            capsule={layout === "tracks" ? null : capsuleFor(row)}
          />
        ))}
      </div>

      {shown.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>
            {model.rows.length === 0
              ? "No projects yet."
              : "Nothing by that name."}
          </p>
          {model.rows.length === 0 ? (
            <div className={styles["actions"]}>
              <Link href="/app/import" className={styles["primary"]}>
                Choose what shows
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className={styles["footnote"]}>
        {lanes ? null : (
          <span className={styles["hints"]} aria-hidden>
            <Key>↑</Key>
            <Key>↓</Key>move<Key>space</Key>select<Key>↵</Key>open<Key>s</Key>
            share
          </span>
        )}
        <button
          type="button"
          className={styles["wantsLine"]}
          onClick={() => setChanging(true)}
        >
          {model.sentence || "Set what you’re looking for"}
        </button>
        <button
          type="button"
          className={styles["wantsLine"]}
          role="switch"
          aria-checked={model.emails}
          title="An email when someone opens what you shared, passes it on, or asks you something"
          onClick={() => {
            const on = !model.emails;
            // Confirmed once it is saved, never before.
            actions.setEmails(on).then(
              () =>
                say({
                  text: on
                    ? "You’ll get an email when someone opens what you shared"
                    : "Email about your projects is off",
                }),
              () => say({ text: "Couldn’t change emails. Try again." }),
            );
          }}
        >
          · Emails {model.emails ? "on" : "off"}
        </button>
      </p>
    </>
  );
}
