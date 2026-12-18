"use client";

import { commitAgentSchema } from "@buffalo/schema";
import { useRouter } from "next/navigation";
import {
  Fragment,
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

import { BoardCell, boardColumns, type BoardColumn } from "./BoardCells";
import { CrosshairProvider, measureViews, ProjectSeal } from "./charts";
import {
  LEAD_KEYS,
  MeasureFigure,
  ProjectLadder,
  ProjectTimeline,
  REST_KEYS,
  SOURCES_HREF,
} from "./MeasuresOpen";
import { PeopleBoard } from "./People";
import styles from "./ProjectsTable.module.css";
import { Queue, QueueList } from "./Queue";
import { Room } from "./Room";
import { RowHandOff, RowMenu, type TeamMove } from "./RowMenu";
import {
  arrangeRows,
  bareRows,
  foldLabel,
  shownName,
  sinceWord,
  type RowView,
} from "./rows";
import { BoardBar, useMyTeams, useTeamView, type Scope } from "./Scope";

import { Link } from "@/components/common/Link";
import { FacePile } from "@/components/patterns/Cells";
import { isTyping, useClockKeys } from "@/components/patterns/Chart";
import {
  AgentPresence,
  BrandMark,
  ChartActions,
  ChartFold,
  ChartGroup,
  ChartRow,
  ChartRowSpan,
  ChartTable,
  EmptySlot,
  FigureGrid,
  RowHead,
  SinceMark,
  SourceStamp,
  StageGlyph,
  StageIcon,
  STAGES,
  StageWord,
  stageWord,
  type StageName,
} from "@/components/patterns/Instrument";
import { Panel } from "@/components/patterns/Panel";
import { Peek, PeekAction, PeekNote } from "@/components/patterns/Peek";
import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import type { FacePerson } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { initials } from "@/components/ui/initials";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  agentMark,
  FILLS_PROJECT,
  kindMarks,
  markWords,
} from "@/profile/marks";
import type { Around } from "@/profile/projects/around";
import { whoseWords } from "@/profile/projects/frame";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { SharingChip } from "@/profile/public/record/Share";
import { PRESENCE_MINUTES } from "@/projectRecord/glance";
import type { QueueItem } from "@/projectRecord/queue";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The signed-in home's body (12/18, the dense board): the room across every
 * project in view, then one 36px row per project under its Stage, its cells
 * small charts and counts of our own measures, one crosshair through the
 * charts. A row opens Peek beside the table, and its last cell holds its own
 * actions. Built from components/patterns/Instrument, Chart and Cells.
 */

/** Furthest along first: what is paid for sits at the top of the room. */
const GROUP_ORDER = [...STAGES].reverse();

