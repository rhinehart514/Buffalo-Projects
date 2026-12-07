"use client";

// One project, read in thirty seconds: the same marks as its row on the board,
// then the calls only a person can make, open work by severity, what was
// decided, and the history with agents' bursts folded into one line each.
// Everything for reference (checks in full, links, people, the public page)
// sits in the side.

import {
  taskDataSchema,
  type AgentPolicy,
  type Assignee,
  type RecordEvent,
  type RecordLoop,
  type SourceKind,
} from "@buffalo/schema";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { checkName, type BriefView, type PortfolioRowView } from "../contracts";

import { Composer } from "./Composer";
import {
  assigneeName,
  GroupsControl,
  HandControl,
  PolicyControl,
  RunSheet,
  useCrew,
} from "./Coordination";
import styles from "./Record.module.css";
import { SearchField, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
import {
  ChangeArrow,
  ChangeMark,
  changeOf,
  closedThisWeek,
  openCount,
  TrendLine,
  trendSeries,
  weekChange,
  ConditionMark,
  conditionOf,
  HealthMark,
  PulseMark,
  SEVERITY_RANK,
  StageMark,
  WorkMark,
} from "./signals";
import {
  ago,
  detailBeyond,
  kindWord,
  markOf,
  plural,
  STAGE_WORD,
  whoDid,
} from "./words";

import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";

type Who = "all" | "people" | "agents";

const LINK_KINDS: readonly {
  value: SourceKind;
  label: string;
  placeholder: string;
}[] = [
  { value: "repo", label: "Repo", placeholder: "owner/name" },
  { value: "site", label: "Site", placeholder: "example.com" },
  { value: "deploy", label: "Deploy", placeholder: "service name" },
  { value: "device", label: "Device", placeholder: "unit or fleet id" },
  { value: "store", label: "Store", placeholder: "Stripe account or shop" },
  { value: "business", label: "Business", placeholder: "registered name" },
  { value: "doc", label: "Doc", placeholder: "link" },
  { value: "tool", label: "Tool", placeholder: "tool/name" },
];

/** Open work shown before the rest folds away. */
const WORK_SHOWN = 6;
/** History rows shown at a time. */
const HISTORY_PAGE = 30;
/** An actor's events this close together read as one burst. */
const BURST_MS = 30 * 60_000;

const PUBLISHABLE = new Set([
  "note",
  "decision",
  "measure",
  "release",
  "deploy",
]);
/** The record's own bookkeeping never reaches the history. */
const BOOKKEEPING = new Set(["focus", "loop", "source", "project"]);

async function act(
  work: () => Promise<Response>,
  done: string,
  after: () => Promise<void>,
) {
  try {
    await work();
    say({ text: done, irreversible: true });
  } catch (error) {
    say({
      text: error instanceof Error ? error.message : "That didn’t go through.",
      look: "toast",
      tone: "failed",
      irreversible: true,
    });
  }
  await after();
}

function reportOf(loop: RecordLoop, brief: BriefView): string | null {
  return (
    brief.recent.find((event) => event.id === loop.openEventId)?.body ?? null
  );
}

function holderOf(loop: RecordLoop, brief: BriefView): string | null {
  if (!loop.claim || Date.parse(loop.claim.until) < Date.now()) {
    return null;
  }
  return whoDid(loop.claim.actor, brief.people);
}

function actorKey(event: RecordEvent): string {
  switch (event.actor.kind) {
    case "person":
      return `person:${event.actor.id}`;
    case "agent":
      return `agent:${event.actor.holderId}:${event.actor.label}`;
    case "source":
      return `source:${event.actor.sourceId}`;
    default:
      return `system:${event.actor.job}`;
  }
}

/** A run of one non-person actor's events, or one event on its own. */
interface Burst {
  readonly key: string;
  readonly events: readonly RecordEvent[];
}

/** People's entries stand alone; an agent's run of three or more folds into one. */
function burstsOf(events: readonly RecordEvent[]): Burst[] {
  const bursts: RecordEvent[][] = [];
  for (const event of events) {
    const last = bursts.at(-1);
    const head = last?.[0];
    const tail = last?.at(-1);
    if (
      last &&
      head &&
      tail &&
      event.actor.kind !== "person" &&
      actorKey(event) === actorKey(head) &&
      Math.abs(Date.parse(tail.recordedAt) - Date.parse(event.recordedAt)) <
        BURST_MS
    ) {
      last.push(event);
    } else {
      bursts.push([event]);
    }
  }
  return bursts.flatMap((run) =>
    run.length >= 3
      ? [{ key: `burst:${run[0]?.id ?? ""}`, events: run }]
      : run.map((event) => ({ key: event.id, events: [event] })),
  );
}

function burstLine(events: readonly RecordEvent[]): string {
  const counts = new Map<string, number>();
  for (const event of events) {
    const word = kindWord(event.kind).toLowerCase();
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word, n]) => plural(n, word))
    .join(", ");
}

