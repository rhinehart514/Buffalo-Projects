"use client";

import { commitAgentSchema } from "@buffalo/schema";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type Ref,
  type ReactNode,
} from "react";

import {
  CrosshairProvider,
  MeasureCell,
  measureViews,
  ProjectSeal,
} from "./charts";
import { Lead } from "./Lead";
import {
  LEAD_KEYS,
  MeasureFigure,
  ProjectLadder,
  ProjectTimeline,
  REST_KEYS,
  SOURCES_HREF,
} from "./MeasuresOpen";
import styles from "./ProjectsTable.module.css";
import { Queue, QueueList } from "./Queue";
import {
  arrangeRows,
  changedKeys,
  foldLabel,
  sinceWord,
  type RowView,
} from "./rows";
import { FORMULAS } from "./words";

import { Link } from "@/components/common/Link";
import { isTyping, useClockKeys } from "@/components/patterns/Chart";
import {
  AgentPresence,
  BrandMark,
  ChartCell,
  ChartFold,
  ChartRow,
  ChartRowSpan,
  ChartTable,
  EmptySlot,
  EvidenceBody,
  FigureGrid,
  RowHead,
  SinceMark,
  SourceStamp,
  StageGlyph,
  StageWord,
} from "@/components/patterns/Instrument";
import { Panel } from "@/components/patterns/Panel";
import { Peek, PeekAction, PeekNote } from "@/components/patterns/Peek";
import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  agentMark,
  FILLS_PROJECT,
  kindMarks,
  markWords,
} from "@/profile/marks";
import { whoseWords } from "@/profile/projects/frame";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { SharingChip } from "@/profile/public/record/Share";
import { PRESENCE_MINUTES } from "@/projectRecord/glance";
import { nextActionOf, type QueueItem } from "@/projectRecord/queue";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The signed-in home's body (12/14, the Instrument frame): a lead row of
 * four figures across every project, then one row per project where every
 * column is a chart of our own measures, one crosshair through all of them.
 * A row opens Peek beside the table. Built from components/patterns/
 * Instrument and Chart; nothing here is drawn by hand.
 */

const PHONE = "(max-width: 639px)";
const ROW_CHART = 28;

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True under 768px, where a chart table becomes a list. */
export function usePhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

/**
 * A plain click on a project's name opens it in Peek; a click that asks for
 * a new tab or window still goes to its page.
 */
export function peekInstead(event: MouseEvent, open: () => void) {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  ) {
    return;
  }
  event.preventDefault();
  open();
}

export type Readings =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly value: Readonly<Record<string, ProjectReadings>>;
    };

const NONE: Readonly<Record<string, ProjectReadings>> = {};

/**
 * The table's columns, in measureViews' order, each with what its number
 * counts (12/16). Sessions and When answer no decision at a glance: they
 * stay in Peek and on the project's page.
 */
const COLUMNS = (
  [
    ["health", "of 100"],
    ["days", "of the last 28"],
    ["pace", "vs. usual"],
    ["happened", "days of 28"],
    ["agents", "of saved work"],
    ["quiet", "days ago"],
  ] as const
).map(([key, unit]) => ({ key, label: FORMULAS[key].name, unit }));
const COLUMN_KEYS: ReadonlySet<string> = new Set(
  COLUMNS.map((column) => column.key),
);

/** What every measured project's stamp says: whose word, read when. */
export function stampOf(
  read: Readonly<Record<string, ProjectReadings>>,
): { from: string; checkedAt: string | null } | null {
  const all = Object.values(read).filter((r) => r.connected.length);
  if (!all.length) {
    return null;
  }
  return {
    from: markWords(kindMarks(all.flatMap((r) => r.connected))),
    checkedAt:
      all
        .map((r) => r.checkedAt)
        .filter((at): at is string => at !== null)
        .sort()
        .at(-1) ?? null,
  };
}

/** A project's row in the table or the phone list. */
function rowOf(projectId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-row="${projectId.replace(/["\\]/gu, "\\$&")}"]`,
  );
}

/** Focus a project's row: the link on its name. */
function focusRow(projectId: string) {
  rowOf(projectId)?.querySelector<HTMLElement>("a")?.focus();
}

