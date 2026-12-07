"use client";

// Every project as one row of marks: condition, stage, health, open work, what
// changed since you looked, the next step and momentum. Sortable by any of
// them; a row opens in place to what a person would act on.

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { People, PortfolioRowView } from "../contracts";
import { checkName } from "../contracts";

import { recordClient, useRecordRead } from "./recordClient";
import {
  ChangeMark,
  CONDITIONS,
  ConditionMark,
  conditionOf,
  HealthMark,
  NO_CHANGE,
  openCount,
  PulseMark,
  realChecks,
  SEVERITY_RANK,
  seriousCount,
  StageMark,
  stageRank,
  WorkMark,
  type Change,
} from "./signals";
import { ago, plural, whoDid } from "./words";
import styles from "./Workbench.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";

type ColumnKey =
  | "project"
  | "condition"
  | "stage"
  | "health"
  | "work"
  | "change"
  | "next"
  | "pulse";

interface Column {
  readonly key: ColumnKey;
  readonly header: string;
  /** Sorts high to low first. */
  readonly desc?: boolean;
  readonly sort: (row: PortfolioRowView, change: Change) => string | number;
}

const COLUMNS: readonly Column[] = [
  {
    key: "project",
    header: "Project",
    sort: (r) => r.project.name.toLowerCase(),
  },
  {
    key: "condition",
    header: "Condition",
    sort: (r) => CONDITIONS.indexOf(conditionOf(r)),
  },
  {
    key: "stage",
    header: "Stage",
    desc: true,
    sort: (r) => stageRank(r.state.stage),
  },
  {
    key: "health",
    header: "Health",
    sort: (r) => {
      const checks = realChecks(r.state);
      return checks.length
        ? 100 - checks.filter((c) => c.result === "fail").length * 10
        : 1000;
    },
  },
  {
    key: "work",
    header: "Open work",
    desc: true,
    sort: (r) => seriousCount(r.state) * 1000 + openCount(r.state),
  },
  {
    key: "change",
    header: "Since you looked",
    desc: true,
    sort: (_, c) => (c.failed + c.serious) * 1000 + c.total,
  },
  {
    key: "next",
    header: "Next",
    sort: (r) => r.state.next?.title.toLowerCase() ?? "~",
  },
  {
    key: "pulse",
    header: "Momentum",
    desc: true,
    sort: (r) => r.state.activity.reduce((a, b) => a + b, 0),
  },
];

interface Sort {
  readonly key: ColumnKey;
  readonly desc: boolean;
}

/* One project opened in place: what to act on, its checks, what is next. */

const OPENED_ITEMS = 7;

