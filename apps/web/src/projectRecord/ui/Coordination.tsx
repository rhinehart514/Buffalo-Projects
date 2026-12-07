"use client";

// People, the agents each runs, and the work moving between them: who may do
// how much on a project, handing an item to someone's agent, and running one
// skill across many projects.

import type { AgentLevel, AgentPolicy, Assignee } from "@buffalo/schema";
import { useMemo, useState, type FormEvent } from "react";

import type {
  CrewAgentView,
  CrewView,
  People,
  RunViewModel,
} from "../contracts";

import { AgentKeys } from "./AgentKeys";
import styles from "./Coordination.module.css";
import { newClientId, recordClient, useRecordRead } from "./recordClient";
import { ago, plural } from "./words";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";

const ONLINE_MS = 10 * 60_000;

export function useCrew() {
  return useRecordRead(recordClient.crew, "crew", 60_000);
}

function firstName(uid: string, people: People): string {
  return people[uid]?.name.split(" ")[0] ?? "Someone";
}

export function agentName(
  agent: Pick<CrewAgentView, "holderId" | "label">,
  people: People,
): string {
  return `${firstName(agent.holderId, people)}’s ${agent.label}`;
}

export function assigneeName(to: Assignee, people: People): string {
  return to.label
    ? agentName({ holderId: to.holderId, label: to.label }, people)
    : firstName(to.holderId, people);
}

function isOnline(agent: CrewAgentView, now: number): boolean {
  return (
    agent.lastUsedAt !== null && now - Date.parse(agent.lastUsedAt) < ONLINE_MS
  );
}

async function attempt(
  work: () => Promise<Response>,
  done: string,
): Promise<boolean> {
  try {
    await work();
    say({ text: done, irreversible: true });
    return true;
  } catch (error) {
    say({
      text: error instanceof Error ? error.message : "That didn’t go through.",
      look: "toast",
      tone: "failed",
      irreversible: true,
    });
    return false;
  }
}

/* People and their agents. */