/**
 * Change the address for Peek without the page's crossfade: the App Router
 * treats any history change as a move between pages, and its root
 * transition would fade the whole screen over Peek's own motion.
 */
function addressOnly(change: () => void) {
  const root = document.documentElement;
  root.setAttribute("data-peek-address", "");
  change();
  window.setTimeout(() => root.removeAttribute("data-peek-address"), 400);
}

/** A motion token's value, read from foundations.css. */
function token(name: string): string {
  return window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

/**
 * Peek grows out of the row it opened from: it starts as that row's band,
 * in the selected row's tint, and opens to its full height, its contents
 * coming in as it lands. Opened from elsewhere, or under reduced motion, it fades.
 */
function useGrowFrom(
  panel: { readonly current: HTMLElement | null },
  inside: { readonly current: HTMLElement | null },
  from: DOMRect | null,
) {
  const start = useRef(from);
  useLayoutEffect(() => {
    const node = panel.current;
    // jsdom has no Web Animations.
    if (!node || !("animate" in node)) {
      return undefined;
    }
    const duration = Number.parseFloat(token("--duration-settle")) || 220;
    const easing = token("--ease-out") || "ease-out";
    const rect = start.current;
    if (
      !rect ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const fade = node.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration,
        easing,
      });
      return () => fade.cancel();
    }
    const box = node.getBoundingClientRect();
    const height = Math.min(rect.height, box.height);
    const top = Math.min(Math.max(rect.top - box.top, 0), box.height - height);
    const bottom = Math.max(0, box.height - top - height);
    const round = window.getComputedStyle(node).borderTopLeftRadius || "0px";
    // The selected row's tint, made opaque so nothing shows through.
    const live = token("--color-live") || "transparent";
    const card = token("--color-card") || "white";
    const grow = node.animate(
      [
        {
          clipPath: `inset(${top}px 0px ${bottom}px 0px round 0px)`,
          backgroundColor: `color-mix(in oklab, ${live} 8%, ${card})`,
        },
        {
          clipPath: `inset(0px 0px 0px 0px round ${round})`,
          backgroundColor: card,
        },
      ],
      // A drawer entering: --duration-settle with --ease-settle.
      { duration, easing: token("--ease-settle") || easing },
    );
    const come = inside.current?.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }],
      { duration, easing: "linear" },
    );
    return () => {
      grow.cancel();
      come?.cancel();
    };
  }, [panel, inside]);
}

/** What a page outside the table may ask it to do. */
export interface TableHandle {
  /** Open this project in Peek. */
  readonly peek: (projectId: string) => void;
}

export function ProjectsTable({
  projects,
  readings,
  onRetry,
  view = ALL,
  since = null,
  onAdd,
  onDelete,
  handle,
  narrowed,
  uid = null,
  queue = null,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  /** Who is signed in: snoozes are kept per person, in this browser. */
  uid?: string | null;
  /** The action queue across every project; null while it reads. */
  queue?: readonly QueueItem[] | null;
  /** Says how the rows are narrowed, with the way back; under the lead row. */
  narrowed?: ReactNode;
  /** What the command field narrowed the rows to. */
  view?: RowView;
  /** When the person last looked: what arrived after it rises, marked. */
  since?: string | null;
  /** A pressed: open Add project. */
  onAdd?: () => void;
  /** Delete pressed in Peek: the page deletes it, with Undo. */
  onDelete?: (item: YourProject) => void;
  handle?: Ref<TableHandle>;
}) {
  return (
    <CrosshairProvider>
      <Table
        projects={projects}
        readings={readings}
        onRetry={onRetry}
        view={view}
        since={since}
        onAdd={onAdd}
        onDelete={onDelete}
        handle={handle}
        narrowed={narrowed}
        uid={uid}
        queue={queue}
      />
    </CrosshairProvider>
  );
}

const ALL: RowView = { kind: "all" };

