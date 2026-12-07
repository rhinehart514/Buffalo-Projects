"use client";

// The portfolio as a workbench: one row per project, every column a small
// picture of one side of it (stage, what needs someone, the next step, open
// work by severity, every check, two weeks of activity), sortable, and each
// row opens in place to the whole of it.

import type { Severity } from "@buffalo/schema";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { checkName, type People, type PortfolioRowView } from "../contracts";

import { recordClient, useRecordRead } from "./recordClient";
import { ago, kindWord, plural, STAGE_WORD, whoDid } from "./words";
import styles from "./Workbench.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";

type ColumnKey =
  | "project"
  | "stage"
  | "attention"
  | "next"
  | "work"
  | "checks"
  | "activity"
  | "moved"
  | "agents"
  | "people"
  | "sources";

interface Column {
  readonly key: ColumnKey;
  readonly header: string;
  /** What a header says to a screen reader when the header is short. */
  readonly full?: string;
  /** Sorts high to low first: counts, dates, severity. */
  readonly desc?: boolean;
  readonly sort: (row: PortfolioRowView) => string | number | null;
}

const STAGES = ["idea", "building", "live", "used", "paid"] as const;
const SEVERITIES: readonly (Severity | "unrated")[] = [
  "critical",
  "high",
  "medium",
  "low",
  "info",
  "unrated",
];
const SEVERITY_WORD: Readonly<Record<Severity | "unrated", string>> = {
  critical: "critical",
  high: "high",
  medium: "medium",
  low: "low",
  info: "info",
  unrated: "unrated",
};

function openTotal(row: PortfolioRowView): number {
  return SEVERITIES.reduce(
    (sum, s) => sum + (row.state.openBySeverity[s] ?? 0),
    0,
  );
}

/** Critical and high count most, then medium; the rest only break ties. */
function workWeight(row: PortfolioRowView): number {
  const by = row.state.openBySeverity;
  return (
    (by.critical ?? 0) * 10_000 +
    (by.high ?? 0) * 1_000 +
    (by.medium ?? 0) * 100 +
    openTotal(row)
  );
}

function urgent(row: PortfolioRowView) {
  return row.state.attention.filter((a) => a.why !== "quiet");
}

const COLUMNS: readonly Column[] = [
  {
    key: "project",
    header: "Project",
    sort: (r) => r.project.name.toLowerCase(),
  },
  {
    key: "stage",
    header: "Stage",
    desc: true,
    sort: (r) => STAGES.indexOf(r.state.stage),
  },
  {
    key: "attention",
    header: "Needs someone",
    desc: true,
    sort: (r) => urgent(r).length,
  },
  {
    key: "next",
    header: "Next step",
    sort: (r) => r.state.next?.title.toLowerCase() ?? null,
  },
  { key: "work", header: "Open work", desc: true, sort: workWeight },
  {
    key: "checks",
    header: "Checks",
    desc: true,
    sort: (r) =>
      r.state.checks.filter((c) => !c.simulated && c.result === "fail").length *
        100 +
      r.state.checks.length,
  },
  {
    key: "activity",
    header: "14 days",
    full: "Activity over the last 14 days",
    desc: true,
    sort: (r) => r.state.activity.reduce((a, b) => a + b, 0),
  },
  {
    key: "moved",
    header: "Moved",
    full: "Last moved",
    desc: true,
    sort: (r) => r.state.lastMovementAt,
  },
  {
    key: "agents",
    header: "Agents",
    full: "Agents at work today",
    desc: true,
    sort: (r) => r.state.activeAgents.length,
  },
  {
    key: "people",
    header: "People",
    desc: true,
    sort: (r) => r.project.memberIds.length,
  },
  {
    key: "sources",
    header: "Sources",
    desc: true,
    sort: (r) => r.state.sources.length,
  },
];

interface Sort {
  readonly key: ColumnKey;
  readonly desc: boolean;
}

function compare(
  left: string | number | null,
  right: string | number | null,
): number {
  if (left === right) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  // Every sort value is a word or a whole number, so numeric collation orders both.
  return String(left).localeCompare(String(right), "en-US", { numeric: true });
}

/* Cells. Each one is a small, complete answer, never a bare count. */