export function CrewSheet({
  projects,
  onClose,
}: {
  projects: readonly { readonly id: string; readonly name: string }[];
  onClose: () => void;
}) {
  const { state } = useCrew();
  const now = Date.now();
  const crew = state.kind === "ready" ? state.data : null;
  const people = crew ? Object.keys(crew.people) : [];
  return (
    <Sheet title="People and agents" onClose={onClose}>
      <div className={styles["sheetBody"]}>
        {!crew ? (
          <p className={styles["muted"]}>
            {state.kind === "failed" ? state.message : "Reading"}
          </p>
        ) : (
          <ul className={styles["crew"]}>
            {people.map((uid) => {
              const agents = crew.agents.filter((a) => a.holderId === uid);
              const person = crew.people[uid];
              return (
                <li key={uid} className={styles["member"]}>
                  <div className={styles["memberHead"]}>
                    <Face
                      size={28}
                      person={
                        person ?? {
                          name: "Someone",
                          initials: "?",
                          photo: null,
                        }
                      }
                    />
                    <span className={styles["memberName"]}>
                      {person?.name ?? "Someone"}
                    </span>
                    <span className={styles["muted"]}>
                      {agents.length
                        ? plural(agents.length, "agent")
                        : "No agents"}
                    </span>
                  </div>
                  {agents.length ? (
                    <ul className={styles["agentList"]}>
                      {agents.map((agent) => (
                        <li key={agent.label} className={styles["agent"]}>
                          <span
                            className={styles["presence"]}
                            data-online={isOnline(agent, now) ? "" : undefined}
                            title={
                              isOnline(agent, now)
                                ? "Working now"
                                : "Not running"
                            }
                          />
                          <span className={styles["agentName"]}>
                            {agent.label}
                          </span>
                          <span className={styles["muted"]}>
                            {agent.queued ? `${agent.queued} waiting · ` : ""}
                            {agent.lastUsedAt
                              ? `seen ${ago(agent.lastUsedAt, now)}`
                              : "never seen"}
                          </span>
                          {agent.skills.length ? (
                            <span className={styles["skills"]}>
                              {agent.skills.slice(0, 8).map((skill) => (
                                <span
                                  key={skill.name}
                                  className={styles["skill"]}
                                  title={skill.description}
                                >
                                  {skill.name}
                                </span>
                              ))}
                              {agent.skills.length > 8 ? (
                                <span className={styles["muted"]}>
                                  +{agent.skills.length - 8}
                                </span>
                              ) : null}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <h3 className={styles["subhead"]}>Your keys</h3>
        <AgentKeys projects={projects} />
      </div>
    </Sheet>
  );
}

/* Handing an item to a person or one of their agents. */

export function HandControl({
  memberIds,
  crew,
  current,
  kind,
  onHand,
}: {
  memberIds: readonly string[];
  crew: CrewView | null;
  current: Assignee | null | undefined;
  /** A person's question can only go to a person. */
  kind: "person-only" | "any";
  onHand: (to: Assignee | null) => void;
}) {
  const people = crew?.people ?? {};
  const options = [
    ...memberIds.map((uid) => ({
      value: `${uid}|`,
      label: people[uid]?.name ?? "Someone",
    })),
    ...(kind === "any"
      ? (crew?.agents ?? [])
          .filter((agent) => memberIds.includes(agent.holderId))
          .map((agent) => ({
            value: `${agent.holderId}|${agent.label}`,
            label: agentName(agent, people),
          }))
      : []),
  ];
  const value = current ? `${current.holderId}|${current.label ?? ""}` : "";
  return (
    <NativeSelect
      aria-label="Give to"
      className={styles["hand"]}
      value={value}
      onChange={(event) => {
        const [holderId = "", label = ""] = event.target.value.split("|");
        onHand(holderId ? { holderId, label: label || null } : null);
      }}
    >
      <option value="">{current ? "Take back" : "Give to…"}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

/* How far agents may go on a project, for everyone and per person. */

const LEVEL_OPTIONS: readonly { value: AgentLevel; label: string }[] = [
  { value: "watch", label: "Watch" },
  { value: "report", label: "Report" },
  { value: "work", label: "Work" },
  { value: "act", label: "Act" },
];

export const LEVEL_MEANS: Readonly<Record<AgentLevel, string>> = {
  watch: "Read only",
  report: "Record what they find; close their own reports",
  work: "Also take, close and hand on anyone’s work; start runs",
  act: "Also change the project and run skills that write elsewhere",
};

export function PolicyControl({
  policy,
  memberIds,
  people,
  onChange,
}: {
  policy: AgentPolicy;
  memberIds: readonly string[];
  people: People;
  onChange: (next: AgentPolicy) => void;
}) {
  return (
    <div className={styles["policy"]}>
      <SegmentedControl
        label="Agents may"
        options={LEVEL_OPTIONS}
        value={policy.level}
        onValueChange={(level) => onChange({ ...policy, level })}
      />
      <p className={styles["muted"]}>{LEVEL_MEANS[policy.level]}</p>
      {memberIds.length > 1 ? (
        <ul className={styles["policyPeople"]}>
          {memberIds.map((uid) => (
            <li key={uid} className={styles["policyPerson"]}>
              <span>{firstName(uid, people)}’s agents</span>
              <NativeSelect
                aria-label={`${firstName(uid, people)}’s agents may`}
                value={policy.people[uid] ?? ""}
                onChange={(event) => {
                  const level = LEVEL_OPTIONS.find(
                    (o) => o.value === event.target.value,
                  )?.value;
                  const next = { ...policy.people };
                  if (level) {
                    next[uid] = level;
                  } else {
                    delete next[uid];
                  }
                  onChange({ ...policy, people: next });
                }}
              >
                <option value="">Same</option>
                {LEVEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* Groups a project belongs to. */

export function GroupsControl({
  groups,
  known,
  onChange,
}: {
  groups: readonly string[];
  known: readonly string[];
  onChange: (next: string[]) => void;
}) {
  const [adding, setAdding] = useState("");
  function add(event: FormEvent) {
    event.preventDefault();
    const name = adding.trim().slice(0, 40);
    if (name && !groups.includes(name)) {
      onChange([...groups, name]);
    }
    setAdding("");
  }
  const listId = "record-groups";
  return (
    <div className={styles["groups"]}>
      {groups.length ? (
        <ul className={styles["chips"]}>
          {groups.map((group) => (
            <li key={group} className={styles["chip"]}>
              {group}
              <Button
                variant="ghost"
                size="xs"
                aria-label={`Remove from ${group}`}
                onClick={() => onChange(groups.filter((g) => g !== group))}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className={styles["groupForm"]} onSubmit={add}>
        <Input
          aria-label="Add to a group"
          placeholder="Add to a group"
          value={adding}
          list={listId}
          onChange={(event) => setAdding(event.target.value)}
        />
        <datalist id={listId}>
          {known
            .filter((g) => !groups.includes(g))
            .map((g) => (
              <option key={g} value={g} />
            ))}
        </datalist>
      </form>
    </div>
  );
}

/* Running one skill across projects. */

type Every = "once" | "day" | "week";

export function RunSheet({
  groups,
  projectId,
  onClose,
}: {
  groups: readonly string[];
  /** Set when started from one project: the run targets it alone. */
  projectId?: string;
  onClose: () => void;
}) {
  const { state } = useCrew();
  const crew = state.kind === "ready" ? state.data : null;
  const choices = useMemo(
    () =>
      (crew?.agents ?? []).flatMap((agent) =>
        agent.skills.map((skill) => ({
          value: `${agent.holderId}|${agent.label}|${skill.name}`,
          label: `${skill.name} · ${agentName(agent, crew?.people ?? {})}`,
          description: skill.description,
        })),
      ),
    [crew],
  );
  const [choice, setChoice] = useState("");
  const [scope, setScope] = useState<"all" | "group" | "this">(
    projectId ? "this" : "all",
  );
  const [group, setGroup] = useState(groups[0] ?? "");
  const [every, setEvery] = useState<Every>("once");
  const [working, setWorking] = useState(false);
  const [clientId] = useState(newClientId);
  const picked = choices.find((c) => c.value === (choice || choices[0]?.value));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!picked) {
      return;
    }
    const [holderId = "", label = "", skill = ""] = picked.value.split("|");
    setWorking(true);
    const ok = await attempt(
      () =>
        recordClient.startRun({
          skill,
          runner: { holderId, label },
          target:
            scope === "this" && projectId
              ? { projectIds: [projectId] }
              : scope === "group" && group
                ? { group }
                : { all: true },
          every: every === "once" ? null : every,
          clientId,
        }),
      every === "once" ? `${skill} sent out` : `${skill} runs every ${every}`,
    );
    setWorking(false);
    if (ok) {
      onClose();
    }
  }

  return (
    <Sheet title="Run a skill" locked={working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        onSubmit={(event) => void submit(event)}
      >
        <div className={sheet["body"]}>
          {!crew ? (
            <p className={styles["muted"]}>Reading who can run what</p>
          ) : choices.length === 0 ? (
            <p className={styles["muted"]}>
              No agent has shared its skills yet. Where an agent runs, run{" "}
              <code>buffalo skills sync</code> with its key.
            </p>
          ) : (
            <>
              <NativeSelect
                aria-label="Skill and who runs it"
                value={picked?.value ?? ""}
                onChange={(event) => setChoice(event.target.value)}
              >
                {choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </NativeSelect>
              {picked?.description ? (
                <p className={styles["muted"]}>{picked.description}</p>
              ) : null}
              <SegmentedControl
                label="On"
                options={[
                  ...(projectId
                    ? [{ value: "this" as const, label: "This project" }]
                    : []),
                  { value: "all" as const, label: "Every project" },
                  ...(groups.length
                    ? [{ value: "group" as const, label: "A group" }]
                    : []),
                ]}
                value={scope}
                onValueChange={setScope}
              />
              {scope === "group" ? (
                <NativeSelect
                  aria-label="Group"
                  value={group}
                  onChange={(event) => setGroup(event.target.value)}
                >
                  {groups.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </NativeSelect>
              ) : null}
              <SegmentedControl
                label="How often"
                options={[
                  { value: "once", label: "Once" },
                  { value: "day", label: "Daily" },
                  { value: "week", label: "Weekly" },
                ]}
                value={every}
                onValueChange={setEvery}
              />
            </>
          )}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Results come back as a check on each project.
          </p>
          <Button
            type="submit"
            status={working ? "pending" : "idle"}
            working="Sending"
            disabled={!picked}
          >
            Run
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/* Runs: where each skill run stands, per project. */

const RUN_PARTS = ["done", "running", "waiting", "dropped", "skipped"] as const;
const RUN_WORD: Readonly<Record<(typeof RUN_PARTS)[number], string>> = {
  done: "done",
  running: "running",
  waiting: "waiting",
  dropped: "couldn’t",
  skipped: "skipped",
};

export function RunsList({
  runs,
  people,
  onChange,
}: {
  runs: readonly RunViewModel[];
  people: People;
  onChange: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className={styles["runs"]}>
      {runs.map(({ run, items }) => {
        const counts = Object.fromEntries(
          RUN_PARTS.map((part) => [
            part,
            items.filter((i) => i.status === part).length,
          ]),
        );
        const isOpen = open === run.id;
        return (
          <li key={run.id} className={styles["run"]}>
            <div className={styles["runLine"]}>
              <Button
                variant="ghost"
                size="xs"
                className={styles["runName"]}
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : run.id)}
              >
                {run.skill}
              </Button>
              <span className={styles["muted"]}>
                {agentName(run.runner, people)}
              </span>
              <span className={styles["runBar"]} aria-hidden>
                {RUN_PARTS.map((part) =>
                  counts[part] ? (
                    <span
                      key={part}
                      className={styles["runPart"]}
                      data-part={part}
                      style={{ flexGrow: counts[part] }}
                    />
                  ) : null,
                )}
              </span>
              <span className={styles["runCount"]}>
                {counts["done"]}/{items.length}
              </span>
              <span className={styles["muted"]}>{ago(run.createdAt)}</span>
              {run.every ? (
                <>
                  <span className={styles["repeat"]}>
                    {run.every === "day" ? "Daily" : "Weekly"}
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      void attempt(
                        () => recordClient.stopRun(run.id),
                        "Stopped",
                      ).then(onChange)
                    }
                  >
                    Stop
                  </Button>
                </>
              ) : null}
            </div>
            {isOpen ? (
              <ul className={styles["runItems"]}>
                {items.map((item) => (
                  <li key={item.projectId} className={styles["runItem"]}>
                    <span
                      className={styles["runStatus"]}
                      data-part={item.status}
                    >
                      {RUN_WORD[item.status]}
                    </span>
                    <Link href={`/app/p/${item.projectId}`}>
                      {item.projectName}
                    </Link>
                    {item.note ? (
                      <span className={styles["muted"]}>{item.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