const PHONE = "(max-width: 639px)";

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
  around,
  onBackBurner,
  onHandedOff,
  onTeam,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  /** Put a project in a team, or take it out, from its row's menu. */
  onTeam?: TeamMove | undefined;
  /** What is open in Buffalo, said once above the rows. */
  around?: Around | undefined;
  /** Move to the back burner, from a row's menu: the page does it, with Undo. */
  onBackBurner?: ((item: YourProject) => void) | undefined;
  /** A task was handed off from a row's menu: the page reads the queue again. */
  onHandedOff?: (() => void) | undefined;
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
        around={around}
        onBackBurner={onBackBurner}
        onHandedOff={onHandedOff}
        onTeam={onTeam}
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
  around,
  onBackBurner,
  onHandedOff,
  onTeam,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  onTeam: TeamMove | undefined;
  uid: string | null;
  queue: readonly QueueItem[] | null;
  around: Around | undefined;
  onBackBurner: ((item: YourProject) => void) | undefined;
  onHandedOff: (() => void) | undefined;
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
  const [bareOpen, setBareOpen] = useState(false);
  // The Stages whose rows are folded away, and the project a task is being
  // handed off on from its row's menu.
  const [shut, setShut] = useState<ReadonlySet<StageName>>(new Set());
  const [handing, setHanding] = useState<string | null>(null);
  const stopHanding = useCallback(() => setHanding(null), []);
  const pushed = useRef(false);
  const home = useRef<string | null>(null);
  const read: Readonly<Record<string, ProjectReadings>> =
    readings.status === "ready" ? readings.value : NONE;
  const loading = readings.status === "loading";
  useClockKeys(!phone);
  const [lens, setLens] = useState<"projects" | "people">("projects");
  const [scope, setScope] = useState<Scope>({ kind: "me" });
  const teams = useMyTeams(uid);
  const team = teams.find((t) => scope.kind === "team" && t.id === scope.id);
  const teamView = useTeamView(team ? team.id : null);
  const teamReady = teamView?.status === "ready" ? teamView.value : null;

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

  const inScope = useMemo(
    () =>
      // Each project names its team, read with the projects, so one a row's
      // menu just moved in or out shows at once.
      team && teamReady
        ? projects.filter((item) => item.team?.id === team.id)
        : team
          ? []
          : projects,
    [projects, team, teamReady],
  );
  const arranged = useMemo(
    () =>
      arrangeRows(
        inScope.map((item) => ({
          id: item.project.id,
          name: item.project.name,
          item,
        })),
        read,
        view,
      ),
    [inScope, read, view],
  );
  const folded = arranged.folded.map((row) => row.item);
  // Projects with no source fold into one row of their own, unless asked for.
  const bare = useMemo(
    () =>
      view.kind === "all"
        ? bareRows(arranged.shown, read).map((row) => row.item)
        : [],
    [arranged, read, view],
  );
  const shown = useMemo(
    () =>
      arranged.shown.map((row) => row.item).filter((i) => !bare.includes(i)),
    [arranged, bare],
  );
  // A column a source feeds is drawn once a project in view has that source.
  const columns = useMemo(
    () =>
      boardColumns(
        Boolean(team),
        inScope.flatMap((item) => read[item.project.id] ?? []),
      ),
    [team, inScope, read],
  );
  // The table's rows under their Stage, each group in the order arranged.
  const groups = useMemo(
    () =>
      GROUP_ORDER.map((stage) => ({
        stage,
        items: shown.filter((item) => item.project.stage === stage),
      })).filter((group) => group.items.length),
    [shown],
  );
  // The rows the keyboard walks, in the order drawn: a phone's list is flat.
  const order = useMemo(
    () => [
      ...(phone
        ? shown
        : groups.flatMap((group) =>
            shut.has(group.stage) ? [] : group.items,
          )),
      ...(unfolded ? folded : []),
      ...(bareOpen ? bare : []),
    ],
    [phone, shown, groups, shut, folded, unfolded, bare, bareOpen],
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

  const menuOf = (item: YourProject) => (
    <RowMenu
      item={item}
      onPeek={() => show(item)}
      onHandOff={() => setHanding(item.project.id)}
      onBackBurner={
        onBackBurner && item.role === "owner"
          ? () => onBackBurner(item)
          : undefined
      }
      teams={teams}
      onTeam={onTeam && item.role === "owner" ? onTeam : undefined}
    />
  );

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
      <BoardBar
        lens={lens}
        onLens={setLens}
        scope={team ? { kind: "team", id: team.id } : { kind: "me" }}
        onScope={setScope}
        teams={teams}
        people={teamReady?.people.length}
      />
      {/* Across one project the room says nothing its row doesn't. */}
      {inScope.length > 1 && lens === "projects" ? (
        <Room
          projects={inScope}
          read={read}
          loading={loading}
          queue={queue}
          around={around}
        />
      ) : null}
      {narrowed ? <p className={styles["note"]}>{narrowed}</p> : null}
      {team && teamView?.status === "failed" ? (
        <p className={styles["note"]} role="status">
          {team.name} didn’t load.{" "}
          <Button
            variant="link"
            size="xs"
            onClick={() => setScope({ kind: "me" })}
          >
            Back to yours
          </Button>
        </p>
      ) : null}
      {team && teamReady && !inScope.length ? (
        <p className={styles["note"]} role="status">
          {team.name} has no projects you’re on yet.
        </p>
      ) : null}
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
      {lens === "people" && uid ? (
        team && !teamReady ? (
          <Skeleton variant="block" />
        ) : (
          <PeopleBoard
            key={team?.id ?? "me"}
            uid={uid}
            projectIds={inScope.map((item) => item.project.id)}
            within={
              teamReady
                ? new Set(teamReady.people.map((person) => person.uid))
                : null
            }
            phone={phone}
          />
        )
      ) : phone ? (
        <ul className={styles["phoneRows"]} aria-label="Your projects">
          {shown.map((item) => (
            <PhoneRow
              key={item.project.id}
              item={item}
              r={read[item.project.id]}
              loading={loading}
              mark={markOf(read[item.project.id])}
              columns={columns}
              onOpen={() => show(item)}
              menu={menuOf(item)}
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
                  columns={columns}
                  onOpen={() => show(item)}
                  menu={menuOf(item)}
                />
              ))
            : null}
          {bare.length ? (
            <li className={styles["phoneFold"]}>
              <Button
                variant="ghost"
                size="lg"
                className={styles["phoneFoldButton"]}
                aria-expanded={bareOpen}
                onClick={() => setBareOpen(!bareOpen)}
              >
                {bareLabel(bare.length)}
              </Button>
            </li>
          ) : null}
          {bareOpen
            ? bare.map((item) => (
                <PhoneRow
                  key={item.project.id}
                  item={item}
                  r={read[item.project.id]}
                  loading={loading}
                  mark={null}
                  columns={columns}
                  onOpen={() => show(item)}
                  menu={menuOf(item)}
                />
              ))
            : null}
        </ul>
      ) : (
        <ChartTable
          caption="Your projects by Stage over twelve weeks, from what each is connected to"
          head="Project"
          columns={columns}
          dense
          actions
        >
          {groups.map((group, at) => {
            const unfoldedGroup = !shut.has(group.stage);
            // A row's place among every row drawn, for its charts' beat.
            const before = groups
              .slice(0, at)
              .reduce((n, earlier) => n + earlier.items.length, 0);
            return (
              <Fragment key={group.stage}>
                <ChartGroup
                  label={stageWord(group.stage)}
                  glyph={<StageIcon stage={group.stage} size={14} />}
                  count={group.items.length}
                  span={columns.length + 2}
                  open={unfoldedGroup}
                  onToggle={() =>
                    setShut((held) => {
                      const next = new Set(held);
                      if (!next.delete(group.stage)) {
                        next.add(group.stage);
                      }
                      return next;
                    })
                  }
                />
                {unfoldedGroup
                  ? group.items.map((item, index) => (
                      <Row
                        key={item.project.id}
                        index={before + index}
                        item={item}
                        r={read[item.project.id]}
                        loading={loading}
                        mark={markOf(read[item.project.id])}
                        columns={columns}
                        selected={item.project.id === open}
                        active={item.project.id === active}
                        onOpen={() => show(item)}
                        menu={menuOf(item)}
                      />
                    ))
                  : null}
              </Fragment>
            );
          })}
          {folded.length ? (
            <ChartFold
              label={foldLabel(arranged.folded, read)}
              span={columns.length + 1}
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
                  columns={columns}
                  selected={item.project.id === open}
                  active={item.project.id === active}
                  onOpen={() => show(item)}
                  menu={menuOf(item)}
                />
              ))
            : null}
          {bare.length ? (
            <ChartFold
              label={bareLabel(bare.length)}
              span={columns.length + 1}
              open={bareOpen}
              onToggle={() => setBareOpen(!bareOpen)}
              strips={null}
            />
          ) : null}
          {bareOpen
            ? bare.map((item) => (
                <Row
                  key={item.project.id}
                  item={item}
                  r={read[item.project.id]}
                  loading={loading}
                  mark={null}
                  columns={columns}
                  selected={item.project.id === open}
                  active={item.project.id === active}
                  onOpen={() => show(item)}
                  menu={menuOf(item)}
                />
              ))
            : null}
        </ChartTable>
      )}
      {handing ? (
        <RowHandOff
          key={handing}
          projectId={handing}
          onClose={stopHanding}
          onMade={() => onHandedOff?.()}
        />
      ) : null}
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

