"use client";

import { AnimatePresence, m } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { AddProject } from "./AddProject";
import { AnswerPanel } from "./AnswerPanel";
import { Away } from "./Away";
import { Bars } from "./Bars";
import chrome from "./chrome/Chrome.module.css";
import { ColumnHead } from "./chrome/ColumnHead";
import { DisplayMenu } from "./chrome/DisplayMenu";
import { KeysSheet } from "./chrome/KeysSheet";
import { SelectionBar } from "./chrome/SelectionBar";
import { EmptyLine } from "./EmptyLine";
import enter from "./Enter.module.css";
import { Find } from "./Find";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import { ListsView } from "./Lists";
import { buffaloDay } from "./listsModel";
import { plural } from "./modelShared";
import { onwardStep } from "./onwardStep";
import { pictureMorph, projectPath } from "./paths";
import { AddCheck, ResultCellView, ResultPanel } from "./Results";
import { useRovingStops } from "./roving";
import { SendPanel } from "./SendPanel";
import { SharingMenu } from "./SharingMenu";
import { StageCell } from "./StageParts";
import { BuffaloNow, Start } from "./Start";
import {
  broughtWords,
  type PersonRef,
  type ProjectRow,
  type TableModel,
} from "./tableModel";
import { TracksView, type TrackPart } from "./Tracks";
import type { ProfileActions } from "./useProfile";
import { useBoardVariant } from "./variants/variant";
import { useView, type View } from "./view";
import { ViewSwitch } from "./ViewSwitch";
import { WeekView } from "./Week";

