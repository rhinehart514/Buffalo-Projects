"use client";

import type { RecordEvent, RecordLoop, SourceKind } from "@buffalo/schema";
import { useEffect, useState, type FormEvent } from "react";

import { checkName, type BriefView } from "../contracts";

import { Composer } from "./Composer";
import styles from "./Record.module.css";
import { RecordBar, SearchResults } from "./RecordBar";
import { recordClient, useRecordRead } from "./recordClient";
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
  DetailWord,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusWord } from "@/components/ui/StatusWord";
import { Switch } from "@/components/ui/Switch";

type Who = "all" | "people" | "agents" | "sources";

const SOURCE_KINDS: readonly {
  value: SourceKind;
  label: string;
  placeholder: string;
}[] = [
  { value: "repo", label: "Repo", placeholder: "owner/name or a GitHub URL" },
  { value: "site", label: "Site", placeholder: "example.com" },
  {
    value: "deploy",
    label: "Deploy",
    placeholder: "vercel project or service name",
  },
  { value: "device", label: "Device", placeholder: "unit or fleet id" },
  { value: "store", label: "Store", placeholder: "Stripe account or shop" },
  { value: "business", label: "Business", placeholder: "registered name" },
  { value: "doc", label: "Doc", placeholder: "a link to the doc" },
  { value: "tool", label: "Tool", placeholder: "tool/name" },
];

/** The record's own entries (claims, sources, renames) read as their sentence alone. */
const INTERNAL = new Set(["loop", "source", "project"]);

/** How much of the timeline shows at a time. */
const TIMELINE_PAGE = 40;

const PUBLISHABLE = new Set([
  "note",
  "decision",
  "measure",
  "release",
  "deploy",
]);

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

/** The full report behind an open item: the body of the event that opened it. */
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

function Attach({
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
      "Attached",
      onDone,
    );
    setRef("");
    setWorking(false);
  }
  return (
    <form className={styles["form"]} onSubmit={(event) => void submit(event)}>
      <div className={styles["row"]}>
        <NativeSelect
          aria-label="Kind of source"
          value={kind}
          onChange={(event) =>
            setKind(
              SOURCE_KINDS.find((k) => k.value === event.target.value)?.value ??
                "repo",
            )
          }
        >
          {SOURCE_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </NativeSelect>
        <Input
          aria-label="Where it is"
          value={ref}
          onChange={(event) => setRef(event.target.value)}
          placeholder={SOURCE_KINDS.find((k) => k.value === kind)?.placeholder}
        />
      </div>
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        status={working ? "pending" : "idle"}
        working="Attaching"
        disabled={!ref.trim()}
      >
        Attach
      </Button>
    </form>
  );
}

/**
 * What a timeline row quotes: a decision or update in full, anything longer
 * (an agent's report) cut to its first lines, with the whole of it a click away
 * on the item it belongs to.
 */
function quoteOf(event: RecordEvent): string | undefined {
  const body = detailBeyond(event.title, event.body);
  if (!body || event.kind === "decision" || event.kind === "note") {
    return body;
  }
  return body.length > 280
    ? `${body.slice(0, 280).replace(/\s+\S*$/u, "")}…`
    : body;
}

function matches(event: RecordEvent, who: Who): boolean {
  if (who === "people") {
    return event.actor.kind === "person";
  }
  if (who === "agents") {
    return event.actor.kind === "agent";
  }
  if (who === "sources") {
    return event.actor.kind === "source" || event.actor.kind === "system";
  }
  return true;
}

