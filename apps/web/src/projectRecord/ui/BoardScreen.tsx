"use client";

// Projects: the one screen for running every project at once. Top to bottom:
// how the portfolio stands (one bar, by condition), the calls only a person
// can make (answered here), then every project as a row of marks.

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";

import type { PortfolioRowView, TodayView } from "../contracts";

import { AgentKeys } from "./AgentKeys";
import { Composer } from "./Composer";
import styles from "./Record.module.css";
import { SearchField, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import {
  changeOf,
  CONDITION_MEANS,
  CONDITION_WORD,
  CONDITIONS,
  conditionOf,
  NO_CHANGE,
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
}

function callsOf(rows: readonly PortfolioRowView[]): Call[] {
  return rows
    .filter((row) => row.project.status === "active")
    .flatMap((row) =>
      row.state.attention.flatMap((attention) =>
        attention.why === "needs-person" && attention.loopId
          ? [
              {
                key: `${row.project.id}:${attention.loopId}`,
                row,
                loopId: attention.loopId,
                title: attention.title,
                since: attention.since,
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => a.since.localeCompare(b.since));
}

function Calls({
  calls,
  onChange,
}: {
  calls: readonly Call[];
  onChange: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  async function drop(call: Call) {
    try {
      await recordClient.loop(call.row.project.id, call.loopId, {
        action: "close",
        outcome: "dropped",
        evidence: [],
      });
      say({ text: "Dropped", irreversible: true });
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
                <span className={styles["callWhen"]}>{ago(call.since)}</span>
                <span className={styles["callActions"]}>
                  <Button
                    size="xs"
                    variant={isOpen ? "secondary" : "primary"}
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : call.key)}
                  >
                    Answer
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => void drop(call)}
                  >
                    Drop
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
          <p className={sheet["promise"]}>Private until you publish.</p>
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

export function BoardScreen() {
  const { state, reload } = useRecordRead(recordClient.today, "board", 20_000);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Condition | null>(null);
  const [creating, setCreating] = useState(false);
  const [agents, setAgents] = useState(false);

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
  const calls = useMemo(() => (view ? callsOf(view.portfolio) : []), [view]);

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
          <Button size="sm" variant="secondary" onClick={() => setAgents(true)}>
            Agents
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
          ) : null}
          <Workbench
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
      {agents ? (
        <Sheet title="Agents" onClose={() => setAgents(false)}>
          <AgentKeys
            projects={view?.portfolio.map((row) => row.project) ?? []}
          />
        </Sheet>
      ) : null}
    </div>
  );
}