/** An agent's report, cut to its first lines; a person's words in full. */
function quoteOf(event: RecordEvent): string | undefined {
  const body = detailBeyond(event.title, event.body);
  if (!body || event.actor.kind === "person") {
    return body;
  }
  return body.length > 200
    ? `${body.slice(0, 200).replace(/\s+\S*$/u, "")}…`
    : body;
}

/** A skill run's task: a job for its runner, whose result arrives as a check. */
function isRunJob(event: RecordEvent): boolean {
  return (
    event.kind === "task" &&
    taskDataSchema.safeParse(event.data).data?.run !== undefined
  );
}

function matches(event: RecordEvent, who: Who): boolean {
  if (who === "people") {
    return event.actor.kind === "person";
  }
  if (who === "agents") {
    return event.actor.kind !== "person";
  }
  return true;
}

/* Side: linking a repo, site, device or anything else. */

function LinkSource({
  projectId,
  onDone,
}: {
  projectId: string;
  onDone: () => Promise<void>;
}) {
  const [kind, setKind] = useState<SourceKind>("repo");
  const [ref, setRef] = useState("");
  const [working, setWorking] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ref.trim()) {
      return;
    }
    setWorking(true);
    await act(
      () => recordClient.attach(projectId, kind, ref.trim()),
      "Linked",
      onDone,
    );
    setRef("");
    setWorking(false);
  }
  return (
    <form
      className={styles["linkForm"]}
      onSubmit={(event) => void submit(event)}
    >
      <NativeSelect
        aria-label="Kind"
        value={kind}
        onChange={(event) =>
          setKind(
            LINK_KINDS.find((k) => k.value === event.target.value)?.value ??
              "repo",
          )
        }
      >
        {LINK_KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </NativeSelect>
      <Input
        aria-label="Address"
        value={ref}
        onChange={(event) => setRef(event.target.value)}
        placeholder={LINK_KINDS.find((k) => k.value === kind)?.placeholder}
      />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        status={working ? "pending" : "idle"}
        working="Linking"
        disabled={!ref.trim()}
      >
        Link
      </Button>
    </form>
  );
}

/* Side: what shows on the public page, chosen one entry at a time. */