function StageCell({ row }: { row: PortfolioRowView }) {
  const reached = STAGES.indexOf(row.state.stage);
  return (
    <div className={styles["stage"]}>
      <span className={styles["ladder"]} aria-hidden>
        {STAGES.map((stage, index) => (
          <span
            key={stage}
            className={styles["rung"]}
            data-on={index <= reached ? "" : undefined}
          />
        ))}
      </span>
      <span>{STAGE_WORD[row.state.stage]}</span>
      {row.project.status === "active" ? null : (
        <span className={styles["muted"]}>
          {row.project.status === "paused" ? "Paused" : "Archived"}
        </span>
      )}
    </div>
  );
}

function AttentionCell({ row, now }: { row: PortfolioRowView; now: number }) {
  const items = urgent(row);
  const first = items[0];
  if (!first) {
    return row.state.quiet ? (
      <span className={styles["muted"]}>
        Quiet since {ago(row.state.lastMovementAt, now)}
      </span>
    ) : (
      <span className={styles["muted"]}>Nothing</span>
    );
  }
  return (
    <div className={styles["stack"]}>
      <span
        className={styles["clamp"]}
        data-tone={first.why === "failing" ? "fail" : "ask"}
      >
        {first.title}
      </span>
      {items.length > 1 ? (
        <span className={styles["muted"]}>and {items.length - 1} more</span>
      ) : null}
    </div>
  );
}

function NextCell({ row, people }: { row: PortfolioRowView; people: People }) {
  const next = row.state.next;
  if (!next) {
    return <span className={styles["muted"]}>None set</span>;
  }
  return (
    <div className={styles["stack"]}>
      <span className={styles["clamp"]}>{next.title}</span>
      <span className={styles["muted"]}>
        {next.claimedBy ? `Taken by ${whoDid(next.claimedBy, people)}` : "Open"}
      </span>
    </div>
  );
}

function WorkCell({ row }: { row: PortfolioRowView }) {
  const total = openTotal(row);
  if (!total) {
    return <span className={styles["muted"]}>Clear</span>;
  }
  const by = row.state.openBySeverity;
  const serious = (by.critical ?? 0) + (by.high ?? 0);
  const said = SEVERITIES.filter((s) => (by[s] ?? 0) > 0)
    .map((s) => `${by[s]} ${SEVERITY_WORD[s]}`)
    .join(", ");
  return (
    <div className={styles["stack"]} aria-label={`${total} open: ${said}`}>
      <span className={styles["bar"]} aria-hidden>
        {SEVERITIES.map((s) =>
          by[s] ? (
            <span
              key={s}
              className={styles["barPart"]}
              data-severity={s}
              style={{ flexGrow: by[s] }}
            />
          ) : null,
        )}
      </span>
      <span className={styles["workLine"]}>
        <span className={styles["figure"]}>{total}</span>
        {serious ? (
          <span data-tone="fail">
            {by.critical ? `${by.critical} critical` : ""}
            {by.critical && by.high ? ", " : ""}
            {by.high ? `${by.high} high` : ""}
          </span>
        ) : (
          <span className={styles["muted"]}>none serious</span>
        )}
      </span>
    </div>
  );
}

/** A score or a mark ("92", "✓") fits on the chip; a sentence waits for the hover. */
function checkValue(title: string): string {
  const value = title.split(": ").slice(1).join(": ").trim();
  return value.length <= 6 ? value : "";
}

function ChecksCell({ row }: { row: PortfolioRowView }) {
  if (!row.state.checks.length) {
    return <span className={styles["muted"]}>None yet</span>;
  }
  const real = row.state.checks.filter((check) => !check.simulated);
  const opinions = row.state.checks.filter((check) => check.simulated);
  return (
    <ul className={styles["chips"]} aria-label="Checks">
      {real.map((check) => {
        const value = checkValue(check.title);
        return (
          <li
            key={check.name}
            className={styles["chip"]}
            data-result={check.result}
            title={check.title}
          >
            {checkName(check.name)}
            {value ? (
              <span className={styles["chipValue"]}>{value}</span>
            ) : null}
            <span className={styles["srOnly"]}>, {check.result}</span>
          </li>
        );
      })}
      {opinions.length ? (
        <li
          className={styles["chip"]}
          data-result="opinion"
          title={opinions.map((check) => check.title).join("\n")}
        >
          {plural(opinions.length, "opinion")}
        </li>
      ) : null}
    </ul>
  );
}

