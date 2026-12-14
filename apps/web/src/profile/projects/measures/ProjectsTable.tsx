"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";

import { CrosshairProvider, MeasureCell, measureViews } from "./charts";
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
import { FORMULAS, percent, times, weekWord } from "./words";

import { Link } from "@/components/common/Link";
import { ShareArea, WeekBars } from "@/components/patterns/Chart";
import {
  BrandMark,
  ChartCell,
  ChartRow,
  ChartRowSpan,
  ChartTable,
  EmptySlot,
  Figure,
  FigureGrid,
  LeadRow,
  RowHead,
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
import { FILLS_PROJECT, kindMarks, markWords } from "@/profile/marks";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The signed-in home's body (12/14, the Instrument frame): a lead row of
 * four figures across every project, then one row per project where every
 * column is a chart of our own measures, one crosshair through all of them.
 * A row opens Peek beside the table. Built from components/patterns/
 * Instrument and Chart; nothing here is drawn by hand.
 */

const PHONE = "(max-width: 767px)";
const WEEKS = 12;
const ROW_CHART = 28;
const LEAD_CHART = 40;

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

export function ProjectsTable({
  projects,
  readings,
  onRetry,
}: {
  projects: readonly YourProject[];
  readings: Readings;
  onRetry: () => void;
}) {
  const phone = usePhone();
  const [open, setOpen] = useState<string | null>(null);
  const pushed = useRef(false);
  const home = useRef<string | null>(null);
  const read: Readonly<Record<string, ProjectReadings>> =
    readings.status === "ready" ? readings.value : NONE;
  const loading = readings.status === "loading";

  const show = useCallback((item: YourProject) => {
    home.current ??= window.location.pathname + window.location.search;
    setOpen(item.project.id);
    if (window.location.pathname !== item.project.path) {
      window.history.pushState(null, "", item.project.path);
      pushed.current = true;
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

  const opened = projects.find((item) => item.project.id === open) ?? null;

  return (
    <CrosshairProvider>
      <Lead projects={projects} readings={readings} />
      {readings.status === "failed" ? (
        <p className={styles["note"]} role="status">
          Your measures didn’t load.{" "}
          <Button variant="link" size="xs" onClick={onRetry}>
            Try again
          </Button>
        </p>
      ) : null}
      {phone ? (
        <ul className={styles["phoneRows"]} aria-label="Your projects">
          {projects.map((item) => {
            const r = read[item.project.id];
            return (
              <li key={item.project.id} data-quiet={r?.quiet ? "" : undefined}>
                <Link
                  href={item.project.path}
                  className={styles["phoneOpen"]}
                  onClick={(event) => peekInstead(event, () => show(item))}
                >
                  <ProjectHead item={item} r={r} />
                </Link>
                <PhoneCharts item={item} r={r} loading={loading} />
              </li>
            );
          })}
        </ul>
      ) : (
        <ChartTable
          caption="Your projects, each measured over twelve weeks from its connected sources"
          head="Project"
          columns={COLUMNS}
        >
          {projects.map((item) => {
            const r = read[item.project.id];
            return (
              <ChartRow
                key={item.project.id}
                quiet={Boolean(r?.quiet)}
                selected={item.project.id === open}
                onOpen={() => show(item)}
                head={
                  <ProjectHead
                    item={item}
                    r={r}
                    onOpen={() => show(item)}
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
                  measureViews(r).map((view) => (
                    <ChartCell
                      key={view.key}
                      value={view.value}
                      tone={view.tone}
                    >
                      {view.chart(ROW_CHART, item.project.name)}
                    </ChartCell>
                  ))
                ) : (
                  <ChartRowSpan span={COLUMNS.length}>
                    <EmptySlot
                      sources={FILLS_PROJECT}
                      action={
                        <ButtonLink
                          href={SOURCES_HREF}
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
          })}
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
    </CrosshairProvider>
  );
}

/** A project's Stage glyph, its name and the marks of what feeds it. */
function ProjectHead({
  item,
  r,
  onOpen,
  link = false,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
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
      marks={
        r && r.connected.length
          ? kindMarks(r.connected).map((mark) => (
              <BrandMark
                key={mark.name}
                name={mark.name}
                label={`From ${mark.label}`}
                size={12}
              />
            ))
          : null
      }
    />
  );
}

/** The two charts a phone row keeps, or the empty slot. */
function PhoneCharts({
  item,
  r,
  loading,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
}) {
  if (loading && !r) {
    return <Skeleton variant="block" />;
  }
  if (!r || !r.connected.length) {
    return (
      <EmptySlot
        sources={FILLS_PROJECT}
        action={
          <ButtonLink href={SOURCES_HREF} variant="secondary" size="xs">
            Connect a source
          </ButtonLink>
        }
      />
    );
  }
  return (
    <div className={styles["phoneCharts"]}>
      {measureViews(r)
        .filter((view) => view.key === "health" || view.key === "days")
        .map((view) => (
          <MeasureCell
            key={view.key}
            view={view}
            height={ROW_CHART}
            title={item.project.name}
            named
          />
        ))}
    </div>
  );
}

/* ---------- the lead row across every project ---------- */

/** Weeks with no progress read in the fourteen days to that week's end. */
function quietByWeek(rs: readonly ProjectReadings[]): number[] {
  return Array.from({ length: WEEKS }, (_, w) => {
    const end = w * 7 + 6;
    if (end < QUIET_DAYS - 1) {
      return 0;
    }
    return rs.filter(
      (r) =>
        !r.measures.days.slice(end - QUIET_DAYS + 1, end + 1).some(Boolean),
    ).length;
  });
}

function Lead({
  projects,
  readings,
}: {
  projects: readonly YourProject[];
  readings: Readings;
}) {
  const measured = useMemo(() => {
    if (readings.status !== "ready") {
      return [];
    }
    return projects.flatMap((item) => {
      const r = readings.value[item.project.id];
      return r && r.connected.length ? [r] : [];
    });
  }, [projects, readings]);

  if (readings.status === "loading") {
    return (
      <LeadRow label="Across your projects" busy>
        {["Moving this week", "Went live", "Agent help", "Quiet 14+ days"].map(
          (label) => (
            <Figure
              key={label}
              label={label}
              empty={<Skeleton variant="block" />}
            />
          ),
        )}
      </LeadRow>
    );
  }
  if (!measured.length) {
    return null;
  }
  const n = measured.length;
  const from = measured[0]!.from;

  const moving = Array.from(
    { length: WEEKS },
    (_, w) => measured.filter((r) => (r.measures.weekDays[w] ?? 0) > 0).length,
  );
  const made = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce((sum, r) => sum + (r.measures.happened[w]?.made ?? 0), 0),
  );
  const live = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce((sum, r) => sum + (r.measures.happened[w]?.live ?? 0), 0),
  );
  const liveAll = live.reduce((a, b) => a + b, 0);

  const helped = measured.flatMap((r) =>
    r.agentHelp.overall === null ? [] : [r.agentHelp],
  );
  const commits = Array.from({ length: WEEKS }, (_, w) =>
    helped.reduce((sum, h) => sum + (h.commits[w] ?? 0), 0),
  );
  const agentCommits = Array.from({ length: WEEKS }, (_, w) =>
    helped.reduce((sum, h) => sum + (h.agentCommits[w] ?? 0), 0),
  );
  const share = commits.map((c, w) => (c ? (agentCommits[w] ?? 0) / c : null));
  const commitsAll = commits.reduce((a, b) => a + b, 0);
  const helpAll = commitsAll
    ? agentCommits.reduce((a, b) => a + b, 0) / commitsAll
    : null;

  const quiet = quietByWeek(measured);
  const quietNow = measured.filter((r) => r.quiet).length;

  return (
    <LeadRow label="Across your projects">
      <Figure
        label="Moving this week"
        value={String(moving[WEEKS - 1] ?? 0)}
        unit={`of ${n}`}
        chart={
          <WeekBars
            label={`Moving this week: ${moving[WEEKS - 1] ?? 0} of ${n} projects had progress.`}
            values={moving}
            max={n}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekWord(from, w),
              value: `${moving[w] ?? 0} of ${n} moving`,
            })}
          />
        }
      />
      <Figure
        label="Went live"
        value={String(liveAll)}
        unit="days in 12 weeks"
        chart={
          <WeekBars
            label={`Went live: ${times(liveAll, "day")} something went live across your projects in twelve weeks.`}
            values={live}
            behind={made}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekWord(from, w),
              value: `${live[w] ?? 0} of ${made[w] ?? 0} work days went live`,
            })}
          />
        }
      />
      <Figure
        label="Agent help"
        value={percent(helpAll)}
        unit={helpAll === null ? undefined : "of saved work"}
        empty={
          helped.length ? undefined : (
            <EmptySlot sources={[{ name: "github", label: "GitHub" }]} />
          )
        }
        chart={
          <ShareArea
            label={`Agent help: ${percent(helpAll)} of the work saved across your repositories had an AI agent as co-author.`}
            values={share}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekWord(from, w),
              value:
                share[w] === null || share[w] === undefined
                  ? "Nothing saved"
                  : `${percent(share[w] ?? null)} · ${agentCommits[w] ?? 0} of ${commits[w] ?? 0}`,
            })}
          />
        }
      />
      <Figure
        label="Quiet 14+ days"
        value={String(quietNow)}
        unit={`of ${n}`}
        tone={quietNow ? "warn" : undefined}
        chart={
          <WeekBars
            label={`Quiet fourteen days or more: ${quietNow} of ${n} projects.`}
            values={quiet}
            max={n}
            tone="base"
            warn={quiet.map((_, w) => w === WEEKS - 1 && quietNow > 0)}
            height={LEAD_CHART}
            tip={(w) => ({
              when: weekWord(from, w),
              value:
                w * 7 + 6 < QUIET_DAYS - 1
                  ? "Too early to tell"
                  : `${quiet[w] ?? 0} of ${n} quiet 14+ days`,
            })}
          />
        }
      />
    </LeadRow>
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
          <ButtonLink href={item.project.path} size="sm">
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
              <ButtonLink href={SOURCES_HREF} variant="secondary" size="xs">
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
