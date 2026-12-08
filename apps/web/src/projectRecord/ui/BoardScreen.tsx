"use client";

// Projects: the one screen for running every project at once. Top to bottom:
// how the portfolio stands (one bar, by condition), the calls only a person
// can make (answered here), then every project as a row of marks.

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";

import type { PortfolioRowView, TodayView } from "../contracts";

import { Composer } from "./Composer";
import { CrewSheet, RunSheet, RunsList, useCrew } from "./Coordination";
import { BoardExtras } from "./Extras";
import { Fold } from "./Fold";
import styles from "./Record.module.css";
import { SearchField, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import {
  ChangeArrow,
  changeOf,
  closedThisWeek,
  CONDITION_MEANS,
  CONDITION_WORD,
  CONDITIONS,
  conditionOf,
  NO_CHANGE,
  seriousCount,
  openCount,
  sumSeries,
  TrendLine,
  trendSeries,
  weekChange,
  type Change,
  type Condition,
} from "./signals";
import { ago, STAGE_WORD } from "./words";
import { Workbench } from "./Workbench";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Layers3 } from "@/icons";

const createdSchema = z.object({ project: z.object({ id: z.string() }) });

const ORDER = new Map(CONDITIONS.map((c, index) => [c, index]));

/** Others' work since this person last opened each project. */
function changesOf(view: TodayView): Map<string, Change> {
  const byProject = new Map<string, TodayView["lately"][number]["event"][]>();
  for (const item of view.lately) {
    const seen = view.seen[item.project.id] ?? null;
    if (seen !== null && item.event.recordedAt <= seen) {
      continue;
    }
    const events = byProject.get(item.project.id) ?? [];
    events.push(item.event);
    byProject.set(item.project.id, events);
  }
  return new Map(
    [...byProject.entries()].map(([id, events]) => [id, changeOf(events)]),
  );
}

/* The portfolio in one bar: how many projects stand in each condition. */

function Standing({
  rows,
  filter,
  onFilter,
}: {
  rows: readonly PortfolioRowView[];
  filter: Condition | null;
  onFilter: (condition: Condition | null) => void;
}) {
  const counts = CONDITIONS.map((condition) => ({
    condition,
    count: rows.filter((row) => conditionOf(row) === condition).length,
  })).filter((entry) => entry.count > 0);
  const live = rows.filter(
    (row) => row.project.status === "active" && row.state.stage !== "idea",
  );
  const stages = (["paid", "used", "live", "building"] as const)
    .map((stage) => ({
      stage,
      count: live.filter((row) => row.state.stage === stage).length,
    }))
    .filter((entry) => entry.count > 0);
  const active = rows.filter((row) => row.project.status === "active").length;
  return (
    <div className={styles["standing"]}>
      <div className={styles["standingBar"]} aria-hidden>
        {counts
          .filter((e) => e.condition !== "paused" && e.condition !== "archived")
          .map((entry) => (
            <span
              key={entry.condition}
              className={styles["standingPart"]}
              data-condition={entry.condition}
              data-dim={filter && filter !== entry.condition ? "" : undefined}
              style={{ flexGrow: entry.count }}
            />
          ))}
      </div>
      <div
        className={styles["standingKeys"]}
        role="group"
        aria-label="Show projects by condition"
      >
        {counts.map((entry) => (
          <Button
            key={entry.condition}
            variant="ghost"
            size="xs"
            className={styles["standingKey"]}
            data-condition={entry.condition}
            aria-pressed={filter === entry.condition}
            title={CONDITION_MEANS[entry.condition]}
            onClick={() =>
              onFilter(filter === entry.condition ? null : entry.condition)
            }
          >
            <span className={styles["standingDot"]} aria-hidden />
            <span className={styles["standingCount"]}>{entry.count}</span>
            {CONDITION_WORD[entry.condition]}
          </Button>
        ))}
        <span className={styles["standingStages"]}>
          {stages.length
            ? stages
                .map((e) => `${e.count} ${STAGE_WORD[e.stage].toLowerCase()}`)
                .join(" · ")
            : "None live yet"}
          {" of "}
          {active}
        </span>
      </div>
      <PortfolioTrend rows={rows} />
    </div>
  );
}