function ActivityCell({ row }: { row: PortfolioRowView }) {
  const days = row.state.activity;
  const total = days.reduce((a, b) => a + b, 0);
  const peak = Math.max(1, ...days);
  return (
    <div className={styles["activity"]} aria-label={`${total} in 14 days`}>
      <svg
        className={styles["spark"]}
        viewBox="0 0 56 16"
        aria-hidden
        preserveAspectRatio="none"
      >
        {days.map((count, index) => {
          const height = count ? Math.max(2, (count / peak) * 16) : 1;
          return (
            <rect
              // Days have no id of their own; their place is their identity.

              key={index}
              x={index * 4}
              y={16 - height}
              width={3}
              height={height}
              data-empty={count ? undefined : ""}
            />
          );
        })}
      </svg>
      <span className={styles["figure"]}>{total}</span>
    </div>
  );
}

function AgentsCell({ row }: { row: PortfolioRowView }) {
  const agents = row.state.activeAgents;
  if (!agents.length) {
    return <span className={styles["muted"]}>None today</span>;
  }
  return (
    <div className={styles["stack"]}>
      <span className={styles["clamp"]}>{agents[0]?.label}</span>
      {agents.length > 1 ? (
        <span className={styles["muted"]}>and {agents.length - 1} more</span>
      ) : null}
    </div>
  );
}

function PeopleCell({
  row,
  people,
}: {
  row: PortfolioRowView;
  people: People;
}) {
  return (
    <span className={styles["faces"]}>
      {row.project.memberIds.slice(0, 4).map((uid) => (
        <Face
          key={uid}
          size={22}
          person={
            people[uid] ?? { name: "Someone", initials: "?", photo: null }
          }
        />
      ))}
      <span className={styles["srOnly"]}>
        {row.project.memberIds
          .map((uid) => people[uid]?.name ?? "Someone")
          .join(", ")}
      </span>
    </span>
  );
}

function SourcesCell({ row }: { row: PortfolioRowView }) {
  const sources = row.state.sources;
  if (!sources.length) {
    return <span className={styles["muted"]}>None</span>;
  }
  const site = sources.find((s) => s.kind === "site");
  const lead = site ?? sources[0];
  const shown = lead
    ? lead.kind === "site"
      ? lead.label.replace(/^https?:\/\//u, "").replace(/\/$/u, "")
      : lead.label
    : "";
  return (
    <div className={styles["stack"]}>
      <span className={styles["clamp"]}>{shown}</span>
      {sources.length > 1 ? (
        <span className={styles["muted"]}>
          {sources
            .filter((s) => s !== lead)
            .map((s) => s.kind)
            .join(", ")}
        </span>
      ) : null}
    </div>
  );
}

/* The whole of one project, opened in place under its row. */

const SEVERITY_RANK: Readonly<Record<Severity | "unrated", number>> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
  unrated: 5,
};

