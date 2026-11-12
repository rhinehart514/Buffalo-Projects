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
import styles from "./Instrument.module.css";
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
import { TracksView } from "./Tracks";
import type { ProfileActions } from "./useProfile";

import type { SharingLevel } from "@/projectImport/model";
import { WANT_WORDS, wantKindSchema, type WantKind } from "@/wants/contracts";

type Opened = {
  readonly row: string;
  /** A result opens as "result:<key>". */
  readonly part: "sharing" | "reply" | "send" | `result:${string}`;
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

function typingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (["INPUT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable)
  );
}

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
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className={styles["askInner"]}>
        <h2 className={styles["lead"]}>
          What do you want these to do for you?
        </h2>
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
                .then(() => {
                  say({ text: "Saved. It decides what shows up under Calls." });
                  onDone();
                })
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
  capsule,
  onOpen,
  onSelect,
  actions,
  you,
  known,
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
  /** Drawn under the last selected row: the capsule, or what it opened. */
  capsule: ReactNode;
  onOpen: (next: Opened) => void;
  onSelect: () => void;
  actions: ProfileActions;
  you: PersonRef;
  known: readonly PersonRef[];
}) {
  const mine = opened?.row === row.id ? opened.part : null;
  const toggle = (part: NonNullable<Opened>["part"]) =>
    onOpen(mine === part ? null : { row: row.id, part });
  const [fit] = row.fits;
  const more = row.people.length - FACES_SHOWN;
  const href = row.projectId ? projectPath(row) : "/app/people";
  return (
    <div
      className={styles["row"]}
      role="row"
      data-open={mine !== null}
      data-lift={lift}
      data-cursor={cursor ? "true" : undefined}
      style={nth(index)}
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
          <Link href={href} className={styles["name"]}>
            {row.name}
          </Link>
        ) : (
          <span className={styles["name"]}>{row.name}</span>
        )}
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
              aria-haspopup="menu"
              aria-expanded={mine === "sharing"}
              aria-label={`Sharing for ${row.name}: ${row.sharing.word}`}
              onClick={() => toggle("sharing")}
            >
              {row.sharing.level === "team" ? (
                <Icon name="lock" size={13} />
              ) : null}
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
              label={`${row.opensTotal} opens in twelve weeks`}
            />
          </div>
          <div className={styles["peopleCell"]} role="cell">
            {row.people.length > 0 ? (
              <Link
                href="/app/people"
                className={styles["faces"]}
                aria-label={`${row.people.length} people`}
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
              <span className={styles["faint"]}>
                {row.sharing.level && row.sharing.level !== "private"
                  ? "Not matched"
                  : "—"}
              </span>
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
              aria-expanded={mine === "reply"}
              onClick={() => toggle("reply")}
            >
              {row.next.text}
            </button>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
            <Key>↵</Key>
          </>
        ) : row.next.news || row.next.href ? (
          <>
            <Link
              href={row.next.href ?? href}
              className={styles["nextText"]}
              data-tone={row.next.news ? "yours" : undefined}
            >
              {row.next.text}
            </Link>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
          </>
        ) : row.next.text === "Send it to someone" ? (
          <button
            type="button"
            className={styles["nextText"]}
            aria-expanded={mine === "send"}
            onClick={() => toggle("send")}
          >
            {row.next.text}
          </button>
        ) : row.next.text ? (
          <>
            <span className={styles["nextText"]} data-tone={row.next.tone}>
              {row.next.text}
            </span>
            {row.next.meta ? (
              <span className={styles["mono"]}>
                {row.next.meta.toLowerCase()}
              </span>
            ) : null}
          </>
        ) : null}
      </div>
      <AnimatePresence>
        {mine === "reply" && row.next.question ? (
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
        ) : mine === "send" ? (
          <SendPanel
            key="send"
            rows={[row]}
            known={known}
            actions={actions}
            onClose={() => onOpen(null)}
          />
        ) : null}
      </AnimatePresence>
      {capsule}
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
  const search = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<Opened>(null);
  const [layout, setLayout] = useState<Layout>("tracks");
  const [addingCheck, setAddingCheck] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [find, setFind] = useState("");
  const [changing, setChanging] = useState(false);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState<string | null>(null);

  const needle = find.trim().toLowerCase();
  const shown = model.rows.filter(
    (row) =>
      !needle ||
      [
        row.name,
        ...row.people.map((person) => person.name),
        ...row.fits.flatMap((fit) => [fit.name, fit.from]),
      ].some((text) => text.toLowerCase().includes(needle)),
  );
  const pickable = shown.filter((row) => row.projectId);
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
      say({ text: "That didn’t save. Nothing changed." });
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
      say({
        text:
          links.length === 1
            ? `Link to ${picked[0]?.name ?? "it"} copied. ${opened.length > 0 ? "It’s now link only: anyone" : "Anyone"} you hand it to can open it.`
            : `${links.length} links copied${opened.length > 0 ? `. ${opened.length} ${opened.length === 1 ? "is" : "are"} now link only.` : ""}`,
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
    keys.current = { picked, shown, cursor, toAll, copyLinks, clear };
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const now = keys.current;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
        return;
      }
      if (event.key === "Escape") {
        setOpened(null);
        now.clear();
        setChanging(false);
        setAdding(false);
        setAddingCheck(false);
        setCursor(null);
        search.current?.blur();
        return;
      }
      if (typingIn(event.target) || event.metaKey || event.ctrlKey) {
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
  if (!model.connected && !model.rows.some((row) => row.owner)) {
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
  const fitting = model.readout.at(-1);

  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>Projects</h1>
          <p className={styles["readout"]}>
            {model.readout.map((item, index) => (
              <span key={index} style={{ display: "contents" }}>
                {index > 0 ? <span aria-hidden>·</span> : null}
                {item === fitting && item.tone === "yours" ? (
                  <Link href="/app/calls" data-tone="yours">
                    {item.text}
                  </Link>
                ) : (
                  <span>{item.text}</span>
                )}
              </span>
            ))}
          </p>
        </div>
        <div className={styles["tools"]}>
          <label className={styles["search"]}>
            <Icon name="search" />
            <input
              ref={search}
              type="search"
              placeholder="Find a project, person or opportunity"
              aria-label="Find a project, person or opportunity"
              value={find}
              onChange={(event) => setFind(event.target.value)}
            />
            <Key on="sunk">⌘K</Key>
          </label>
          <button
            type="button"
            className={`${styles["quiet"]} ${styles["newProject"]}`}
            aria-expanded={adding}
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

      <div className={styles["layoutBar"]}>
        <div className={styles["segmented"]} role="tablist" aria-label="Layout">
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
              role="tab"
              aria-selected={layout === value}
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
        {layout === "results" && model.results.length === 0 ? (
          <span className={styles["mono"]}>
            nothing has posted a result yet · + asks your agent to run a skill
          </span>
        ) : null}
      </div>
      {layout === "tracks" ? <TracksView model={model} rows={shown} /> : null}
      <div
        hidden={layout === "tracks"}
        className={`${styles["table"]} ${layout === "results" ? styles["resultsTable"] : ""}`}
        role="table"
        aria-label="Your projects"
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
            ? ["Project", "Shared"]
            : ["Project", "Shared", "Opens, last 12 weeks", "People", "Fits"]
          ).map((label) => (
            <span key={label} role="columnheader">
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
                  onClick={() => setAddingCheck((on) => !on)}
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
            onOpen={setOpened}
            onSelect={() =>
              setSelected((current) =>
                current.includes(row.id)
                  ? current.filter((id) => id !== row.id)
                  : [...current, row.id],
              )
            }
            actions={actions}
            you={model.you}
            known={model.people}
            capsule={
              <AnimatePresence>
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
                    layoutId="capsule"
                    className={styles["capsule"]}
                    role="toolbar"
                    aria-label="Selected projects"
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={FLOAT.transition}
                  >
                    <span>
                      <b>
                        <Count to={picked.length} />
                      </b>{" "}
                      selected
                    </span>
                    <button
                      type="button"
                      disabled={working !== null}
                      onClick={() => void copyLinks()}
                    >
                      {working === "Copying"
                        ? "Copying"
                        : picked.length > 1
                          ? "Copy links"
                          : "Copy link"}
                      <Key on="dark">c</Key>
                    </button>
                    <button type="button" onClick={() => setSending(true)}>
                      Send to someone
                      <Key on="dark">p</Key>
                    </button>
                    <button
                      type="button"
                      data-primary="true"
                      disabled={working !== null}
                      onClick={() =>
                        void toAll("team", "Sharing", "shared with the team")
                      }
                    >
                      {working === "Sharing" ? "Sharing" : "Share with team"}
                      <Key on="blue">↵</Key>
                    </button>
                    <button
                      type="button"
                      disabled={working !== null}
                      onClick={() =>
                        void toAll("private", "Making private", "private")
                      }
                    >
                      Make private
                      <Key on="dark">x</Key>
                    </button>
                    <button
                      type="button"
                      className={styles["escOnly"]}
                      aria-label="Clear the selection"
                      onClick={clear}
                    >
                      <Key on="dark">esc</Key>
                    </button>
                  </m.div>
                )}
              </AnimatePresence>
            }
          />
        ))}
      </div>

      {shown.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>
            {model.rows.length === 0
              ? "No project is on your table yet."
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
        <span className={styles["hints"]} aria-hidden>
          <Key>↑</Key>
          <Key>↓</Key>move<Key>space</Key>select<Key>↵</Key>open<Key>s</Key>
          share
        </span>
        <button
          type="button"
          className={styles["wantsLine"]}
          onClick={() => setChanging(true)}
        >
          {model.sentence.toLowerCase() || "say what you’re after"}
        </button>
        <button
          type="button"
          className={styles["wantsLine"]}
          style={{ marginLeft: 0 }}
          role="switch"
          aria-checked={model.emails}
          title="An email when someone opens what you shared, passes it on, or asks you something"
          onClick={() => {
            void actions.setEmails(!model.emails);
            say({
              text: model.emails
                ? "Email about your projects is off"
                : "You’ll get an email when someone opens what you shared",
            });
          }}
        >
          · email me {model.emails ? "on" : "off"}
        </button>
      </p>
    </>
  );
}