/** One project's row: its head, then a cell per column. */
function Row({
  item,
  index,
  r,
  loading,
  mark,
  columns,
  selected,
  active,
  onOpen,
  menu,
}: {
  item: YourProject;
  /** The row's own actions, in its last cell. */
  menu: ReactNode;
  index?: number;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  columns: readonly BoardColumn[];
  selected: boolean;
  active: boolean;
  onOpen: () => void;
}) {
  return (
    <ChartRow
      rowId={item.project.id}
      index={index}
      quiet={Boolean(r?.quiet)}
      selected={selected}
      active={active}
      arrived={Boolean(mark)}
      onOpen={onOpen}
      head={<ProjectHead item={item} r={r} mark={mark} onOpen={onOpen} link />}
    >
      {loading && !r ? (
        columns.map((column) => (
          <td key={column.key}>
            <Skeleton variant="text" />
          </td>
        ))
      ) : r && countsAnything(r) ? (
        columns.map((column) => (
          <td key={column.key} className={styles["cell"]}>
            <BoardCell column={column.key} item={item} r={r} />
          </td>
        ))
      ) : (
        <ChartRowSpan span={columns.length}>
          <RowNote
            words={r?.connected.length ? NOTHING_COUNTS : NOTHING_CONNECTED}
            owned={item.role === "owner"}
          />
        </ChartRowSpan>
      )}
      <ChartActions>{menu}</ChartActions>
    </ChartRow>
  );
}

