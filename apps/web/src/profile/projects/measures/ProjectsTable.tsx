"use client";

import { commitAgentSchema } from "@buffalo/schema";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type Ref,
  type ReactNode,
} from "react";

import { CrosshairProvider, MeasureCell, measureViews } from "./charts";
import { Lead } from "./Lead";
import {
  LEAD_KEYS,
  MeasureFigure,
  ProjectLadder,
  ProjectTimeline,
  REST_KEYS,
  SOURCES_HREF,
  UsedFigure,
} from "./MeasuresOpen";
import styles from "./ProjectsTable.module.css";
import {
  arrangeRows,
  changedKeys,
  foldLabel,
  sinceWord,
  type RowView,
} from "./rows";
import { dayWord, FORMULAS, times } from "./words";

import { Link } from "@/components/common/Link";
import { DayStrip, isTyping, useClockKeys } from "@/components/patterns/Chart";
import {
  AgentPresence,
  BrandMark,
  ChartCell,
  ChartCellEmpty,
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
import type { YourProject } from "@/profile/public/record/ownerActions";
import { PRESENCE_MINUTES } from "@/projectRecord/glance";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The signed-in home's body (12/14, the Instrument frame): a lead row of
 * four figures across every project, then one row per project where every
 * column is a chart of our own measures, one crosshair through all of them.
 * A row opens Peek beside the table. Built from components/patterns/
 * Instrument and Chart; nothing here is drawn by hand.
 */

const PHONE = "(max-width: 767px)";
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

/** The table's columns, in measureViews' order. */
const COLUMNS = (
  [
    "health",
    "days",
    "pace",
    "happened",
    "agents",
    "sessions",
    "when",
    "quiet",
  ] as const
).map((key) => ({ key, label: FORMULAS[key].name }));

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
  handle,
  narrowed,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  /** Says how the rows are narrowed, with the way back; under the lead row. */
  narrowed?: ReactNode;
  /** What the command field narrowed the rows to. */
  view?: RowView;
  /** When the person last looked: what arrived after it rises, marked. */
  since?: string | null;
  /** A pressed: open Add project. */
  onAdd?: () => void;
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
        handle={handle}
        narrowed={narrowed}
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
  handle,
  narrowed,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
  narrowed?: ReactNode;
  view: RowView;
  since: string | null;
  onAdd?: (() => void) | undefined;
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

  const show = useCallback((item: YourProject) => {
    home.current ??= window.location.pathname + window.location.search;
    setOpen(item.project.id);
    setActive(item.project.id);
    if (window.location.pathname !== item.project.path) {
      window.history.pushState(null, "", item.project.path);
      pushed.current = true;
    } else {
      window.history.replaceState(null, "", item.project.path);
    }
  }, []);
  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else if (home.current) {
      window.history.replaceState(null, "", home.current);
    }
    setOpen(null);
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
      setOpen(item ? item.project.id : null);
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
        isTyping(event.target) ||
        (event.target instanceof HTMLElement &&
          event.target.closest("a, button") &&
          (event.key === " " || event.key === "Enter"))
      ) {
        return;
      }
      const at = order.findIndex((item) => item.project.id === active);
      const key = event.key.toLowerCase();
      if (key === "j" || key === "k") {
        event.preventDefault();
        const next =
          order[
            at === -1
              ? 0
              : Math.min(
                  order.length - 1,
                  Math.max(0, at + (key === "j" ? 1 : -1)),
                )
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
      <DayStrip
        key={item.project.id}
        label={`${item.project.name}: quiet ${times(r.sinceEvidence ?? 0, "day")}.`}
        values={r.measures.days}
        height={16}
        title={item.project.name}
        tip={(d) => ({
          when: dayWord(r.from, d),
          value: r.measures.days[d] ? "Progress read" : "Nothing read",
        })}
      />
    ) : null;
  });

  return (
    <>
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
          caption="Your projects, each measured over twelve weeks from its connected sources"
          head="Project"
          columns={COLUMNS}
        >
          {shown.map((item) => (
            <Row
              key={item.project.id}
              item={item}
              r={read[item.project.id]}
              loading={loading}
              mark={markOf(read[item.project.id])}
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
          phone={phone}
          onClose={close}
        />
      ) : null}
    </>
  );
}