export function ProjectRecordScreen({ projectId }: { projectId: string }) {
  const { state, reload } = useRecordRead(
    () => recordClient.brief(projectId),
    `brief:${projectId}`,
    15_000,
  );
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [who, setWho] = useState<Who>("all");
  const [shown, setShown] = useState(TIMELINE_PAGE);
  const [newAtOpen, setNewAtOpen] = useState<number | null>(null);

  // "Since you looked" is said once per visit, then this visit counts as looking.
  const ready = state.kind === "ready";
  useEffect(() => {
    if (!ready || newAtOpen !== null || state.kind !== "ready") {
      return undefined;
    }
    setNewAtOpen(state.data.seen?.newByOthers ?? 0);
    const timer = window.setTimeout(
      () => void recordClient.seen(projectId).catch(() => undefined),
      2500,
    );
    return () => window.clearTimeout(timer);
  }, [ready, newAtOpen, projectId, state]);

  if (state.kind === "closed") {
    return (
      <Empty
        variant="gated"
        title="This project isn’t on your record"
        description="It may be someone else’s, or the record isn’t on for this account yet."
        action={{ label: "Back to Portfolio", href: "/app/portfolio" }}
      />
    );
  }
  if (state.kind === "failed") {
    return (
      <Empty
        variant="error"
        title="This project didn’t load"
        description={state.message}
        action={
          <Button size="sm" onClick={() => void reload()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (state.kind === "loading") {
    return (
      <>
        <RecordBar current="project" query={query} onQuery={setQuery} />
        <DetailPage
          trail={[
            { label: "Portfolio", href: "/app/portfolio" },
            { label: "Project" },
          ]}
        >
          <DetailHead
            title={<Skeleton className="h-8 w-64" />}
            lede="Reading the project"
          />
          <Skeleton className="h-64 w-full" />
        </DetailPage>
      </>
    );
  }

  const brief = state.data;
  const { project, people } = brief;
  const asks = brief.openLoops.filter((loop) => loop.needs === "person");
  const work = brief.openLoops.filter((loop) => loop.needs === "any");
  const decisions = brief.recent.filter((event) => event.kind === "decision");
  const timeline = brief.recent.filter(
    (event) => event.kind !== "focus" && matches(event, who),
  );
  const shareable = brief.recent
    .filter((event) => PUBLISHABLE.has(event.kind))
    .slice(0, 12);
  const owners = project.memberIds.filter(
    (uid) => project.members[uid] === "owner",
  );
  const reloadNow = async () => {
    await reload();
  };

  return (
    <>
      <RecordBar current="project" query={query} onQuery={setQuery} />
      <DetailPage
        trail={[
          { label: "Portfolio", href: "/app/portfolio" },
          { label: project.name },
        ]}
        side={
          <>
            <DetailProperties title="Where it stands">
              <DetailProperty label="Stage">
                <DetailWord
                  tone={brief.state.stage === "idea" ? "quiet" : "live"}
                >
                  {STAGE_WORD[brief.state.stage]}
                </DetailWord>
              </DetailProperty>
              <DetailProperty label="Shown publicly as">
                {project.visibility === "public"
                  ? STAGE_WORD[brief.state.publicStage]
                  : "Private"}
              </DetailProperty>
              <DetailProperty label="Last moved">
                {brief.state.quiet ? (
                  <StatusWord status="idle">
                    Quiet since {ago(brief.state.lastMovementAt)}
                  </StatusWord>
                ) : (
                  ago(brief.state.lastMovementAt)
                )}
              </DetailProperty>
              <DetailProperty label="Status">
                <SegmentedControl
                  label="Status"
                  options={[
                    { value: "active", label: "Active" },
                    { value: "paused", label: "Paused" },
                    { value: "archived", label: "Archived" },
                  ]}
                  value={project.status}
                  onValueChange={(status) =>
                    void act(
                      () =>
                        recordClient.update(project.id, {
                          expectedRevision: project.revision,
                          status,
                        }),
                      `Marked ${status}`,
                      reloadNow,
                    )
                  }
                />
              </DetailProperty>
            </DetailProperties>
            <DetailProperties title="On it">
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
              {brief.state.activeAgents.length ? (
                <ul className={styles["list"]}>
                  {brief.state.activeAgents.map((agent) => (
                    <li
                      key={`${agent.holderId}:${agent.label}`}
                      className={styles["item"]}
                    >
                      <span className={styles["itemName"]}>{agent.label}</span>
                      <span className={styles["itemMeta"]}>
                        {people[agent.holderId]?.name.split(" ")[0] ?? ""} ·{" "}
                        {ago(agent.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles["hint"]}>
                  No agent has worked here today.
                </p>
              )}
            </DetailProperties>
            <DetailProperties title="Sources">
              <ul className={styles["list"]}>
                {brief.sources.map((source) => (
                  <li key={source.id} className={styles["item"]}>
                    <span className={styles["itemName"]}>
                      {source.url ? (
                        <a href={source.url} rel="noreferrer" target="_blank">
                          {source.label}
                        </a>
                      ) : (
                        source.label
                      )}
                    </span>
                    <span className={styles["metaLine"]}>
                      <span className={styles["itemMeta"]}>{source.kind}</span>
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-label={`Detach ${source.label}`}
                        onClick={() =>
                          void act(
                            () => recordClient.detach(project.id, source.id),
                            `Detached ${source.label}`,
                            reloadNow,
                          )
                        }
                      >
                        Detach
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
              <Attach projectId={project.id} onDone={reloadNow} />
            </DetailProperties>
            {brief.state.measures.length || brief.state.failingChecks.length ? (
              <DetailProperties title="Numbers and checks">
                {brief.state.measures.map((measure) => (
                  <DetailProperty key={measure.name} label={measure.name}>
                    {measure.value}
                    {measure.unit ? ` ${measure.unit}` : ""}
                    {measure.target !== null ? ` of ${measure.target}` : ""}
                  </DetailProperty>
                ))}
                {brief.state.failingChecks.map((check) => (
                  <DetailProperty
                    key={check.name}
                    label={checkName(check.name)}
                  >
                    <StatusWord status="failed">
                      Failing {ago(check.at)}
                    </StatusWord>
                  </DetailProperty>
                ))}
              </DetailProperties>
            ) : null}
          </>
        }
      >
        <DetailHead
          title={project.name}
          lede={[
            project.line && !/[.!?]$/u.test(project.line)
              ? `${project.line}.`
              : project.line,
            newAtOpen
              ? `${plural(newAtOpen, "thing")} happened since you last looked.`
              : null,
            asks.length
              ? `${plural(asks.length, "question")} for a person, ${plural(work.length, "piece")} of open work.`
              : `Nothing waits on a person; ${plural(work.length, "piece")} of open work.`,
          ]
            .filter(Boolean)
            .join(" ")}
        />
        {state.stale ? (
          <p className={styles["stale"]} role="status">
            {state.stale} Showing what was last read.
          </p>
        ) : null}
        {query.trim().length >= 2 ? (
          <SearchResults query={query} />
        ) : (
          <>
            <Composer projectId={project.id} onDone={() => void reload()} />

            {asks.length ? (
              <DetailSection
                id="asks"
                title="Needs a person"
                count={asks.length}
              >
                {asks.length === 0 ? (
                  <Empty
                    title="No open questions"
                    description="When an agent needs a call only a person can make, it waits here and in Today."
                    size="sm"
                  />
                ) : (
                  <DetailRows>
                    {asks.map((loop) => (
                      <DetailRow
                        key={loop.id}
                        state="open"
                        title={loop.title}
                        onToggle={() =>
                          setOpen(open === loop.id ? null : loop.id)
                        }
                        open={open === loop.id}
                        controls={`${loop.id}-body`}
                        meta={
                          <span className={styles["metaLine"]}>
                            <span>
                              {loop.kind === "decision" ? "Proposed" : "Asked"}{" "}
                              by {whoDid(loop.openedBy, people)}
                            </span>
                            <span>{ago(loop.openedAt)}</span>
                          </span>
                        }
                      >
                        {open === loop.id ? (
                          <>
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
                                  void act(
                                    () =>
                                      recordClient.loop(project.id, loop.id, {
                                        action: "close",
                                        outcome: "dropped",
                                        evidence: [],
                                      }),
                                    "Dropped",
                                    reloadNow,
                                  )
                                }
                              >
                                Drop it
                              </Button>
                            </div>
                          </>
                        ) : null}
                      </DetailRow>
                    ))}
                  </DetailRows>
                )}
              </DetailSection>
            ) : null}

            <DetailSection id="work" title="Open work" count={work.length}>
              {work.length === 0 ? (
                <Empty
                  title="Nothing open"
                  description="Findings and tasks land here for any person or agent to take."
                  size="sm"
                />
              ) : (
                <DetailRows>
                  {work.map((loop) => {
                    const holder = holderOf(loop, brief);
                    return (
                      <DetailRow
                        key={loop.id}
                        state={holder ? "open" : "plain"}
                        title={loop.title}
                        onToggle={() =>
                          setOpen(open === loop.id ? null : loop.id)
                        }
                        open={open === loop.id}
                        controls={`${loop.id}-body`}
                        meta={
                          <span className={styles["metaLine"]}>
                            <span>
                              {loop.kind === "finding" ? "Finding" : "Task"}
                            </span>
                            <span>
                              {holder
                                ? `${holder} has it`
                                : `open ${ago(loop.openedAt)}`}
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
                                Raised by {whoDid(loop.openedBy, people)}
                              </span>
                              {holder ? null : (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    void act(
                                      () =>
                                        recordClient.loop(project.id, loop.id, {
                                          action: "claim",
                                          minutes: 120,
                                        }),
                                      "Yours for two hours",
                                      reloadNow,
                                    )
                                  }
                                >
                                  Take it
                                </Button>
                              )}
                              <Button
                                size="sm"
                                onClick={() =>
                                  void act(
                                    () =>
                                      recordClient.loop(project.id, loop.id, {
                                        action: "close",
                                        outcome: "done",
                                        evidence: [],
                                      }),
                                    "Done",
                                    reloadNow,
                                  )
                                }
                              >
                                Done
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  void act(
                                    () =>
                                      recordClient.loop(project.id, loop.id, {
                                        action: "close",
                                        outcome: "dropped",
                                        evidence: [],
                                      }),
                                    "Dropped",
                                    reloadNow,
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
            </DetailSection>

            {decisions.length ? (
              <DetailSection
                id="decisions"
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
              id="timeline"
              title="Everything that happened"
              count={timeline.length}
            >
              <SegmentedControl
                label="Whose"
                options={[
                  { value: "all", label: "All" },
                  { value: "people", label: "People" },
                  { value: "agents", label: "Agents" },
                  { value: "sources", label: "Sources" },
                ]}
                value={who}
                onValueChange={(next) => {
                  setWho(next);
                  setShown(TIMELINE_PAGE);
                }}
              />
              {timeline.length === 0 ? (
                <Empty
                  title="Nothing recorded here yet"
                  description="Write the first update above, or give an agent a key and it records as it works."
                  size="sm"
                />
              ) : (
                <DetailFeed>
                  {timeline.slice(0, shown).map((event) => (
                    <DetailEvent
                      key={event.id}
                      mark={markOf(event.actor, people)}
                      line={
                        INTERNAL.has(event.kind)
                          ? event.title
                          : `${kindWord(event.kind)}: ${event.title}`
                      }
                      when={ago(event.recordedAt)}
                      note={`${whoDid(event.actor, people)}${event.published ? " · public" : ""}`}
                      quote={quoteOf(event)}
                    />
                  ))}
                </DetailFeed>
              )}
              {timeline.length > shown ? (
                <div className={styles["actions"]}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShown((n) => n + TIMELINE_PAGE)}
                  >
                    Show {Math.min(TIMELINE_PAGE, timeline.length - shown)} more
                  </Button>
                </div>
              ) : null}
            </DetailSection>

            {shareable.length ? (
              <DetailSection
                id="public"
                title="On the public page"
                count={shareable.filter((e) => e.published).length}
              >
                <p className={styles["hint"]}>
                  {project.visibility === "public"
                    ? "Only what you switch on shows on the project’s public page. Agents can’t switch anything on."
                    : "This project is private, so nothing shows publicly yet. What you switch on here will show when it goes public."}
                </p>
                <ul className={styles["list"]}>
                  {shareable.map((event) => (
                    <li key={event.id} className={styles["item"]}>
                      <span className={styles["itemName"]}>
                        {kindWord(event.kind)}: {event.title}
                      </span>
                      <Switch
                        label={`${kindWord(event.kind)}: ${event.title}`}
                        checked={event.published}
                        onChange={(next) =>
                          void act(
                            () =>
                              recordClient.publish(
                                project.id,
                                [event.id],
                                next,
                              ),
                            next
                              ? "Shown publicly"
                              : "Taken off the public page",
                            reloadNow,
                          )
                        }
                      />
                      <span className={styles["itemMeta"]}>
                        {ago(event.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </DetailSection>
            ) : null}
          </>
        )}
      </DetailPage>
    </>
  );
}