/** "4 with no source": the fold over projects nothing is connected to. */
const bareLabel = (n: number) => `${n} with no source`;

/** A project with no source yet: said once across its row. */
const NOTHING_CONNECTED =
  "Nothing connected yet. Its repo, site, Stripe or Plausible shows how it’s going.";

/** Connected, but nothing it has counts work (a site only answers whether it is up). */
const NOTHING_COUNTS =
  "Its site is checked. Nothing counts work yet: its repo, deploys or orders would.";

/** Whether any connected source gives the board a number. */
function countsAnything(r: ProjectReadings): boolean {
  return (
    r.reports.progress ||
    r.reports.live ||
    r.connected.includes("analytics") ||
    r.connected.includes("payments")
  );
}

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

/** The project's people as faces, the signed-in person first. */
function facesOf(item: YourProject): FacePerson[] {
  return item.people.map((person) => ({
    name: person.name,
    initials: initials(person.name),
    photo: person.photo,
  }));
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
  onOpen,
  link = false,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  mark?: string | null;
  onOpen?: () => void;
  link?: boolean;
}) {
  const whose = whoseWords(item, true);
  const shown = shownName(item.project.name);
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
      {shown}
    </Link>
  ) : (
    shown
  );
  return (
    <RowHead
      glyph={<StageGlyph stage={item.project.stage} />}
      name={name}
      note={
        <span className={styles["headNote"]}>
          {/* In the table its Stage is the group it sits under. */}
          {link ? null : <StageWord stage={item.project.stage} />}
          {whose ? <span className={styles["headWhose"]}>{whose}</span> : null}
          {item.people.length > 1 ? (
            // Who else is on it: you are on every row, so your face says nothing.
            <FacePile people={facesOf(item).slice(1)} />
          ) : null}
          {mark ? <SinceMark since={mark} /> : null}
          {link ? (
            <SharingChip
              projectId={item.project.id}
              name={item.project.name}
              onlyShared
              brief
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

/** What a phone row keeps, under the name. */
const PHONE_COLUMNS = new Set(["latest", "shipped", "funding", "goal"]);

/** A phone's row: the head (opens Peek), then its cells as labelled lines. */
function PhoneRow({
  item,
  r,
  loading,
  mark,
  columns,
  onOpen,
  menu,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  columns: readonly BoardColumn[];
  onOpen: () => void;
  menu: ReactNode;
}) {
  return (
    <li data-row={item.project.id} data-quiet={r?.quiet ? "" : undefined}>
      <div className={styles["phoneHead"]}>
        <Link
          href={item.project.path}
          className={styles["phoneOpen"]}
          onClick={(event) => peekInstead(event, onOpen)}
        >
          <ProjectHead item={item} r={r} mark={mark} />
        </Link>
        {menu}
      </div>
      {loading && !r ? (
        <Skeleton variant="block" />
      ) : !r || !countsAnything(r) ? (
        <RowNote
          words={r?.connected.length ? NOTHING_COUNTS : NOTHING_CONNECTED}
          owned={item.role === "owner"}
        />
      ) : (
        <dl className={styles["phoneCells"]}>
          {columns
            .filter((column) => PHONE_COLUMNS.has(column.key))
            .map((column) => (
              <div key={column.key}>
                <dt>{column.label}</dt>
                <dd>
                  <BoardCell column={column.key} item={item} r={r} />
                </dd>
              </div>
            ))}
        </dl>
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