function Table({
  projects,
  readings,
  onRetry,
  view,
  since,
  onAdd,
  onDelete,
  handle,
  narrowed,
  uid,
  queue,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  uid: string | null;
  queue: readonly QueueItem[] | null;
  narrowed?: ReactNode;
  view: RowView;
  since: string | null;
  onAdd?: (() => void) | undefined;
  onDelete?: ((item: YourProject) => void) | undefined;
  handle?: Ref<TableHandle> | undefined;
}) {
  const phone = usePhone();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const pushed = useRef(false);
  const home = useRef<string | null>(null);
  const read: Readonly<Record<string, ProjectReadings>> =
    readings.status === "ready" ? readings.value : NONE;
  const loading = readings.status === "loading";
  useClockKeys(!phone);

  // Which project Peek has open, read by show without waiting a render.
  const openRef = useRef<string | null>(null);
  // The row Peek opened from: it grows out of that row's band.
  const from = useRef<DOMRect | null>(null);
  const show = useCallback((item: YourProject) => {
    home.current ??= window.location.pathname + window.location.search;
    const walking = openRef.current !== null;
    if (!walking) {
      from.current = rowOf(item.project.id)?.getBoundingClientRect() ?? null;
    }
    openRef.current = item.project.id;
    setOpen(item.project.id);
    setActive(item.project.id);
    // One history entry for the whole visit: walking replaces it, so Back
    // (or Esc) lands on Your projects, not on the project before.
    addressOnly(() => {
      if (window.location.pathname !== item.project.path) {
        if (walking && pushed.current) {
          window.history.replaceState(null, "", item.project.path);
        } else {
          window.history.pushState(null, "", item.project.path);
          pushed.current = true;
        }
      } else {
        window.history.replaceState(null, "", item.project.path);
      }
    });
  }, []);
  /** Close Peek; focus goes back to the open project's row. */
  const close = useCallback((focus: string | null = openRef.current) => {
    addressOnly(() => {
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      } else if (home.current) {
        window.history.replaceState(null, "", home.current);
      }
    });
    openRef.current = null;
    setOpen(null);
    if (focus) {
      window.requestAnimationFrame(() => focusRow(focus));
    }
  }, []);
  useImperativeHandle(
    handle,
    () => ({
      peek: (projectId: string) => {
        const item = projects.find((p) => p.project.id === projectId);
        if (item) {
          show(item);
        }
      },
    }),
    [projects, show],
  );
  // Back and forward keep Peek and the address in step: the project at the
  // address opens, anything else closes Peek (as usePeek in Grid does).
  useEffect(() => {
    const onPop = () => {
      const item = projects.find(
        (candidate) => candidate.project.path === window.location.pathname,
      );
      pushed.current = Boolean(item);
      openRef.current = item ? item.project.id : null;
      setOpen(openRef.current);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [projects]);

  const arranged = useMemo(
    () =>
      arrangeRows(
        projects.map((item) => ({
          id: item.project.id,
          name: item.project.name,
          item,
        })),
        read,
        view,
      ),
    [projects, read, view],
  );
  const folded = arranged.folded.map((row) => row.item);
  const shown = arranged.shown.map((row) => row.item);
  const order = useMemo(
    () => [...shown, ...(unfolded ? folded : [])],
    [shown, folded, unfolded],
  );

  // J and K move the keyboard's row, Space opens it in Peek, Enter opens
  // its page, A adds a project. Peek follows the row while it is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        // Peek is a dialog, but its keys are the table's: they walk it.
        (isTyping(event.target) &&
          !(
            event.target instanceof HTMLElement &&
            event.target.closest("[data-project-peek]")
          )) ||
        (event.target instanceof HTMLElement &&
          event.target.closest("a, button") &&
          (event.key === " " || event.key === "Enter"))
      ) {
        return;
      }
      const at = order.findIndex((item) => item.project.id === active);
      const key = event.key.toLowerCase();
      // While Peek is open, the arrows walk it too, as J and K do.
      const down = key === "j" || (open !== null && key === "arrowdown");
      const up = key === "k" || (open !== null && key === "arrowup");
      if (open && event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (down || up) {
        event.preventDefault();
        const next =
          order[
            at === -1
              ? 0
              : Math.min(order.length - 1, Math.max(0, at + (down ? 1 : -1)))
          ];
        if (next) {
          setActive(next.project.id);
          if (open) {
            show(next);
          }
        }
      } else if (event.key === " " && at !== -1) {
        event.preventDefault();
        if (open === order[at]!.project.id) {
          close();
        } else {
          show(order[at]!);
        }
      } else if (event.key === "Enter" && at !== -1) {
        event.preventDefault();
        router.push(order[at]!.project.path);
      } else if (key === "a" && onAdd) {
        event.preventDefault();
        onAdd();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [order, active, open, show, close, router, onAdd]);

  const now = new Date();
  const opened = projects.find((item) => item.project.id === open) ?? null;
  const markOf = (r: ProjectReadings | undefined) =>
    since && r?.arrived ? sinceWord(r.arrived.since, now) : null;

  const foldStrips = folded.map((item) => {
    const r = read[item.project.id];
    return r ? (
      <ProjectSeal
        key={item.project.id}
        r={r}
        name={item.project.name}
        size={24}
      />
    ) : null;
  });

  return (
    <>
      <Queue
        uid={uid}
        items={queue}
        onPeek={(projectId) => {
          const item = projects.find((p) => p.project.id === projectId);
          if (item) {
            show(item);
          }
        }}
      />
      {/* Figures across projects say nothing the one row doesn't. */}
      {projects.length > 1 ? (
        <Lead projects={projects} readings={readings} />
      ) : null}
      {narrowed ? <p className={styles["note"]}>{narrowed}</p> : null}
      {readings.status === "failed" ? (
        <p className={styles["note"]} role="status">
          Your measures didn’t load.{" "}
          <Button variant="link" size="xs" onClick={onRetry}>
            Try again
          </Button>
        </p>
      ) : null}
      {view.kind !== "all" && !shown.length ? (
        <p className={styles["note"]} role="status">
          No project matches.
        </p>
      ) : null}
      {phone ? (
        <ul className={styles["phoneRows"]} aria-label="Your projects">
          {shown.map((item) => (
            <PhoneRow
              key={item.project.id}
              item={item}
              r={read[item.project.id]}
              loading={loading}
              mark={markOf(read[item.project.id])}
              next={queue ? nextActionOf(item.project.id, queue) : null}
              onOpen={() => show(item)}
            />
          ))}
          {folded.length ? (
            <li className={styles["phoneFold"]}>
              <Button
                variant="ghost"
                size="lg"
                className={styles["phoneFoldButton"]}
                aria-expanded={unfolded}
                onClick={() => setUnfolded(!unfolded)}
              >
                {foldLabel(arranged.folded, read)}
              </Button>
              {unfolded ? null : (
                <div className={styles["phoneFoldStrips"]} aria-hidden="true">
                  {foldStrips}
                </div>
              )}
            </li>
          ) : null}
          {unfolded
            ? folded.map((item) => (
                <PhoneRow
                  key={item.project.id}
                  item={item}
                  r={read[item.project.id]}
                  loading={loading}
                  mark={null}
                  onOpen={() => show(item)}
                />
              ))
            : null}
        </ul>
      ) : (
        <ChartTable
          caption="Your projects over twelve weeks, from what each is connected to"
          head="Project"
          columns={COLUMNS}
        >
          {shown.map((item, index) => (
            <Row
              key={item.project.id}
              index={index}
              item={item}
              r={read[item.project.id]}
              loading={loading}
              mark={markOf(read[item.project.id])}
              next={queue ? nextActionOf(item.project.id, queue) : null}
              selected={item.project.id === open}
              active={item.project.id === active}
              onOpen={() => show(item)}
            />
          ))}
          {folded.length ? (
            <ChartFold
              label={foldLabel(arranged.folded, read)}
              span={COLUMNS.length}
              open={unfolded}
              onToggle={() => setUnfolded(!unfolded)}
              strips={foldStrips}
            />
          ) : null}
          {unfolded
            ? folded.map((item) => (
                <Row
                  key={item.project.id}
                  item={item}
                  r={read[item.project.id]}
                  loading={loading}
                  mark={null}
                  selected={item.project.id === open}
                  active={item.project.id === active}
                  onOpen={() => show(item)}
                />
              ))
            : null}
        </ChartTable>
      )}
      {opened ? (
        <ProjectPeek
          item={opened}
          r={read[opened.project.id]}
          items={(queue ?? []).filter((q) => q.projectId === opened.project.id)}
          phone={phone}
          from={from.current}
          onClose={() => close()}
          onDelete={
            onDelete && opened.role === "owner"
              ? () => {
                  // Focus lands on the row that takes its place.
                  const at = order.findIndex(
                    (item) => item.project.id === opened.project.id,
                  );
                  const next = order[at + 1] ?? order[at - 1] ?? null;
                  close(next?.project.id ?? null);
                  setActive(next?.project.id ?? null);
                  onDelete(opened);
                }
              : undefined
          }
        />
      ) : null}
    </>
  );
}

/** One project's row: its head, then a chart per measure. */
function Row({
  item,
  index,
  r,
  loading,
  mark,
  next = null,
  selected,
  active,
  onOpen,
}: {
  item: YourProject;
  index?: number;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  /** Its next action: its first item in the queue. */
  next?: QueueItem | null;
  selected: boolean;
  active: boolean;
  onOpen: () => void;
}) {
  const changed = changedKeys(r);
  return (
    <ChartRow
      rowId={item.project.id}
      index={index}
      quiet={Boolean(r?.quiet)}
      selected={selected}
      active={active}
      arrived={Boolean(mark)}
      onOpen={onOpen}
      head={
        <ProjectHead
          item={item}
          r={r}
          mark={mark}
          next={next}
          onOpen={onOpen}
          link
        />
      }
    >
      {loading && !r ? (
        COLUMNS.map((column) => (
          <td key={column.key}>
            <Skeleton variant="text" />
          </td>
        ))
      ) : r && r.connected.length ? (
        <MeasuredCells item={item} r={r} changed={changed} />
      ) : (
        <ChartRowSpan span={COLUMNS.length}>
          <RowNote words={NOTHING_CONNECTED} owned={item.role === "owner"} />
        </ChartRowSpan>
      )}
    </ChartRow>
  );
}

/** A project with no source yet: said once across its row. */
const NOTHING_CONNECTED =
  "Nothing connected yet. Its repo, site, Stripe or Plausible shows how it’s going.";
/** Connected, but nothing it has counts work (a site only answers whether it is up). */
const NOTHING_COUNTS =
  "Its site is checked. Nothing counts work yet: its repo, deploys or orders would.";

/**
 * One muted line and the one move, spanning the cells it stands for. Only
 * its owner connects a source, so a teammate's project keeps the line alone.
 */
function RowNote({ words, owned }: { words: string; owned: boolean }) {
  return (
    <div className={styles["rowNote"]}>
      <span>{words}</span>
      {owned ? (
        <ButtonLink
          href={SOURCES_HREF}
          render={<Link href={SOURCES_HREF} />}
          variant="secondary"
          size="xs"
        >
          Connect a source
        </ButtonLink>
      ) : null}
    </div>
  );
}

/**
 * A measured row's cells. When nothing but Health has a value, the rest is
 * one line across them; otherwise a measure its sources can't report is a
 * dash, and its tooltip-free name says which source would fill it.
 */
function MeasuredCells({
  item,
  r,
  changed,
}: {
  item: YourProject;
  r: ProjectReadings;
  changed: ReadonlySet<string>;
}) {
  const views = measureViews(r).filter((view) => COLUMN_KEYS.has(view.key));
  const rest = views.filter((view) => view.key !== "health");
  const nothing = rest.every((view) => view.empty);
  const cell = (view: (typeof views)[number]) =>
    view.empty ? (
      <td key={view.key} className={styles["dash"]}>
        <span aria-hidden>–</span>
        <span className="sr-only">{view.emptyWords ?? "No source yet"}</span>
      </td>
    ) : (
      <ChartCell
        // A new value remounts the cell, so its outline draws again.
        key={`${view.key}:${view.value}`}
        value={view.value}
        tone={view.tone}
        changed={changed.has(view.key)}
        side
        evidence={{
          label: view.evidence.label,
          body: (
            <EvidenceBody
              head={view.evidence.head}
              records={view.evidence.records}
            />
          ),
        }}
      >
        {view.chart(ROW_CHART, item.project.name)}
      </ChartCell>
    );
  if (!nothing) {
    return <>{views.map(cell)}</>;
  }
  return (
    <>
      {views.filter((view) => view.key === "health").map(cell)}
      <ChartRowSpan span={rest.length}>
        <RowNote words={NOTHING_COUNTS} owned={item.role === "owner"} />
      </ChartRowSpan>
    </>
  );
}

/** The agent on it now, while its focus is under thirty minutes old. */
function presenceOf(r: ProjectReadings | undefined) {
  const p = r?.presence;
  if (!p || Date.now() - Date.parse(p.at) > PRESENCE_MINUTES * 60_000) {
    return null;
  }
  const family = commitAgentSchema.safeParse(p.agent).data;
  const mark = family
    ? agentMark(family)
    : { name: "agent" as const, label: p.label };
  return (
    <AgentPresence name={mark.name} label={family ?? p.label} focus={p.focus} />
  );
}

/**
 * A project's Stage glyph, its name and the marks of what feeds it. Its seal
 * is the Health cell's, so a row carries one circle.
 */
function ProjectHead({
  item,
  r,
  mark,
  next = null,
  onOpen,
  link = false,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  mark?: string | null;
  next?: QueueItem | null;
  onOpen?: () => void;
  link?: boolean;
}) {
  const whose = whoseWords(item, true);
  const name = link ? (
    <Link
      href={item.project.path}
      className={styles["open"]}
      onClick={(event) => {
        event.stopPropagation();
        if (onOpen) {
          peekInstead(event, onOpen);
        }
      }}
    >
      {item.project.name}
    </Link>
  ) : (
    item.project.name
  );
  return (
    <RowHead
      glyph={<StageGlyph stage={item.project.stage} />}
      name={name}
      note={
        <span className={styles["headNote"]}>
          <StageWord stage={item.project.stage} />
          {whose ? <span className={styles["headWhose"]}>{whose}</span> : null}
          {next ? (
            <span
              className={styles["headNext"]}
              data-you={next.holder.kind === "you" ? "" : undefined}
            >
              {next.fact}
            </span>
          ) : null}
          {mark ? <SinceMark since={mark} /> : null}
          {link ? (
            <SharingChip
              projectId={item.project.id}
              name={item.project.name}
              onlyShared
            />
          ) : null}
        </span>
      }
      presence={presenceOf(r)}
      marks={
        r && r.connected.length
          ? kindMarks(r.connected).map((m) => (
              <BrandMark
                key={m.name}
                name={m.name}
                label={`From ${m.label}`}
                size={12}
              />
            ))
          : null
      }
    />
  );
}

/** The measures a phone row keeps: four, compact, the rest in Peek. */
const PHONE_KEYS = new Set(["health", "days", "happened", "quiet"]);

/** A phone's row: the head (opens Peek), then four compact charts. */
function PhoneRow({
  item,
  r,
  loading,
  mark,
  next = null,
  onOpen,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  next?: QueueItem | null;
  onOpen: () => void;
}) {
  const changed = changedKeys(r);
  return (
    <li data-row={item.project.id} data-quiet={r?.quiet ? "" : undefined}>
      <Link
        href={item.project.path}
        className={styles["phoneOpen"]}
        onClick={(event) => peekInstead(event, onOpen)}
      >
        <ProjectHead item={item} r={r} mark={mark} next={next} />
      </Link>
      {loading && !r ? (
        <Skeleton variant="block" />
      ) : !r || !r.connected.length ? (
        <RowNote words={NOTHING_CONNECTED} owned={item.role === "owner"} />
      ) : measureViews(r).every(
          (view) => view.key === "health" || view.empty,
        ) ? (
        <RowNote words={NOTHING_COUNTS} owned={item.role === "owner"} />
      ) : (
        <div className={styles["phoneCharts"]}>
          {measureViews(r)
            .filter((view) => PHONE_KEYS.has(view.key))
            .map((view) => (
              <MeasureCell
                key={`${view.key}:${view.value}`}
                view={view}
                height={24}
                title={item.project.name}
                named
                compact
                changed={changed.has(view.key)}
              />
            ))}
        </div>
      )}
    </li>
  );
}

/* ---------- Peek ---------- */

function ProjectPeek({
  item,
  r,
  phone,
  from,
  onClose,
  onDelete,
  items,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  /** This project's items in the action queue, in its order. */
  items: readonly QueueItem[];
  phone: boolean;
  /** The row it opened from. */
  from: DOMRect | null;
  onClose: () => void;
  onDelete?: (() => void) | undefined;
}) {
  const panel = useRef<HTMLElement | null>(null);
  const inside = useRef<HTMLDivElement | null>(null);
  const scroll = useRef<HTMLDivElement | null>(null);
  useGrowFrom(panel, inside, phone ? null : from);
  // Walking to another project starts it at its top.
  useEffect(() => {
    if (scroll.current) {
      scroll.current.scrollTop = 0;
    }
  }, [item.project.id]);
  const remove = onDelete ? (
    <Button variant="ghost" size="xs" onClick={onDelete}>
      Delete project
    </Button>
  ) : null;
  const stamp = r ? stampOf({ [item.project.id]: r }) : null;
  const whose = whoseWords(item);
  const body = (
    <Peek
      title={item.project.name}
      subtitle={
        whose || item.project.description ? (
          <>
            {whose ? (
              <span className={styles["peekWhose"]}>{whose}</span>
            ) : null}
            {item.project.description || null}
          </>
        ) : undefined
      }
      action={
        <PeekAction>
          <ButtonLink
            href={item.project.path}
            render={<Link href={item.project.path} />}
            size="sm"
          >
            Open the project
          </ButtonLink>
        </PeekAction>
      }
    >
      {items.length ? (
        <section aria-label="Needs you here">
          <QueueList items={items} />
        </section>
      ) : null}
      <ProjectLadder stage={item.project.stage} r={r} compact />
      {stamp ? <SourceStamp {...stamp} /> : null}
      {r && r.connected.length ? (
        <>
          <FigureGrid label="Measures" columns={2}>
            {measureViews(r)
              .filter((view) => LEAD_KEYS.includes(view.key))
              .map((view) => (
                <MeasureFigure
                  key={view.key}
                  view={view}
                  height={36}
                  title={item.project.name}
                />
              ))}
          </FigureGrid>
          <ProjectTimeline
            r={r}
            height={14}
            title={item.project.name}
            compact
          />
          <FigureGrid label="More measures" columns={2}>
            {measureViews(r)
              .filter((view) => REST_KEYS.includes(view.key))
              .map((view) => (
                <MeasureFigure
                  key={view.key}
                  view={view}
                  height={36}
                  title={item.project.name}
                />
              ))}
          </FigureGrid>
        </>
      ) : (
        <PeekNote>
          <EmptySlot
            sources={FILLS_PROJECT}
            action={
              item.role !== "owner" ? null : (
                <ButtonLink
                  href={SOURCES_HREF}
                  render={<Link href={SOURCES_HREF} />}
                  variant="secondary"
                  size="xs"
                >
                  Connect a source
                </ButtonLink>
              )
            }
          />
        </PeekNote>
      )}
    </Peek>
  );
  if (phone) {
    return (
      <div data-instrument="">
        <Sheet title={item.project.name} hideTitle onClose={onClose}>
          <div className={styles["peekSheet"]}>
            {body}
            {remove}
          </div>
        </Sheet>
      </div>
    );
  }
  return (
    <Panel
      as="aside"
      ref={panel}
      aria-label={item.project.name}
      className={styles["peek"]}
      data-project-peek=""
      onEscape={onClose}
      // Focus goes back to the row of the project open when it closes, which
      // the arrows may have moved; the table sends it there.
      returnFocus={false}
    >
      <div ref={inside} className={styles["peekInside"]}>
        <div className={styles["peekHead"]}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </Button>
        </div>
        <div ref={scroll} className={styles["peekScroll"]}>
          {body}
        </div>
        <div className={styles["peekFoot"]}>
          <span className={styles["peekKeys"]}>
            <Key>↑</Key>
            <Key>↓</Key> move <Key>Esc</Key> closes
          </span>
          {remove}
        </div>
      </div>
    </Panel>
  );
}