function Opened({ row, people }: { row: PortfolioRowView; people: People }) {
  const projectId = row.project.id;
  const read = useMemo(() => () => recordClient.brief(projectId), [projectId]);
  const { state } = useRecordRead(read, `board-${projectId}`);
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
        <p className={styles["muted"]}>Didn’t load. Open the project.</p>
      </div>
    );
  }
  const brief = state.data;
  const asks = brief.openLoops.filter((loop) => loop.needs === "person");
  const work = brief.openLoops
    .filter((loop) => loop.needs === "any")
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity ?? "unrated"] -
          SEVERITY_RANK[b.severity ?? "unrated"] ||
        b.openedAt.localeCompare(a.openedAt),
    );
  const room = Math.max(0, OPENED_ITEMS - asks.length);
  const hidden = work.length - Math.min(room, work.length);
  const checks = brief.state.checks.filter((check) => !check.simulated);
  const opinions = brief.state.checks.filter((check) => check.simulated);
  return (
    <div className={styles["opened"]}>
      <section className={styles["pane"]} aria-label="Open work">
        <ul className={styles["paneList"]}>
          {asks.map((loop) => (
            <li key={loop.id} className={styles["paneItem"]}>
              <span className={styles["tag"]} data-severity="ask">
                Your call
              </span>
              <span className={styles["clamp"]}>{loop.title}</span>
            </li>
          ))}
          {work.slice(0, room).map((loop) => (
            <li key={loop.id} className={styles["paneItem"]}>
              <span
                className={styles["tag"]}
                data-severity={loop.severity ?? "unrated"}
              >
                {loop.severity ?? (loop.kind === "task" ? "task" : "open")}
              </span>
              <span className={styles["clamp"]}>{loop.title}</span>
            </li>
          ))}
          {asks.length + work.length === 0 ? (
            <li className={styles["muted"]}>Nothing open.</li>
          ) : null}
        </ul>
        {hidden > 0 ? (
          <p className={styles["muted"]}>{hidden} more on the project</p>
        ) : null}
      </section>
      <section className={styles["pane"]} aria-label="Checks">
        <ul className={styles["paneList"]}>
          {checks.map((check) => (
            <li key={check.name} className={styles["paneItem"]}>
              <span className={styles["tag"]} data-result={check.result}>
                {check.result}
              </span>
              <span className={styles["clamp"]}>{check.title}</span>
              <span className={styles["muted"]}>{ago(check.at)}</span>
            </li>
          ))}
          {opinions.length ? (
            <li
              className={styles["paneItem"]}
              title={opinions.map((c) => c.title).join("\n")}
            >
              <span className={styles["tag"]}>opinion</span>
              <span className={styles["clamp"]}>
                {opinions.map((c) => checkName(c.name)).join(", ")}
              </span>
            </li>
          ) : null}
          {brief.state.checks.length === 0 ? (
            <li className={styles["muted"]}>No checks.</li>
          ) : null}
        </ul>
      </section>
      <section className={styles["pane"]} aria-label="Next">
        {brief.state.next ? (
          <p className={styles["nextLine"]}>
            <span className={styles["tag"]}>next</span>
            <span>
              {brief.state.next.title}
              {brief.state.next.claimedBy ? (
                <span className={styles["muted"]}>
                  {" "}
                  · {whoDid(brief.state.next.claimedBy, people)}
                </span>
              ) : null}
            </span>
          </p>
        ) : null}
        <div className={styles["paneFoot"]}>
          {brief.sources
            .filter((s) => s.kind === "site" && s.url)
            .map((s) => (
              <a
                key={s.id}
                href={s.url ?? undefined}
                className={styles["paneLink"]}
                target="_blank"
                rel="noreferrer"
              >
                {s.label.replace(/^https?:\/\//u, "").replace(/\/$/u, "")}
              </a>
            ))}
          <Link href={`/app/p/${projectId}`} className={styles["paneLink"]}>
            Open {row.project.name}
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
  changes,
  loading,
  empty,
}: {
  rows: readonly PortfolioRowView[];
  people: People;
  changes: ReadonlyMap<string, Change>;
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

  const sorted = useMemo(() => {
    const column = sort ? COLUMNS.find((c) => c.key === sort.key) : null;
    if (!sort || !column) {
      return rows;
    }
    const valueOf = (row: PortfolioRowView) =>
      String(column.sort(row, changes.get(row.project.id) ?? NO_CHANGE));
    return [...rows].sort((a, b) => {
      // Every sort value is a word or a whole number; numeric collation orders both.
      const order = valueOf(a).localeCompare(valueOf(b), "en-US", {
        numeric: true,
      });
      return sort.desc ? -order : order;
    });
  }, [rows, sort, changes]);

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

  function cell(key: ColumnKey, row: PortfolioRowView): ReactNode {
    switch (key) {
      case "project":
        return null;
      case "condition":
        return <ConditionMark condition={conditionOf(row)} />;
      case "stage":
        return <StageMark stage={row.state.stage} />;
      case "health":
        return <HealthMark state={row.state} />;
      case "work":
        return <WorkMark state={row.state} />;
      case "change":
        return <ChangeMark change={changes.get(row.project.id) ?? NO_CHANGE} />;
      case "next":
        return row.state.next ? (
          <span className={styles["clamp"]} title={row.state.next.title}>
            {row.state.next.title}
          </span>
        ) : (
          <span className={styles["muted"]}>None</span>
        );
      case "pulse":
        return <PulseMark state={row.state} />;
    }
  }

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
            ? ["a", "b", "c", "d", "e", "f"].map((slot) => (
                <tr key={slot} className={styles["row"]}>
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
                const fresh =
                  (changes.get(row.project.id) ?? NO_CHANGE).total > 0;
                return (
                  <Fragment key={row.project.id}>
                    <tr
                      className={styles["row"]}
                      data-open={isOpen ? "" : undefined}
                      data-fresh={fresh ? "" : undefined}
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
                          <span className={styles["names"]}>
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
                          </span>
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
                          <Opened row={row} people={people} />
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
      {!loading && rows.length > 0 ? (
        <p className={styles["foot"]}>{plural(rows.length, "project")}</p>
      ) : null}
    </div>
  );
}