/** One project's row: its head, then a chart per measure. */
function Row({
  item,
  r,
  loading,
  mark,
  selected,
  active,
  onOpen,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  selected: boolean;
  active: boolean;
  onOpen: () => void;
}) {
  const changed = changedKeys(r);
  return (
    <ChartRow
      quiet={Boolean(r?.quiet)}
      selected={selected}
      active={active}
      arrived={Boolean(mark)}
      onOpen={onOpen}
      head={<ProjectHead item={item} r={r} mark={mark} onOpen={onOpen} link />}
    >
      {loading && !r ? (
        COLUMNS.map((column) => (
          <td key={column.key}>
            <Skeleton variant="text" />
          </td>
        ))
      ) : r && r.connected.length ? (
        measureViews(r).map((view) =>
          view.empty ? (
            <ChartCellEmpty
              key={view.key}
              sources={view.empty}
              words={view.emptyWords}
            />
          ) : (
            <ChartCell
              // A new value remounts the cell, so its outline draws again.
              key={`${view.key}:${view.value}`}
              value={view.value}
              tone={view.tone}
              changed={changed.has(view.key)}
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
          ),
        )
      ) : (
        <ChartRowSpan span={COLUMNS.length}>
          <EmptySlot
            sources={FILLS_PROJECT}
            action={
              <ButtonLink
                href={SOURCES_HREF}
                render={<Link href={SOURCES_HREF} />}
                variant="secondary"
                size="xs"
              >
                Connect a source
              </ButtonLink>
            }
          />
        </ChartRowSpan>
      )}
    </ChartRow>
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

/** A project's Stage glyph, its name and the marks of what feeds it. */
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
      note={mark ? <SinceMark since={mark} /> : null}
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
  onOpen,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  mark: string | null;
  onOpen: () => void;
}) {
  const changed = changedKeys(r);
  return (
    <li data-quiet={r?.quiet ? "" : undefined}>
      <Link
        href={item.project.path}
        className={styles["phoneOpen"]}
        onClick={(event) => peekInstead(event, onOpen)}
      >
        <ProjectHead item={item} r={r} mark={mark} />
      </Link>
      {loading && !r ? (
        <Skeleton variant="block" />
      ) : !r || !r.connected.length ? (
        <EmptySlot
          sources={FILLS_PROJECT}
          action={
            <ButtonLink
              href={SOURCES_HREF}
              render={<Link href={SOURCES_HREF} />}
              variant="secondary"
              size="xs"
            >
              Connect a source
            </ButtonLink>
          }
        />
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
  onClose,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  phone: boolean;
  onClose: () => void;
}) {
  const stamp = r ? stampOf({ [item.project.id]: r }) : null;
  const body = (
    <Peek
      title={item.project.name}
      subtitle={item.project.description || undefined}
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
            <UsedFigure r={r} height={36} />
          </FigureGrid>
        </>
      ) : (
        <PeekNote>
          <EmptySlot
            sources={FILLS_PROJECT}
            action={
              <ButtonLink
                href={SOURCES_HREF}
                render={<Link href={SOURCES_HREF} />}
                variant="secondary"
                size="xs"
              >
                Connect a source
              </ButtonLink>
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
          <div className={styles["peekSheet"]}>{body}</div>
        </Sheet>
      </div>
    );
  }
  return (
    <Panel
      as="aside"
      aria-label={item.project.name}
      className={styles["peek"]}
      onEscape={onClose}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className={styles["peekHead"]}>
        <span className={styles["peekKeys"]}>
          <Key>Esc</Key> closes
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
        >
          <Icon name="x" size={16} />
        </Button>
      </div>
      <div className={styles["peekScroll"]}>{body}</div>
    </Panel>
  );
}