function PublicSheet({
  brief,
  onClose,
  onChange,
}: {
  brief: BriefView;
  onClose: () => void;
  onChange: () => Promise<void>;
}) {
  const entries = brief.recent
    .filter((event) => PUBLISHABLE.has(event.kind))
    .slice(0, 20);
  // A switch moves the moment it is pressed; a failure moves it back.
  const [moved, setMoved] = useState<Readonly<Record<string, boolean>>>({});
  return (
    <Sheet title="Public page" onClose={onClose}>
      {/* A switch is a span to the drawer's swipe; this keeps taps on it. */}
      <div className={styles["agents"]} data-base-ui-swipe-ignore="">
        <p className={styles["hint"]}>
          {brief.project.visibility === "public"
            ? "Only what you switch on shows. Agents can’t."
            : "Private. What you switch on shows once it goes public."}
        </p>
        {entries.length === 0 ? (
          <p className={styles["hint"]}>Nothing to show yet.</p>
        ) : (
          <ul className={styles["list"]}>
            {entries.map((event) => (
              <li key={event.id} className={styles["item"]}>
                <span className={styles["itemName"]}>{event.title}</span>
                <Switch
                  label={event.title}
                  checked={moved[event.id] ?? event.published}
                  onChange={(next) => {
                    setMoved((current) => ({ ...current, [event.id]: next }));
                    void act(
                      () =>
                        recordClient.publish(
                          brief.project.id,
                          [event.id],
                          next,
                        ),
                      next ? "Shown" : "Hidden",
                      async () => {
                        await onChange();
                        setMoved((current) =>
                          Object.fromEntries(
                            Object.entries(current).filter(
                              ([id]) => id !== event.id,
                            ),
                          ),
                        );
                      },
                    );
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

/* The screen. */

export function ProjectRecordScreen({ projectId }: { projectId: string }) {
  const { state, reload } = useRecordRead(
    () => recordClient.brief(projectId),
    `brief:${projectId}`,
    15_000,
  );
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [who, setWho] = useState<Who>("all");
  const [shown, setShown] = useState(HISTORY_PAGE);
  const [allWork, setAllWork] = useState(false);
  const [linking, setLinking] = useState(false);
  const [publicSheet, setPublicSheet] = useState(false);
  const [running, setRunning] = useState(false);
  // Changes to the project show at once; the next read replaces them.
  const [draft, setDraft] = useState<{
    status?: "active" | "paused" | "archived";
    agents?: AgentPolicy;
    groups?: string[];
  }>({});
  const crew = useCrew();
  const portfolio = useRecordRead(recordClient.portfolio, "groups", 120_000);
  const crewData = crew.state.kind === "ready" ? crew.state.data : null;
  const knownGroups =
    portfolio.state.kind === "ready"
      ? [
          ...new Set(
            portfolio.state.data.projects.flatMap((r) => r.project.groups),
          ),
        ].sort()
      : [];
  const [sinceOpen, setSinceOpen] = useState<string | null | undefined>(
    undefined,
  );

  // "c" outside a text box puts the cursor in the composer.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (event.key === "c" && !typing && !event.metaKey && !event.ctrlKey) {
        const box = document.querySelector<HTMLTextAreaElement>(
          "textarea[data-composer]",
        );
        if (box) {
          event.preventDefault();
          box.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // "Since you looked" is measured once per visit, then this visit counts as looking.
  const ready = state.kind === "ready";
  useEffect(() => {
    if (!ready || sinceOpen !== undefined || state.kind !== "ready") {
      return undefined;
    }
    setSinceOpen(state.data.seen?.at ?? null);
    const timer = window.setTimeout(
      () => void recordClient.seen(projectId).catch(() => undefined),
      2500,
    );
    return () => window.clearTimeout(timer);
  }, [ready, sinceOpen, projectId, state]);

  const brief = state.kind === "ready" ? state.data : null;
  const history = useMemo(
    () =>
      brief
        ? burstsOf(
            brief.recent.filter(
              (event) =>
                !BOOKKEEPING.has(event.kind) &&
                !isRunJob(event) &&
                matches(event, who),
            ),
          )
        : [],
    [brief, who],
  );

  if (state.kind === "closed") {
    return (
      <Empty
        variant="gated"
        title="Not one of your projects"
        action={{ label: "Projects", href: "/app/portfolio" }}
      />
    );
  }
  if (state.kind === "failed") {
    return (
      <Empty
        variant="error"
        title="Didn’t load"
        description={state.message}
        action={
          <Button size="sm" onClick={() => void reload()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (!brief) {
    return (
      <DetailPage
        trail={[
          { label: "Projects", href: "/app/portfolio" },
          { label: "Project" },
        ]}
      >
        <DetailHead title={<Skeleton className="h-8 w-64" />} />
        <Skeleton className="h-64 w-full" />
      </DetailPage>
    );
  }

  const { project, people } = brief;
  const crewPeople = { ...(crewData?.people ?? {}), ...people };
  const row: PortfolioRowView = {
    project,
    state: brief.state,
    trend: brief.trend,
  };
  const handOn = (loop: RecordLoop, to: Assignee | null) =>
    void act(
      () => recordClient.hand(project.id, loop.id, to),
      to ? `Handed to ${assigneeName(to, crewPeople)}` : "Taken back",
      reloadNow,
    );
  const asks = brief.openLoops.filter((loop) => loop.needs === "person");
  const runsHere = brief.openLoops.filter((loop) => loop.run);
  const work = brief.openLoops
    .filter((loop) => loop.needs === "any" && !loop.run)
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity ?? "unrated"] -
          SEVERITY_RANK[b.severity ?? "unrated"] ||
        b.openedAt.localeCompare(a.openedAt),
    );
  const visibleWork = allWork ? work : work.slice(0, WORK_SHOWN);
  const foldedWork = work.length - visibleWork.length;
  const decisions = brief.recent.filter((event) => event.kind === "decision");
  const fresh = brief.recent.filter(
    (event) =>
      !BOOKKEEPING.has(event.kind) &&
      sinceOpen !== undefined &&
      (sinceOpen === null || event.recordedAt > sinceOpen) &&
      event.actor.kind !== "person",
  );
  const owners = project.memberIds.filter(
    (uid) => project.members[uid] === "owner",
  );
  const realChecks = brief.state.checks.filter((check) => !check.simulated);
  const opinions = brief.state.checks.filter((check) => check.simulated);
  const shownPublicly = brief.recent.filter((event) => event.published).length;
  const reloadNow = async () => {
    await reload();
  };
  const change = (
    patch: {
      status?: "active" | "paused" | "archived";
      agents?: AgentPolicy;
      groups?: string[];
    },
    done: string,
  ) => {
    setDraft((current) => ({ ...current, ...patch }));
    void act(
      () =>
        recordClient.update(project.id, {
          expectedRevision: project.revision,
          ...patch,
        }),
      done,
      async () => {
        await reload();
        setDraft((current) => ({
          status: patch.status === undefined ? current.status : undefined,
          agents: patch.agents === undefined ? current.agents : undefined,
          groups: patch.groups === undefined ? current.groups : undefined,
        }));
      },
    );
  };

  const loopAction = (
    loop: RecordLoop,
    change: Parameters<typeof recordClient.loop>[2],
    done: string,
  ) =>
    void act(
      () => recordClient.loop(project.id, loop.id, change),
      done,
      reloadNow,
    );

  return (
    <DetailPage
      trail={[
        { label: "Projects", href: "/app/portfolio" },
        { label: project.name },
      ]}
      actions={<SearchField query={query} onQuery={setQuery} />}
      side={
        <>
          <DetailProperties title="Trend">
            <TrendLine
              values={trendSeries(brief.trend, "open", 30)}
              label="Open work, 30 days"
            />
            <DetailProperty label="Open">
              {openCount(brief.state)}{" "}
              <ChangeArrow
                change={weekChange(brief.trend, "open")}
                goodWhen="down"
              />
            </DetailProperty>
            <DetailProperty label="Done this week">
              {closedThisWeek(brief.trend)}
            </DetailProperty>
            <DetailProperty label="Checks passing">
              {
                brief.state.checks.filter(
                  (c) => !c.simulated && c.result === "pass",
                ).length
              }
              {" of "}
              {brief.state.checks.filter((c) => !c.simulated).length}{" "}
              <ChangeArrow
                change={weekChange(brief.trend, "pass")}
                goodWhen="up"
              />
            </DetailProperty>
          </DetailProperties>
          <DetailProperties title="Checks">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setRunning(true)}
            >
              Run a skill
            </Button>
            {realChecks.length === 0 && opinions.length === 0 ? (
              <p className={styles["hint"]}>None yet.</p>
            ) : null}
            {realChecks.map((check) => (
              <DetailProperty key={check.name} label={checkName(check.name)}>
                <span
                  className={styles["checkLine"]}
                  data-result={check.result}
                >
                  {check.title.split(": ").slice(1).join(": ") || check.result}
                </span>
                <span className={styles["itemMeta"]}> {ago(check.at)}</span>
              </DetailProperty>
            ))}
            {opinions.length ? (
              <details className={styles["opinions"]}>
                <summary>{plural(opinions.length, "opinion")}</summary>
                <ul className={styles["list"]}>
                  {opinions.map((check) => (
                    <li key={check.name} className={styles["opinion"]}>
                      {check.title}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </DetailProperties>
          {brief.state.measures.length ? (
            <DetailProperties title="Numbers">
              {brief.state.measures.map((measure) => (
                <DetailProperty key={measure.name} label={measure.name}>
                  {measure.value}
                  {measure.unit ? ` ${measure.unit}` : ""}
                  {measure.target !== null ? ` / ${measure.target}` : ""}
                </DetailProperty>
              ))}
            </DetailProperties>
          ) : null}
          <DetailProperties title="Linked">
            <ul className={styles["list"]}>
              {brief.sources.map((source) => (
                <li key={source.id} className={styles["item"]}>
                  <span className={styles["itemName"]}>
                    {source.url ? (
                      <a href={source.url} rel="noreferrer" target="_blank">
                        {source.label.replace(/^https?:\/\//u, "")}
                      </a>
                    ) : (
                      source.label
                    )}
                  </span>
                  <Button
                    size="xs"
                    variant="ghost"
                    aria-label={`Unlink ${source.label}`}
                    onClick={() =>
                      void act(
                        () => recordClient.detach(project.id, source.id),
                        "Unlinked",
                        reloadNow,
                      )
                    }
                  >
                    Unlink
                  </Button>
                </li>
              ))}
            </ul>
            {linking ? (
              <LinkSource projectId={project.id} onDone={reloadNow} />
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setLinking(true)}
              >
                Link a repo, site or device
              </Button>
            )}
          </DetailProperties>
          <DetailProperties title="People">
            <div className={styles["people"]}>
              {owners.map((uid) => (
                <span key={uid} className={styles["person"]}>
                  <Face
                    person={
                      people[uid] ?? {
                        name: "Someone",
                        initials: "?",
                        photo: null,
                      }
                    }
                    size={22}
                  />
                  {people[uid]?.name ?? "Someone"}
                </span>
              ))}
            </div>
            {brief.state.activeAgents.map((agent) => (
              <DetailProperty
                key={`${agent.holderId}:${agent.label}`}
                label={agent.label}
              >
                {ago(agent.at)}
              </DetailProperty>
            ))}
          </DetailProperties>
          <DetailProperties title="Agents may">
            <PolicyControl
              policy={draft.agents ?? project.agents}
              memberIds={project.memberIds}
              people={crewPeople}
              onChange={(agents) => change({ agents }, "Saved")}
            />
          </DetailProperties>
          <DetailProperties title="Groups">
            <GroupsControl
              groups={draft.groups ?? project.groups}
              known={knownGroups}
              onChange={(groups) => change({ groups }, "Saved")}
            />
          </DetailProperties>
          <DetailProperties title="Status">
            <SegmentedControl
              label="Status"
              options={[
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
                { value: "archived", label: "Archived" },
              ]}
              value={draft.status ?? project.status}
              onValueChange={(status) =>
                change(
                  { status },
                  status === "active"
                    ? "Active"
                    : status === "paused"
                      ? "Paused"
                      : "Archived",
                )
              }
            />
            <DetailProperty label="Public">
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setPublicSheet(true)}
              >
                {project.visibility === "public"
                  ? `${STAGE_WORD[brief.state.publicStage]} · ${shownPublicly} shown`
                  : "Private"}
              </Button>
            </DetailProperty>
          </DetailProperties>
        </>
      }
    >
      <DetailHead title={project.name} lede={project.line || undefined} />
      <div className={styles["situation"]} aria-label="Where it stands">
        <ConditionMark condition={conditionOf(row)} />
        <StageMark stage={brief.state.stage} />
        <HealthMark state={brief.state} />
        <WorkMark state={brief.state} />
        <PulseMark state={brief.state} />
        {fresh.length ? <ChangeMark change={changeOf(fresh)} /> : null}
      </div>
      {state.kind === "ready" && state.stale ? (
        <p className={styles["stale"]} role="status">
          {state.stale} Showing the last read.
        </p>
      ) : null}

      {query.trim().length >= 2 ? (
        <SearchResults query={query} />
      ) : (
        <>
          <Composer
            projectId={project.id}
            compact
            onDone={() => void reload()}
          />

          {asks.length ? (
            <DetailSection id="calls" title="Your call" count={asks.length}>
              <DetailRows>
                {asks.map((loop) => (
                  <DetailRow
                    key={loop.id}
                    state="open"
                    title={loop.title}
                    onToggle={() => setOpen(open === loop.id ? null : loop.id)}
                    open={open === loop.id}
                    controls={`${loop.id}-body`}
                    meta={
                      <span className={styles["metaLine"]}>
                        <span>
                          {whoDid(loop.openedBy, people).split(",")[0]}
                        </span>
                        <span>{ago(loop.openedAt)}</span>
                      </span>
                    }
                  >
                    {open === loop.id ? (
                      <>
                        <HandControl
                          memberIds={project.memberIds}
                          crew={crewData}
                          current={loop.assignee}
                          kind="person-only"
                          onHand={(to) => handOn(loop, to)}
                        />
                        {reportOf(loop, brief) ? (
                          <p className={styles["body"]}>
                            {reportOf(loop, brief)}
                          </p>
                        ) : null}
                        <Composer
                          projectId={project.id}
                          resolves={{ id: loop.id, title: loop.title }}
                          autoFocus
                          onDone={() => {
                            setOpen(null);
                            void reload();
                          }}
                        />
                        <div className={styles["actions"]}>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              loopAction(
                                loop,
                                {
                                  action: "close",
                                  outcome: "dropped",
                                  evidence: [],
                                },
                                "Dropped",
                              )
                            }
                          >
                            Drop
                          </Button>
                        </div>
                      </>
                    ) : null}
                  </DetailRow>
                ))}
              </DetailRows>
            </DetailSection>
          ) : null}

          {runsHere.length ? (
            <p className={styles["runsHere"]}>
              <span className={styles["itemMeta"]}>Runs here</span>
              {runsHere.map((loop) => (
                <span key={loop.id} className={styles["runHere"]}>
                  {loop.run?.skill}
                  <span className={styles["itemMeta"]}>
                    {" · "}
                    {loop.assignee
                      ? assigneeName(loop.assignee, crewPeople)
                      : "anyone"}
                    {" · "}
                    {holderOf(loop, brief) ? "running" : "waiting"}
                  </span>
                </span>
              ))}
            </p>
          ) : null}
          <DetailSection id="work" title="Open work" count={work.length}>
            {work.length === 0 ? (
              <p className={styles["hint"]}>Clear.</p>
            ) : (
              <DetailRows>
                {visibleWork.map((loop) => {
                  const holder = holderOf(loop, brief);
                  return (
                    <DetailRow
                      key={loop.id}
                      state={holder ? "open" : "plain"}
                      title={
                        <span className={styles["workTitle"]}>
                          <span
                            className={styles["severity"]}
                            data-severity={loop.severity ?? "unrated"}
                          >
                            {loop.severity ??
                              (loop.kind === "task" ? "task" : "")}
                          </span>
                          {loop.title}
                        </span>
                      }
                      onToggle={() =>
                        setOpen(open === loop.id ? null : loop.id)
                      }
                      open={open === loop.id}
                      controls={`${loop.id}-body`}
                      meta={
                        <span className={styles["metaLine"]}>
                          <span>
                            {loop.assignee
                              ? `→ ${assigneeName(loop.assignee, crewPeople)}`
                              : (holder ?? ago(loop.openedAt))}
                          </span>
                        </span>
                      }
                    >
                      {open === loop.id ? (
                        <>
                          {reportOf(loop, brief) ? (
                            <p className={styles["body"]}>
                              {reportOf(loop, brief)}
                            </p>
                          ) : null}
                          <div className={styles["actions"]}>
                            <span className={styles["hint"]}>
                              {whoDid(loop.openedBy, people)}
                            </span>
                            <HandControl
                              memberIds={project.memberIds}
                              crew={crewData}
                              current={loop.assignee}
                              kind="any"
                              onHand={(to) => handOn(loop, to)}
                            />
                            {holder ? null : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  loopAction(
                                    loop,
                                    { action: "claim", minutes: 120 },
                                    "Yours for two hours",
                                  )
                                }
                              >
                                Take
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() =>
                                loopAction(
                                  loop,
                                  {
                                    action: "close",
                                    outcome: "done",
                                    evidence: [],
                                  },
                                  "Done",
                                )
                              }
                            >
                              Done
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                loopAction(
                                  loop,
                                  {
                                    action: "close",
                                    outcome: "dropped",
                                    evidence: [],
                                  },
                                  "Dropped",
                                )
                              }
                            >
                              Drop
                            </Button>
                          </div>
                        </>
                      ) : null}
                    </DetailRow>
                  );
                })}
              </DetailRows>
            )}
            {foldedWork > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAllWork(true)}
              >
                {foldedWork} more
              </Button>
            ) : null}
          </DetailSection>

          {decisions.length ? (
            <DetailSection
              id="decided"
              title="Decided"
              count={decisions.length}
            >
              <DetailFeed>
                {decisions.map((event) => (
                  <DetailEvent
                    key={event.id}
                    mark={markOf(event.actor, people)}
                    line={event.title}
                    when={ago(event.at)}
                    note={whoDid(event.actor, people)}
                    quote={detailBeyond(event.title, event.body)}
                  />
                ))}
              </DetailFeed>
            </DetailSection>
          ) : null}

          <DetailSection
            id="history"
            title="History"
            aside={
              <SegmentedControl
                label="Whose"
                options={[
                  { value: "all", label: "All" },
                  { value: "people", label: "People" },
                  { value: "agents", label: "Agents" },
                ]}
                value={who}
                onValueChange={(next) => {
                  setWho(next);
                  setShown(HISTORY_PAGE);
                }}
              />
            }
          >
            {history.length === 0 ? (
              <p className={styles["hint"]}>Nothing yet.</p>
            ) : (
              <DetailFeed>
                {history.slice(0, shown).map((burst) => {
                  const [first] = burst.events;
                  if (!first) {
                    return null;
                  }
                  if (burst.events.length === 1) {
                    return (
                      <DetailEvent
                        key={burst.key}
                        mark={markOf(first.actor, people)}
                        line={`${kindWord(first.kind)}: ${first.title}`}
                        when={ago(first.at)}
                        note={`${whoDid(first.actor, people)}${first.published ? " · public" : ""}`}
                        quote={quoteOf(first)}
                      />
                    );
                  }
                  const isOpen = open === burst.key;
                  return (
                    <DetailEvent
                      key={burst.key}
                      mark={markOf(first.actor, people)}
                      line={
                        <Button
                          variant="ghost"
                          size="xs"
                          className={styles["burst"]}
                          aria-expanded={isOpen}
                          onClick={() => setOpen(isOpen ? null : burst.key)}
                        >
                          {burstLine(burst.events)}
                        </Button>
                      }
                      when={ago(first.recordedAt)}
                      note={whoDid(first.actor, people)}
                      quote={
                        isOpen ? (
                          <ul className={styles["burstList"]}>
                            {burst.events.map((event) => (
                              <li key={event.id}>
                                <span className={styles["itemMeta"]}>
                                  {kindWord(event.kind)}
                                </span>{" "}
                                {event.title}
                              </li>
                            ))}
                          </ul>
                        ) : undefined
                      }
                    />
                  );
                })}
              </DetailFeed>
            )}
            {history.length > shown ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShown((n) => n + HISTORY_PAGE)}
              >
                {Math.min(HISTORY_PAGE, history.length - shown)} more
              </Button>
            ) : null}
          </DetailSection>
        </>
      )}
      {running ? (
        <RunSheet
          groups={knownGroups}
          projectId={project.id}
          onClose={() => {
            setRunning(false);
            void reload();
          }}
        />
      ) : null}
      {publicSheet ? (
        <PublicSheet
          brief={brief}
          onClose={() => setPublicSheet(false)}
          onChange={reloadNow}
        />
      ) : null}
    </DetailPage>
  );
}