import { say } from "@/components/patterns/Say/say";
import { useReturnFocus } from "@/components/patterns/useReturnFocus";
import { Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Check";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";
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

// HARNESS: only someone comparing board structures needs these.
const BoardVariants = dynamic(() =>
  import("./variants/BoardVariants").then((mod) => mod.BoardVariants),
);

/** Where this browser keeps the last layout someone picked. */
const LAYOUT_KEY = "bp:projects-layout";

/**
 * `?display=results` opens Projects laid out that way, so it can be linked.
 * Otherwise the layout last picked here, else Work: rows read at a glance,
 * where Tracks is mostly empty days until a project is opened or sent.
 */
function layoutFromAddress(): Layout {
  if (typeof window === "undefined") {
    return "work";
  }
  const asked = new URLSearchParams(window.location.search)
    .get("display")
    ?.toLowerCase();
  let kept: string | null = null;
  try {
    kept = window.localStorage.getItem(LAYOUT_KEY);
  } catch {
    kept = null;
  }
  return (
    LAYOUTS.find((layout) => layout === asked) ??
    LAYOUTS.find((layout) => layout === kept) ??
    "work"
  );
}

function keepLayout(layout: Layout): void {
  try {
    window.localStorage.setItem(LAYOUT_KEY, layout);
  } catch {
    // A private window keeps nothing; the next visit opens on Work.
  }
}

/** Where a row sits in a run of selected rows, which decides how its plate is cut. */
type Lift = "solo" | "first" | "middle" | "last";

const FACES_SHOWN = 2;

/** A row's place in line, which is how long it waits before it arrives. */
function nth(index: number): CSSProperties {
  // SAFETY: a custom property is a valid style key that React's type omits.
  return { "--i": index } as CSSProperties;
}

/**
 * What you're after. Asked on the plate above the table, never in place of
 * it: the projects are already there to look at while it is answered.
 */
function Wants({
  model,
  actions,
  onDone,
  focusIn = false,
}: {
  model: TableModel;
  actions: ProfileActions;
  onDone: () => void;
  /** Opened by a control: focus its first choice, and give focus back on close. */
  focusIn?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  useReturnFocus(panel);
  useEffect(() => {
    if (focusIn) {
      panel.current?.querySelector<HTMLElement>("button")?.focus();
    }
  }, [focusIn]);
  const [chosen, setChosen] = useState<readonly WantKind[]>(model.wants.wants);
  const [busy, setBusy] = useState(false);
  return (
    <m.section
      ref={panel}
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
          <Button
            variant="move"
            size="sm"
            working={busy ? "Saving" : undefined}
            disabled={chosen.length === 0}
            onClick={() => {
              setBusy(true);
              void actions
                .saveWants({ wants: [...chosen], terms: model.wants.terms })
                .then(
                  () => {
                    say({
                      text: "Saved. Calls now match this.",
                      irreversible: true,
                    });
                    onDone();
                  },
                  () =>
                    say({
                      text: "Couldn’t save what you’re looking for. Try again.",
                      keep: true,
                      irreversible: true,
                    }),
                )
                .finally(() => setBusy(false));
            }}
          >
            Save
          </Button>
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
  onSend,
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
  /** Send this one project: it is picked, and the send sheet opens. */
  onSend: () => void;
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
  // A layout change takes the focused row away; the cursor row has focus again.
  useEffect(() => {
    const lost =
      !document.activeElement || document.activeElement === document.body;
    if (cursor && lost) {
      self.current?.focus();
    }
  }, [layout, cursor]);
  // On Tracks this table is kept offstage: what is open belongs to the track,
  // so a second copy of it never opens here (two menus fight over focus).
  const mine =
    layout !== "tracks" && opened?.row === row.id ? opened.part : null;
  // One tab stop for the row; its controls join once it is focused or open.
  const roving = useRovingStops(self, mine !== null);
  const toggle = (part: NonNullable<Opened>["part"]) =>
    onOpen(mine === part ? null : { row: row.id, part });
  const [fit] = row.fits;
  const more = row.people.length - FACES_SHOWN;
  const opens = Boolean(row.projectId || row.coOwnerOf);
  const href = opens ? projectPath(row) : "/app?view=people";
  const onward = onwardStep(row);
  const brought = broughtWords(row);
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
        roving.onFocus(event);
        if (event.target.matches(":focus-visible")) {
          onCursor();
        }
      }}
      onBlur={roving.onBlur}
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
        {opens ? (
          <Link href={href} className={styles["name"]} title={row.name}>
            {row.name}
          </Link>
        ) : (
          <span className={styles["name"]} title={row.name}>
            {row.name}
          </span>
        )}
        {brought ? <span className={styles["label"]}>{brought}</span> : null}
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
                className={cn(styles["word"], styles["swap"])}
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
        ) : row.sharing.word ? (
          // The row for what is about no project says what it holds.
          <span className={styles["word"]} data-tone={row.sharing.tone}>
            {row.sharing.word}
          </span>
        ) : null}
      </div>
      <div className={styles["stageCell"]} role="cell">
        {row.product ? <StageCell product={row.product} /> : null}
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
            {/* A line needs a few weeks to say anything; until then, the count. */}
            {row.opens.filter((week) => week > 0).length >= 3 ? (
              <Bars
                weeks={row.opens}
                label={`${plural(row.opensTotal, "open", "opens", true)} in twelve weeks`}
              />
            ) : row.opensTotal > 0 ? (
              <span className={styles["opensCount"]}>
                {plural(row.opensTotal, "open", "opens", true)}
              </span>
            ) : row.projectId ? (
              <span className={styles["faint"]}>None yet</span>
            ) : null}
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
                  <span className={styles["label"]}>+{more}</span>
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
              data-tone="yours"
              title={row.next.text}
              aria-expanded={mine === "reply"}
              onClick={() => toggle("reply")}
            >
              {row.next.text}
            </button>
            {row.next.meta ? (
              <span className={styles["label"]} title={row.next.meta}>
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
              <span className={styles["label"]} title={row.next.meta}>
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
              <span className={styles["label"]} title={row.next.meta}>
                {row.next.meta}
              </span>
            ) : null}
          </>
        ) : onward ? (
          // Nothing is waiting: the row says what would move it a step on.
          <>
            {onward.send ? (
              <button
                type="button"
                className={styles["nextText"]}
                onClick={onSend}
              >
                {onward.text}
              </button>
            ) : (
              <Link href={href} className={styles["nextText"]}>
                {onward.text}
              </Link>
            )}
            {onward.meta ? (
              <span className={styles["label"]}>{onward.meta}</span>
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
            <AnswerPanel
              key="reply"
              question={row.next.question}
              text={row.next.text}
              onAnswer={actions.answer}
              onClose={() => onOpen(null)}
            />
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

const VIEW_TITLE: Record<View, string> = {
  week: "This week",
  projects: "Projects",
  people: "People",
  jobs: "Jobs",
};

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
  const router = useRouter();
  const [opened, setOpened] = useState<Opened>(null);
  const [layout, setLayout] = useState<Layout>(layoutFromAddress);
  useEffect(() => keepLayout(layout), [layout]);
  // Projects, or the same days by person or by call.
  const view = useView();
  // HARNESS: board variants replace the table while ?__variant= is set.
  const boardVariant = useBoardVariant();
  const lanes = view !== "projects" || boardVariant !== null;
  // The tab's title and focus follow the view, which changes without a page load.
  const heading = useRef<HTMLHeadingElement>(null);
  const shownView = useRef(view);
  useEffect(() => {
    document.title = `${VIEW_TITLE[view]} | Buffalo Projects`;
    if (shownView.current !== view) {
      shownView.current = view;
      heading.current?.focus({ preventScroll: true });
    }
  }, [view]);
  const [addingCheck, setAddingCheck] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [changing, setChanging] = useState(false);
  // /app?new=1 (where /app/projects/new and sign-in returns land) opens New project.
  const askedNew = useSearchParams().get("new") === "1";
  const [adding, setAdding] = useState(askedNew);
  const [working, setWorking] = useState<string | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);

  const shown = model.rows;
  const pickable = shown.filter((row) => row.projectId);
  // A column nobody has a value in isn't drawn (Work only; Results has its own).
  const noPeople =
    layout !== "results" && model.rows.every((row) => row.people.length === 0);
  const noFits =
    layout !== "results" && model.rows.every((row) => row.fits.length === 0);
  const chosen = new Set(selected);
  const picked = pickable.filter((row) => chosen.has(row.id));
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
        keep: true,
        irreversible: true,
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
      say({
        text: `${row.name} is suggested for This Week in Buffalo.`,
        irreversible: true,
      });
    } catch {
      say({
        text: "Couldn’t suggest it. Make it public first, then try again.",
        keep: true,
        irreversible: true,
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
        ...(widened.length > 0
          ? {
              undo: () => {
                for (const was of widened) {
                  if (was.id && was.level) {
                    actions.share(was.id, was.level, was.named).catch(() =>
                      say({
                        text: "Couldn’t restore who could see it. It stays as it is now.",
                        keep: true,
                        irreversible: true,
                      }),
                    );
                  }
                }
              },
            }
          : { irreversible: true as const }),
      });
    } catch {
      say({
        text: "The link couldn’t be copied.",
        keep: true,
        irreversible: true,
      });
    } finally {
      setWorking(null);
    }
  }

  // The key handler is bound once; it reaches this render's values through here.
  const keys = useRef({
    picked,
    shown,
    cursor,
    toAll,
    copyLinks,
    clear,
    table: !lanes,
  });
  useEffect(() => {
    // People and Calls have no rows to move over.
    keys.current = {
      picked,
      shown: lanes ? [] : shown,
      cursor,
      toAll,
      copyLinks,
      clear,
      table: !lanes,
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
      if (
        event.shiftKey &&
        (event.key === "ArrowDown" || event.key === "ArrowUp")
      ) {
        // Shift extends the selection from the row you are on to the next, or
        // takes the row you leave out when you turn back over a selected one.
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = now.shown[at + step];
        if (under && next) {
          const taking = now.picked.some((row) => row.id === next.id);
          const touched = (taking ? [under] : [under, next]).flatMap((row) =>
            row.projectId ? [row.id] : [],
          );
          setSelected((current) =>
            taking
              ? current.filter((id) => !touched.includes(id))
              : [...new Set([...current, ...touched])],
          );
          setCursor(next.id);
        }
      } else if (event.key === "ArrowDown" || event.key === "j") {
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
      } else if (event.key === "?") {
        event.preventDefault();
        setKeysOpen((now) => !now);
      } else if (event.key === "b" && !any && now.table) {
        event.preventDefault();
        // Display gave focus back after a click; this key is not a press of
        // it, so it must not light a keyboard ring on the button.
        const held = document.activeElement;
        if (
          held instanceof HTMLElement &&
          held.matches('[aria-keyshortcuts="b"]')
        ) {
          held.blur();
        }
        setOpened(null);
        setLayout(
          (current) =>
            LAYOUTS[(LAYOUTS.indexOf(current) + 1) % LAYOUTS.length] ?? "work",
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
  // Everyone else starts from what they're after, not from what they made.
  if (
    (view === "projects" || view === "week") &&
    !model.connected &&
    !model.rows.some((row) => row.owner)
  ) {
    return <Start model={model} actions={actions} />;
  }

  const all =
    pickable.length > 0 && picked.length === pickable.length
      ? "on"
      : picked.length > 0
        ? "some"
        : "off";
  // The row Tab lands on in the table: the cursor's, else the first.
  const stopId = shown.some((one) => one.id === cursor) ? cursor : shown[0]?.id;
  const lastLifted = [...shown].reverse().find((row) => chosen.has(row.id));
  const liftOf = (index: number): Lift | undefined => {
    const on = (at: number) => {
      const row = shown[at];
      return row !== undefined && chosen.has(row.id);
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

  // What the line under the title says: the projects' own readout, or how many
  // people and calls there are to look at.
  const waitingOnYou = model.people.filter((person) => person.question).length;
  const today = buffaloDay(model.nowMs);
  const roles = model.calls.filter((call) => call.kind === "job");
  const jobsFit = roles.filter((call) => call.apply).length;
  const jobsApplied = roles.length - jobsFit;
  const weekEnd = new Date(Date.parse(`${today}T12:00:00Z`) + 6 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const inWeek = model.calls.filter(
    (call) =>
      call.kind === "event" &&
      call.closes !== undefined &&
      call.closes >= today &&
      call.closes <= weekEnd,
  );
  const eventsThisWeek = inWeek.length;
  const goingThisWeek = inWeek.filter((call) => call.going).length;
  const readout: TableModel["readout"] =
    // Each view's line says what is in it and what is waiting, never a setting.
    view === "people"
      ? [
          {
            text:
              model.people.length > 0
                ? plural(model.people.length, "person", "people", true)
                : "Who's hosting in Buffalo soon",
            tone: "quiet",
          },
          ...(waitingOnYou > 0
            ? [
                {
                  text: `${waitingOnYou} waiting on you`,
                  tone: "yours" as const,
                },
              ]
            : []),
        ]
      : view === "week"
        ? [
            ...(waitingOnYou > 0
              ? [
                  {
                    text: `${waitingOnYou} waiting on you`,
                    tone: "yours" as const,
                  },
                ]
              : [{ text: "Nothing waiting on you", tone: "quiet" as const }]),
            {
              text: `${eventsThisWeek} events this week`,
              tone: "quiet" as const,
            },
            ...(goingThisWeek > 0
              ? [{ text: `going to ${goingThisWeek}`, tone: "quiet" as const }]
              : []),
          ]
        : view === "jobs"
          ? [
              jobsFit > 0
                ? {
                    text: `${jobsFit} ${jobsFit === 1 ? "fits" : "fit"} your projects`,
                    tone: "yours" as const,
                  }
                : {
                    text: "Roles in Buffalo, newest first",
                    tone: "quiet" as const,
                  },
              ...(jobsApplied > 0
                ? [
                    {
                      text: `applied to ${jobsApplied}`,
                      tone: "quiet" as const,
                    },
                  ]
                : []),
            ]
          : model.readout;
  // The send panel hangs under the last lifted row; the selection bar itself
  // floats at the foot of the window, so it is drawn once, below.
  const capsuleFor = (row: ProjectRow): ReactNode => (
    <AnimatePresence initial={false}>
      {row === lastLifted && sending ? (
        <SendPanel
          key="send-all"
          rows={picked}
          known={model.people}
          actions={actions}
          onClose={() => setSending(false)}
        />
      ) : null}
    </AnimatePresence>
  );

  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 ref={heading} tabIndex={-1} className={styles["title"]}>
            {VIEW_TITLE[view]}
          </h1>
          {/* One line under every title, so the title never moves. */}
          <p className={styles["readout"]}>
            {readout.map((item, index) => (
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
            {/* What you're after, once said; until then the plate below asks.
                Emails about your projects are in Settings › Alerts. */}
            {lanes || model.askWants || changing || !model.sentence ? null : (
              <>
                <span aria-hidden>·</span>
                <button type="button" onClick={() => setChanging(true)}>
                  {model.sentence.replace(/\.$/, "")}
                </button>
              </>
            )}
          </p>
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
          {view === "people" || view === "jobs" ? null : (
            <button
              type="button"
              className={cn(
                styles["primary"],
                styles["newProject"],
                chrome["hinted"],
              )}
              style={{ "--hint-gap": "8px" } as CSSProperties}
              aria-expanded={adding}
              aria-keyshortcuts="n"
              title="New project (n)"
              data-new-project=""
              onClick={() => setAdding((open) => !open)}
            >
              <Icon name="plus" />
              New project
              <span className={chrome["hint"]}>
                <Key>n</Key>
              </span>
            </button>
          )}
          <AnimatePresence>
            {adding ? (
              <AddProject
                key="add"
                actions={actions}
                rows={model.rows}
                onClose={() => setAdding(false)}
              />
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {(model.askWants && view === "week") || changing ? (
          <Wants
            key="wants"
            model={model}
            actions={actions}
            onDone={() => setChanging(false)}
            focusIn={changing}
          />
        ) : null}
      </AnimatePresence>

      <Away events={model.away} nowMs={model.nowMs} />

      <div className={styles["layoutBar"]}>
        <ViewSwitch view={view} />
        {lanes ? null : (
          <DisplayMenu
            layout={layout}
            onChange={(next) => {
              setOpened(null);
              setLayout(next);
            }}
          />
        )}
      </div>
      {!lanes && layout === "results" && model.results.length === 0 ? (
        <p className={styles["mono"]}>
          Nothing checked yet. Press + and your agent checks every project for
          one thing.
        </p>
      ) : null}
      {view === "week" ? <WeekView model={model} actions={actions} /> : null}
      {view === "projects" && boardVariant ? (
        <BoardVariants rows={model.rows} active={boardVariant} />
      ) : null}
      {view === "people" || view === "jobs" ? (
        <ListsView key={view} view={view} model={model} actions={actions} />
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
        className={cn(
          styles["table"],
          layout === "tracks" || lanes ? "" : enter["view"],
          layout === "results" ? styles["resultsTable"] : "",
        )}
        role="table"
        aria-label="Your projects"
        data-empty-people={noPeople ? "" : undefined}
        data-empty-results={
          layout === "results" && model.results.length === 0 ? "" : undefined
        }
        data-empty-fits={noFits ? "" : undefined}
        data-empty-opens={
          noPeople && noFits && shown.every((row) => row.opensTotal === 0)
            ? ""
            : undefined
        }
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
            ? ["Project", "Who can see", "Stage"]
            : ["Project", "Who can see", "Stage", "Opens", "People", "Fits"]
          ).map((label) => (
            <span
              key={label}
              role="columnheader"
              className={
                label === "Opens"
                  ? styles["opensHead"]
                  : label === "People"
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
                  {column.connection ? (
                    <ColumnHead column={column} />
                  ) : (
                    <>
                      <span>{column.label}</span>
                      <span className={styles["mono"]}>
                        {column.by}
                        {column.unchecked ? " · unchecked" : ""}
                      </span>
                    </>
                  )}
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
            selected={chosen.has(row.id)}
            lift={liftOf(index)}
            cursor={cursor === row.id}
            stop={row.id === stopId}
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
            onSend={() => {
              setSelected([row.id]);
              setSending(true);
            }}
            actions={actions}
            you={model.you}
            capsule={layout === "tracks" ? null : capsuleFor(row)}
          />
        ))}
      </div>

      {shown.length === 0 && !lanes ? (
        model.rows.length === 0 ? (
          <EmptyLine
            text="No projects yet."
            action="Paste a link to add one"
            hint="n"
            onAct={() => setAdding(true)}
          />
        ) : (
          <EmptyLine text="Nothing by that name." />
        )
      ) : null}

      <div className={styles["footnote"]}>
        <KeysSheet open={keysOpen} onOpenChange={setKeysOpen} list={!lanes} />
      </div>

      {/* A short table leaves the page to Buffalo: what is coming up and the
          newest roles, across the room the rows don't need. */}
      {!lanes && view === "projects" && model.rows.length < 6 ? (
        <div className={styles["belowTable"]}>
          <BuffaloNow
            calls={model.calls}
            want={model.wants.wants[0] ?? null}
            across
          />
        </div>
      ) : null}

      <AnimatePresence>
        {picked.length > 0 && !sending && !lanes ? (
          <SelectionBar
            key="selection"
            count={picked.length}
            busy={working}
            // Suggesting for This Week is off: nothing reads a suggestion yet.
            thisWeek={null}
            onCopy={() => void copyLinks()}
            onSend={() => setSending(true)}
            onShare={() =>
              void toAll("team", "Sharing", "shared with the team")
            }
            onPrivate={() => void toAll("private", "Making private", "private")}
            onThisWeek={() => void toThisWeek()}
            onClear={clear}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
