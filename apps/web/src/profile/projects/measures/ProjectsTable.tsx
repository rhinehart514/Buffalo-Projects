"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from "react";

import {
  AgentHelpChart,
  CrosshairProvider,
  MeasureCell,
  measureViews,
  ReallyWorkingChart,
  WentLiveChart,
  WhereDaysWentChart,
} from "./charts";
import styles from "./ProjectsTable.module.css";
import { FORMULAS, percent, times } from "./words";

import { Link } from "@/components/common/Link";
import { Panel } from "@/components/patterns/Panel";
import { Peek, PeekAction, PeekNote } from "@/components/patterns/Peek";
import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { STAGE, STAGE_ORDER } from "@/profile/public/record/words";
import {
  projectsReallyWorkedOn,
  projectsReallyWorkedOnByWeek,
} from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

/*
 * The signed-in home's table (12/14): one row per project, every column a
 * chart of our own measures, a band of charts across all of them above it,
 * and one crosshair through every chart. A row opens Peek beside the table.
 */

const PHONE = "(max-width: 767px)";
const WEEKS = 12;
const ROW_CHART = 28;
const BAND_CHART = 40;

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePhone(): boolean {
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
function peekInstead(event: MouseEvent, open: () => void) {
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

const COLUMNS = [
  "days",
  "pace",
  "quiet",
  "happened",
  "sessions",
  "when",
  "agents",
] as const;

/** Where a project's sources are connected: its page, at Sources. */
/** Sources: what every project reads, and where a source is connected. */
const SOURCES_HREF = "/sources";

/** "Live · active", "Building · quiet 16d", "Idea · no source". */
function rowMeta(item: YourProject, r: ProjectReadings | undefined): string {
  const stage = STAGE[item.project.stage].word;
  if (!r) {
    return stage;
  }
  if (!r.connected.length) {
    return `${stage} · no source`;
  }
  if (r.sinceEvidence === null) {
    return `${stage} · nothing read yet`;
  }
  return r.quiet ? `${stage} · quiet ${r.sinceEvidence}d` : `${stage} · active`;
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
      <Band projects={projects} readings={readings} />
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
                  <span className={styles["name"]}>{item.project.name}</span>
                  <span className={styles["meta"]}>{rowMeta(item, r)}</span>
                </Link>
                <RowCharts
                  item={item}
                  r={r}
                  loading={readings.status === "loading"}
                  only={["days", "pace"]}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles["scroller"]}>
          <table className={styles["table"]}>
            <caption className="sr-only">
              Your projects, each measured over twelve weeks from its connected
              sources
            </caption>
            <thead>
              <tr>
                <th scope="col">Project</th>
                {COLUMNS.map((key) => (
                  <th scope="col" key={key}>
                    {FORMULAS[key].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {projects.map((item) => (
                <Row
                  key={item.project.id}
                  item={item}
                  r={read[item.project.id]}
                  loading={readings.status === "loading"}
                  selected={item.project.id === open}
                  onOpen={() => show(item)}
                />
              ))}
            </tbody>
          </table>
        </div>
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

function Row({
  item,
  r,
  loading,
  selected,
  onOpen,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  return (
    <tr
      className={styles["row"]}
      data-quiet={r?.quiet ? "" : undefined}
      data-selected={selected ? "" : undefined}
      onClick={(event) => {
        // A link inside the row (Connect a source) goes where it says.
        if (!(event.target as HTMLElement).closest("a, button")) {
          onOpen();
        }
      }}
    >
      <th scope="row" className={styles["project"]}>
        <Link
          href={item.project.path}
          className={styles["open"]}
          onClick={(event) => {
            event.stopPropagation();
            peekInstead(event, onOpen);
          }}
        >
          <span className={styles["name"]}>{item.project.name}</span>
        </Link>
        <span className={styles["meta"]}>{rowMeta(item, r)}</span>
      </th>
      {loading && !r ? (
        COLUMNS.map((key) => (
          <td key={key}>
            <Skeleton variant="text" />
          </td>
        ))
      ) : r && r.connected.length ? (
        measureViews(r).map((view) => (
          <td key={view.key}>
            <MeasureCell
              view={view}
              height={ROW_CHART}
              title={item.project.name}
            />
          </td>
        ))
      ) : (
        <td colSpan={COLUMNS.length} className={styles["connect"]}>
          <span>
            Nothing is read for {item.project.name} until a source is connected.
            Its repository, site or store fills every chart here.
          </span>
          <ButtonLink href={SOURCES_HREF} variant="secondary" size="xs">
            Connect a source
          </ButtonLink>
        </td>
      )}
    </tr>
  );
}

/** The two charts a phone row keeps, or the way to connect a source. */
function RowCharts({
  item,
  r,
  loading,
  only,
}: {
  item: YourProject;
  r: ProjectReadings | undefined;
  loading: boolean;
  only: readonly (typeof COLUMNS)[number][];
}) {
  if (loading && !r) {
    return <Skeleton variant="block" />;
  }
  if (!r || !r.connected.length) {
    return (
      <div className={styles["phoneConnect"]}>
        <span>Nothing is read until a source is connected.</span>
        <ButtonLink href={SOURCES_HREF} variant="secondary" size="xs">
          Connect a source
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className={styles["phoneCharts"]}>
      {measureViews(r)
        .filter((view) => only.includes(view.key))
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

/* ---------- the band across every project ---------- */

function Band({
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
      return r && r.connected.length ? [{ item, r }] : [];
    });
  }, [projects, readings]);

  if (readings.status === "loading") {
    return (
      <div className={styles["band"]} aria-busy="true">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className={styles["bandCard"]}>
            <Skeleton variant="text" />
            <Skeleton variant="block" />
          </div>
        ))}
      </div>
    );
  }
  if (!measured.length) {
    return null;
  }
  const from = measured[0]!.r.from;
  const byDays = projectsReallyWorkedOnByWeek(
    measured.map(({ r }) => r.measures),
  );
  const byActivity = Array.from({ length: WEEKS }, (_, w) =>
    projectsReallyWorkedOn(measured.map(({ r }) => r.weekEvents[w] ?? 0)),
  );
  const lastKnown = (values: readonly (number | null)[]) =>
    [...values].reverse().find((v) => v !== null) ?? null;
  const nowDays = lastKnown(byDays);
  const nowActivity = lastKnown(byActivity);

  const recent = measured
    .map(({ item, r }) => ({
      name: item.project.name,
      days:
        (r.measures.weekDays[WEEKS - 1] ?? 0) +
        (r.measures.weekDays[WEEKS - 2] ?? 0),
    }))
    .sort((a, b) => b.days - a.days)[0];

  const made = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce(
      (sum, { r }) => sum + (r.measures.happened[w]?.made ?? 0),
      0,
    ),
  );
  const live = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce(
      (sum, { r }) => sum + (r.measures.happened[w]?.live ?? 0),
      0,
    ),
  );
  const commits = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce((sum, { r }) => sum + (r.agentHelp.commits[w] ?? 0), 0),
  );
  const agentCommits = Array.from({ length: WEEKS }, (_, w) =>
    measured.reduce(
      (sum, { r }) => sum + (r.agentHelp.agentCommits[w] ?? 0),
      0,
    ),
  );
  const commitsAll = commits.reduce((a, b) => a + b, 0);
  const agentHelp = {
    commits,
    agentCommits,
    overall: commitsAll
      ? agentCommits.reduce((a, b) => a + b, 0) / commitsAll
      : null,
  };
  const madeAll = made.reduce((a, b) => a + b, 0);
  const liveAll = live.reduce((a, b) => a + b, 0);

  return (
    <div className={styles["band"]}>
      <BandCard
        label="Projects you’re really working on"
        value={nowDays === null ? "–" : nowDays.toFixed(1)}
        sub={
          nowActivity === null
            ? "by days worked"
            : `by raw activity it looks like ${nowActivity.toFixed(1)}`
        }
      >
        <ReallyWorkingChart
          byDays={byDays}
          byActivity={byActivity}
          height={BAND_CHART}
        />
      </BandCard>
      <BandCard
        label="Where the days went"
        value={recent && recent.days ? `${recent.days}d` : "–"}
        sub={
          recent && recent.days
            ? `to ${recent.name} in 2 weeks`
            : "no days worked in 2 weeks"
        }
      >
        <WhereDaysWentChart
          projects={measured.map(({ item, r }) => ({
            name: item.project.name,
            weekDays: r.measures.weekDays,
          }))}
          from={from}
          height={BAND_CHART}
        />
      </BandCard>
      <BandCard
        label="Agent help"
        value={percent(agentHelp.overall)}
        sub={
          agentHelp.overall === null
            ? "no commits read yet"
            : "of commits had an agent co-author"
        }
      >
        <AgentHelpChart help={agentHelp} from={from} height={BAND_CHART} />
      </BandCard>
      <BandCard
        label="Went live"
        value={madeAll ? percent(liveAll / madeAll) : "–"}
        sub={
          madeAll ? "of work days had something go live" : "no days worked yet"
        }
      >
        <WentLiveChart
          made={made}
          live={live}
          from={from}
          height={BAND_CHART}
        />
      </BandCard>
    </div>
  );
}

function BandCard({
  label,
  value,
  sub,
  children,
}: {
  label: string;
  value: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <section className={styles["bandCard"]} aria-label={label}>
      <h2 className={styles["bandLabel"]}>{label}</h2>
      <p className={styles["bandFigure"]}>
        <span className={styles["bandValue"]}>{value}</span>
        <span className={styles["bandSub"]}>{sub}</span>
      </p>
      {children}
    </section>
  );
}

/* ---------- Peek ---------- */

/** Idea → Paid, the project's Stage marked: read from evidence, never typed. */
export function StageLadder({
  stage,
}: {
  stage: YourProject["project"]["stage"];
}) {
  const at = STAGE_ORDER.indexOf(stage);
  return (
    <ol className={styles["ladder"]} aria-label={`Stage: ${STAGE[stage].word}`}>
      {STAGE_ORDER.map((step, index) => (
        <li
          key={step}
          data-reached={index <= at ? "" : undefined}
          aria-current={index === at ? "step" : undefined}
        >
          {STAGE[step].word}
        </li>
      ))}
    </ol>
  );
}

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
      <StageLadder stage={item.project.stage} />
      {r ? <p className={styles["focus"]}>{r.focus}</p> : null}
      {r && r.connected.length ? (
        <div className={styles["peekCharts"]}>
          {measureViews(r).map((view) => (
            <MeasureCell
              key={view.key}
              view={view}
              height={36}
              title={item.project.name}
              named
            />
          ))}
        </div>
      ) : (
        <PeekNote>
          No source is connected, so there is nothing to chart.{" "}
          <Link href={SOURCES_HREF}>Connect a source</Link>
        </PeekNote>
      )}
      {r && r.connected.length ? (
        <PeekNote>
          {times(r.connected.length, "source")} read. Every chart is what they
          wrote; nothing here is typed.
        </PeekNote>
      ) : null}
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