function Opened({ projectId, now }: { projectId: string; now: number }) {
  const read = useMemo(() => () => recordClient.brief(projectId), [projectId]);
  const { state } = useRecordRead(read, `workbench-${projectId}`);
  if (state.kind === "loading") {
    return (
      <div className={styles["opened"]} aria-busy="true">
        <Skeleton className={styles["openedSkeleton"]} />
      </div>
    );
  }
  if (state.kind !== "ready") {
    return (
      <div className={styles["opened"]}>
        <p className={styles["muted"]}>
          This project didn’t load. Open its page.
        </p>
      </div>
    );
  }
  const brief = state.data;
  const work = [...brief.openLoops]
    .filter((loop) => loop.needs === "any")
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity ?? "unrated"] -
          SEVERITY_RANK[b.severity ?? "unrated"] ||
        b.openedAt.localeCompare(a.openedAt),
    );
  const asks = brief.openLoops.filter((loop) => loop.needs === "person");
  const latest = brief.recent
    .filter(
      (e) => !["loop", "focus", "source", "project", "check"].includes(e.kind),
    )
    .slice(0, 6);
  return (
    <div className={styles["opened"]}>
      <section className={styles["pane"]}>
        <h3 className={styles["paneTitle"]}>
          Open work · {work.length}
          {asks.length
            ? ` · ${plural(asks.length, "question")} for a person`
            : ""}
        </h3>
        <ul className={styles["paneList"]}>
          {[...asks, ...work].slice(0, 8).map((loop) => (
            <li key={loop.id} className={styles["paneItem"]}>
              <span
                className={styles["severity"]}
                data-severity={
                  loop.needs === "person" ? "ask" : (loop.severity ?? "unrated")
                }
              >
                {loop.needs === "person"
                  ? "Ask"
                  : loop.severity
                    ? SEVERITY_WORD[loop.severity]
                    : kindWord(loop.kind === "task" ? "task" : "finding")}
              </span>
              <span className={styles["clamp"]}>{loop.title}</span>
            </li>
          ))}
          {work.length + asks.length === 0 ? (
            <li className={styles["muted"]}>Nothing open.</li>
          ) : null}
        </ul>
      </section>
      <section className={styles["pane"]}>
        <h3 className={styles["paneTitle"]}>
          Checks · {brief.state.checks.length}
        </h3>
        <ul className={styles["paneList"]}>
          {brief.state.checks.map((check) => (
            <li key={check.name} className={styles["paneItem"]}>
              <span
                className={styles["severity"]}
                data-severity={
                  check.simulated
                    ? "unrated"
                    : check.result === "fail"
                      ? "critical"
                      : check.result === "warn"
                        ? "medium"
                        : "pass"
                }
              >
                {check.simulated
                  ? "Opinion"
                  : check.result === "pass"
                    ? "Pass"
                    : check.result === "warn"
                      ? "Warn"
                      : "Fail"}
              </span>
              <span className={styles["clamp"]}>{check.title}</span>
              <span className={styles["muted"]}>{ago(check.at, now)}</span>
            </li>
          ))}
          {brief.state.checks.length === 0 ? (
            <li className={styles["muted"]}>No checks recorded.</li>
          ) : null}
        </ul>
      </section>
      <section className={styles["pane"]}>
        <h3 className={styles["paneTitle"]}>Latest</h3>
        <ul className={styles["paneList"]}>
          {latest.map((event) => (
            <li key={event.id} className={styles["paneItem"]}>
              <span className={styles["kind"]}>{kindWord(event.kind)}</span>
              <span className={styles["clamp"]}>{event.title}</span>
              <span className={styles["muted"]}>{ago(event.at, now)}</span>
            </li>
          ))}
        </ul>
        <div className={styles["paneFoot"]}>
          {brief.sources
            .filter((s) => s.kind === "site")
            .map((s) => (
              <a
                key={s.id}
                href={s.label}
                className={styles["paneLink"]}
                target="_blank"
                rel="noreferrer"
              >
                {s.label.replace(/^https?:\/\//u, "").replace(/\/$/u, "")}
              </a>
            ))}
          <Link href={`/app/p/${projectId}`} className={styles["paneLink"]}>
            Open the whole project
          </Link>
        </div>
      </section>
    </div>
  );
}

/* The table. */

export function Workbench({
  rows,
  people,
  loading,
  empty,
}: {
  rows: readonly PortfolioRowView[];
  people: People;
  loading: boolean;
  empty: ReactNode;
}) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const frame = useRef<HTMLDivElement>(null);
  // An opened project spans what the frame shows, not the table's full width.
  useEffect(() => {
    const node = frame.current;
    if (!node) {
      return undefined;
    }
    const observer = new ResizeObserver(() =>
      node.style.setProperty("--frame-width", `${node.clientWidth}px`),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const now = Date.now();

  const sorted = useMemo(() => {
    if (!sort) {
      return rows;
    }
    const column = COLUMNS.find((c) => c.key === sort.key);
    if (!column) {
      return rows;
    }
    return [...rows].sort((a, b) => {
      const left = column.sort(a);
      const right = column.sort(b);
      // Empty values sort last either way.
      if (left === null || right === null) {
        return compare(left, right);
      }
      return sort.desc ? compare(right, left) : compare(left, right);
    });
  }, [rows, sort]);

  function toggleSort(column: Column) {
    setSort((current) => {
      const first = column.desc ?? false;
      if (current?.key !== column.key) {
        return { key: column.key, desc: first };
      }
      return current.desc === first ? { key: column.key, desc: !first } : null;
    });
  }

  function toggleOpen(id: string) {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const cell = (key: ColumnKey, row: PortfolioRowView): ReactNode => {
    switch (key) {
      case "project":
        return null;
      case "stage":
        return <StageCell row={row} />;
      case "attention":
        return <AttentionCell row={row} now={now} />;
      case "next":
        return <NextCell row={row} people={people} />;
      case "work":
        return <WorkCell row={row} />;
      case "checks":
        return <ChecksCell row={row} />;
      case "activity":
        return <ActivityCell row={row} />;
      case "moved":
        return (
          <span data-tone={row.state.quiet ? "quiet" : undefined}>
            {ago(row.state.lastMovementAt, now)}
          </span>
        );
      case "agents":
        return <AgentsCell row={row} />;
      case "people":
        return <PeopleCell row={row} people={people} />;
      case "sources":
        return <SourcesCell row={row} />;
    }
  };

  return (
    <div ref={frame} className={styles["frame"]}>
      <table
        className={styles["table"]}
        aria-label="Projects"
        aria-busy={loading}
      >
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={styles["head"]}
                data-col={column.key}
                aria-sort={
                  sort?.key === column.key
                    ? sort.desc
                      ? "descending"
                      : "ascending"
                    : undefined
                }
              >
                <Button
                  variant="ghost"
                  size="xs"
                  className={styles["sort"]}
                  onClick={() => toggleSort(column)}
                  aria-label={`Sort by ${column.full ?? column.header}`}
                >
                  {column.header}
                  {sort?.key === column.key ? (
                    <Icon
                      name="chevronDown"
                      size={12}
                      className={sort.desc ? undefined : styles["up"]}
                    />
                  ) : null}
                </Button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 8 }, (_, index) => (
                <tr key={index} className={styles["row"]}>
                  {COLUMNS.map((column) => (
                    <td
                      key={column.key}
                      className={styles["cell"]}
                      data-col={column.key}
                    >
                      <Skeleton className={styles["skeleton"]} />
                    </td>
                  ))}
                </tr>
              ))
            : sorted.map((row) => {
                const isOpen = opened.has(row.project.id);
                return (
                  <Fragment key={row.project.id}>
                    <tr
                      className={styles["row"]}
                      data-open={isOpen ? "" : undefined}
                    >
                      <th
                        scope="row"
                        className={styles["cell"]}
                        data-col="project"
                      >
                        <div className={styles["project"]}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className={styles["toggle"]}
                            aria-expanded={isOpen}
                            aria-label={`${isOpen ? "Close" : "Open"} ${row.project.name} here`}
                            onClick={() => toggleOpen(row.project.id)}
                          >
                            <Icon
                              name={isOpen ? "chevronDown" : "chevronRight"}
                              size={14}
                            />
                          </Button>
                          <div className={styles["stack"]}>
                            <Link
                              href={`/app/p/${row.project.id}`}
                              className={styles["name"]}
                            >
                              {row.project.name}
                            </Link>
                            {row.project.line ? (
                              <span className={styles["line"]}>
                                {row.project.line}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </th>
                      {COLUMNS.filter((c) => c.key !== "project").map(
                        (column) => (
                          <td
                            key={column.key}
                            className={styles["cell"]}
                            data-col={column.key}
                          >
                            {cell(column.key, row)}
                          </td>
                        ),
                      )}
                    </tr>
                    {isOpen ? (
                      <tr className={styles["openedRow"]}>
                        <td
                          colSpan={COLUMNS.length}
                          className={styles["openedCell"]}
                        >
                          <Opened projectId={row.project.id} now={now} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
        </tbody>
      </table>
      {!loading && rows.length === 0 ? (
        <div className={styles["empty"]}>{empty}</div>
      ) : null}
    </div>
  );
}