/** All open work across the portfolio over 30 days, and what got done this week. */
function PortfolioTrend({ rows }: { rows: readonly PortfolioRowView[] }) {
  const active = rows.filter((row) => row.project.status === "active");
  const open = sumSeries(
    active.map((row) => trendSeries(row.trend, "open", 30)),
    30,
  );
  const serious = active.reduce((n, row) => n + seriousCount(row.state), 0);
  const done = active.reduce((n, row) => n + closedThisWeek(row.trend), 0);
  const changes = active.map((row) => weekChange(row.trend, "open"));
  const known = changes.filter((c): c is number => c !== null);
  const change = known.length ? known.reduce((a, b) => a + b, 0) : null;
  return (
    <div className={styles["portfolioTrend"]}>
      <span className={styles["trendFact"]}>
        <strong>
          {active.reduce((n, row) => n + openCount(row.state), 0)}
        </strong>{" "}
        open
        {serious ? (
          <span data-tone="fail"> · {serious} serious</span>
        ) : null}{" "}
        <ChangeArrow change={change} goodWhen="down" />
      </span>
      <span className={styles["trendFact"]}>
        <strong>{done}</strong> done this week
      </span>
      <span className={styles["trendChart"]}>
        <TrendLine values={open} label="Open work across projects, 30 days" />
      </span>
    </div>
  );
}

/* The calls only a person can make, answered without leaving. */

interface Call {
  readonly key: string;
  readonly row: PortfolioRowView;
  readonly loopId: string;
  readonly title: string;
  readonly since: string;
  /** Handed to you to do, rather than a question to answer. */
  readonly handed: boolean;
  /** An agent asking to cross a line: approved or declined, not answered. */
  readonly request: boolean;
}

function callsOf(rows: readonly PortfolioRowView[], you: string): Call[] {
  const active = rows.filter((row) => row.project.status === "active");
  const asks = active.flatMap((row) =>
    row.state.attention.flatMap((attention) =>
      attention.why === "needs-person" && attention.loopId
        ? [
            {
              key: `${row.project.id}:${attention.loopId}`,
              row,
              loopId: attention.loopId,
              title: attention.title,
              since: attention.since,
              handed: false,
              request: attention.kind === "request",
            },
          ]
        : [],
    ),
  );
  const asked = new Set(asks.map((call) => call.loopId));
  const handed = active.flatMap((row) =>
    row.state.assigned.flatMap((item) =>
      item.holderId === you && item.label === null && !asked.has(item.loopId)
        ? [
            {
              key: `${row.project.id}:${item.loopId}`,
              row,
              loopId: item.loopId,
              title: item.title,
              since: "",
              handed: true,
              request: false,
            },
          ]
        : [],
    ),
  );
  return [...asks.sort((a, b) => a.since.localeCompare(b.since)), ...handed];
}

function Calls({
  calls,
  onChange,
}: {
  calls: readonly Call[];
  onChange: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  async function close(call: Call, outcome: "done" | "dropped") {
    try {
      await recordClient.loop(call.row.project.id, call.loopId, {
        action: "close",
        outcome,
        evidence: [],
      });
      say({
        text: call.request
          ? outcome === "done"
            ? "Approved"
            : "Declined"
          : outcome === "done"
            ? "Done"
            : "Dropped",
        irreversible: true,
      });
      onChange();
    } catch (error) {
      say({
        text: error instanceof Error ? error.message : "Couldn’t drop it.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
    }
  }
  return (
    <section className={styles["calls"]} aria-labelledby="calls-title">
      <h2 id="calls-title" className={styles["callsTitle"]}>
        Your call <span className={styles["count"]}>{calls.length}</span>
      </h2>
      <ul className={styles["callList"]}>
        {calls.map((call) => {
          const isOpen = open === call.key;
          return (
            <li key={call.key} className={styles["call"]}>
              <div className={styles["callLine"]}>
                <Link
                  href={`/app/p/${call.row.project.id}`}
                  className={styles["callProject"]}
                >
                  {call.row.project.name}
                </Link>
                <span className={styles["callTitle"]}>{call.title}</span>
                <span className={styles["callWhen"]}>
                  {call.handed ? "Handed to you" : ago(call.since)}
                </span>
                <span className={styles["callActions"]}>
                  {call.handed || call.request ? (
                    <Button size="xs" onClick={() => void close(call, "done")}>
                      {call.request ? "Approve" : "Done"}
                    </Button>
                  ) : (
                    <Button
                      size="xs"
                      variant={isOpen ? "secondary" : "primary"}
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : call.key)}
                    >
                      Answer
                    </Button>
                  )}
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => void close(call, "dropped")}
                  >
                    {call.request ? "Decline" : "Drop"}
                  </Button>
                </span>
              </div>
              {isOpen ? (
                <Composer
                  projectId={call.row.project.id}
                  resolves={{ id: call.loopId, title: call.title }}
                  autoFocus
                  onDone={() => {
                    setOpen(null);
                    onChange();
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* Creating a project. */

function NewProject({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [working, setWorking] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    setWorking(true);
    try {
      const response = await recordClient.create(name.trim(), line.trim());
      const id =
        createdSchema.safeParse(await response.json()).data?.project.id ?? null;
      say({ text: `${name.trim()} created`, irreversible: true });
      onClose();
      if (id) {
        router.push(`/app/p/${id}`);
      }
    } catch (error) {
      say({
        text: error instanceof Error ? error.message : "Couldn’t create it.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
      setWorking(false);
    }
  }
  return (
    <Sheet title="New project" locked={working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        onSubmit={(event) => void submit(event)}
      >
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>Name</Field.Label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              autoFocus
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>What it is</Field.Label>
            <Input
              value={line}
              onChange={(event) => setLine(event.target.value)}
              maxLength={240}
              placeholder="One line"
            />
          </Field.Root>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>Private. You choose who sees it.</p>
          <Button
            type="submit"
            status={working ? "pending" : "idle"}
            working="Creating"
            disabled={!name.trim()}
          >
            Create
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/* The screen. */

/** Runs shown before the rest fold away. */
const RUNS_SHOWN = 3;

export function BoardScreen() {
  const { state, reload } = useRecordRead(recordClient.today, "board", 20_000);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Condition | null>(null);
  const [creating, setCreating] = useState(false);
  const [crewOpen, setCrewOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const runs = useRecordRead(recordClient.runs, "runs", 20_000);
  const crew = useCrew();

  const view = state.kind === "ready" ? state.data : null;
  const changes = useMemo(
    () => (view ? changesOf(view) : new Map<string, Change>()),
    [view],
  );
  const rows = useMemo(() => {
    if (!view) {
      return [];
    }
    return view.portfolio
      .filter((row) => {
        const condition = conditionOf(row);
        return filter
          ? condition === filter
          : condition !== "paused" && condition !== "archived";
      })
      .sort(
        (a, b) =>
          (ORDER.get(conditionOf(a)) ?? 0) - (ORDER.get(conditionOf(b)) ?? 0) ||
          (changes.get(b.project.id) ?? NO_CHANGE).total -
            (changes.get(a.project.id) ?? NO_CHANGE).total ||
          a.project.name.localeCompare(b.project.name),
      );
  }, [view, filter, changes]);
  const calls = useMemo(
    () => (view ? callsOf(view.portfolio, view.you) : []),
    [view],
  );
  const groups = useMemo(
    () =>
      [
        ...new Set(view?.portfolio.flatMap((row) => row.project.groups) ?? []),
      ].sort(),
    [view],
  );
  // Runs still going and schedules; a finished one-off has said what it had
  // to as a check on each project.
  const liveRuns = (runs.state.kind === "ready" ? runs.state.data.runs : [])
    .filter(
      ({ run, items }) =>
        run.every !== null ||
        items.some((i) => i.status === "waiting" || i.status === "running"),
    )
    .slice(0, 6);
  const crewPeople =
    crew.state.kind === "ready" ? crew.state.data.people : null;
  const people =
    crewPeople && view
      ? { ...crewPeople, ...view.people }
      : (view?.people ?? crewPeople ?? {});

  if (state.kind === "closed") {
    return (
      <Empty
        variant="gated"
        title="Not on for this account yet"
        action={{ label: "Your projects", href: "/app" }}
      />
    );
  }

  return (
    <div className={styles["board"]}>
      <header className={styles["boardHead"]}>
        <h1 className={styles["boardTitle"]}>Projects</h1>
        <SearchField query={query} onQuery={setQuery} />
        <div className={styles["boardActions"]}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setCrewOpen(true)}
          >
            People
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setRunning(true)}
          >
            Run a skill
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            New project
          </Button>
        </div>
      </header>

      {state.kind === "failed" ? (
        <Empty
          variant="error"
          title="Didn’t load"
          description={state.message}
          action={
            <Button size="sm" variant="secondary" onClick={() => void reload()}>
              Try again
            </Button>
          }
        />
      ) : query.trim().length >= 2 ? (
        <SearchResults query={query} />
      ) : (
        <>
          {state.kind === "ready" && state.stale ? (
            <p className={styles["stale"]} role="status">
              {state.stale} Showing the last read.
            </p>
          ) : null}
          {view ? (
            <Standing
              rows={view.portfolio}
              filter={filter}
              onFilter={setFilter}
            />
          ) : (
            <Skeleton className={styles["standingSkeleton"]} />
          )}
          {calls.length && !filter ? (
            <Calls calls={calls} onChange={() => void reload()} />
          ) : view && !filter ? (
            <p className={styles["allClear"]} role="status">
              Nothing needs you.
            </p>
          ) : null}
          {liveRuns.length && !filter ? (
            <section className={styles["calls"]} aria-labelledby="runs-title">
              <h2 id="runs-title" className={styles["callsTitle"]}>
                Runs <span className={styles["count"]}>{liveRuns.length}</span>
              </h2>
              <RunsList
                runs={liveRuns.slice(0, RUNS_SHOWN)}
                people={people}
                onChange={() => void runs.reload()}
              />
              {liveRuns.length > RUNS_SHOWN ? (
                <Fold
                  id="more-runs"
                  title={`${liveRuns.length - RUNS_SHOWN} more runs`}
                  icon={<Layers3 size={16} />}
                >
                  <RunsList
                    runs={liveRuns.slice(RUNS_SHOWN)}
                    people={people}
                    onChange={() => void runs.reload()}
                  />
                </Fold>
              ) : null}
            </section>
          ) : null}
          {view ? (
            <BoardExtras
              view={view}
              reload={async () => {
                await reload();
              }}
            />
          ) : null}
          <div className={styles["boardTools"]}>
            <div
              className={styles["standingKeys"]}
              role="group"
              aria-label="Show"
            >
              {(["projects", "groups"] as const).map((mode) => (
                <Button
                  key={mode}
                  variant="ghost"
                  size="xs"
                  className={styles["standingKey"]}
                  aria-pressed={grouped === (mode === "groups")}
                  onClick={() => setGrouped(mode === "groups")}
                >
                  {mode === "groups" ? "By group" : "All projects"}
                </Button>
              ))}
            </div>
          </div>
          <Workbench
            grouped={grouped}
            rows={rows}
            people={view?.people ?? {}}
            changes={changes}
            loading={state.kind === "loading"}
            empty={
              <Empty
                title={
                  filter
                    ? `None ${CONDITION_WORD[filter].toLowerCase()}`
                    : "No projects yet"
                }
                description={
                  filter
                    ? undefined
                    : "Create one, or give an agent a key and let it bring yours in."
                }
                size="sm"
                action={
                  filter ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setFilter(null)}
                    >
                      Show all
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setCreating(true)}>
                      New project
                    </Button>
                  )
                }
              />
            }
          />
        </>
      )}

      {creating ? (
        <NewProject
          onClose={() => {
            setCreating(false);
            void reload();
          }}
        />
      ) : null}
      {crewOpen ? (
        <CrewSheet
          projects={view?.portfolio.map((row) => row.project) ?? []}
          onClose={() => setCrewOpen(false)}
        />
      ) : null}
      {running ? (
        <RunSheet
          groups={groups}
          onClose={() => {
            setRunning(false);
            void runs.reload();
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}
