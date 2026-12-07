"use client";

// One piece of work passed along a chain of hands: Noah's agent, then
// Jacob's, then Jacob. Each hop gets it in its inbox; the record hands it on
// when a hop leaves what it promised, and asks a person when it doesn't.

import {
  recordPipelineSchema,
  type Assignee,
  type PipelineAction,
  type PipelineStart,
  type RecordPipeline,
} from "@buffalo/schema";
import { useState } from "react";
import { z } from "zod";

import type { BriefView, CrewView, People } from "../contracts";
import { chainLine, progressWord } from "../pipelines";

import { assigneeName, handOf, handOptions, useCrew } from "./Coordination";
import { Fold } from "./Fold";
import styles from "./Pipeline.module.css";
import { newClientId, useRecordRead } from "./recordClient";

import { say } from "@/components/patterns/Say/say";
import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { NativeSelect } from "@/components/ui/Select";
import { authorizedRequest } from "@/lib/http/clientRequest";

const listSchema = z.object({ pipelines: z.array(recordPipelineSchema) });

const base = (projectId: string) =>
  `/api/projects/${encodeURIComponent(projectId)}/pipelines`;

async function pipelinesOf(projectId: string): Promise<RecordPipeline[]> {
  const response = await authorizedRequest(base(projectId), {
    cache: "no-store",
  });
  return listSchema.parse(await response.json()).pipelines;
}

function post(path: string, body: PipelineStart | PipelineAction) {
  return authorizedRequest(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function failed(error: Error) {
  say({
    text: error.message || "That didn’t go through.",
    look: "toast",
    tone: "failed",
    irreversible: true,
  });
}

/**
 * Hand an open item along a chain: whoever has it first, then each next hand.
 * Used on the project, and on a work item when it's opened.
 */
export function ThenHandTo({
  projectId,
  memberIds,
  crew,
  loops,
  onStarted,
}: {
  projectId: string;
  memberIds: readonly string[];
  crew: CrewView | null;
  /** The open items it can carry; one means it's already chosen. */
  loops: readonly { id: string; title: string }[];
  onStarted: () => Promise<void>;
}) {
  const [loopId, setLoopId] = useState(loops.length === 1 ? loops[0]!.id : "");
  const [hands, setHands] = useState<(Assignee | null)[]>([null, null]);
  const [busy, setBusy] = useState(false);
  const options = handOptions(memberIds, crew, "any");
  const people = crew?.people ?? {};
  const chosen = hands.filter((hand): hand is Assignee => hand !== null);
  const ready = Boolean(loopId) && chosen.length >= 2;
  return (
    <div className={styles["builder"]}>
      {loops.length > 1 ? (
        <NativeSelect
          aria-label="Work to pass along"
          value={loopId}
          onChange={(event) => setLoopId(event.target.value)}
        >
          <option value="">Pass along…</option>
          {loops.map((loop) => (
            <option key={loop.id} value={loop.id}>
              {loop.title}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      <ol className={styles["hands"]}>
        {hands.map((hand, index) => (
          // Hops are positions in the chain; their order is their identity.
          <li key={index} className={styles["hand"]}>
            <NativeSelect
              aria-label={
                index === 0 ? "First, give to" : `Then hand to (${index + 1})`
              }
              value={hand ? `${hand.holderId}|${hand.label ?? ""}` : ""}
              onChange={(event) =>
                setHands((current) =>
                  current.map((h, i) =>
                    i === index ? handOf(event.target.value) : h,
                  ),
                )
              }
            >
              <option value="">
                {index === 0 ? "First, give to…" : "Then hand to…"}
              </option>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </li>
        ))}
      </ol>
      <div className={styles["builderActions"]}>
        {hands.length < 8 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHands((current) => [...current, null])}
          >
            Add a hand
          </Button>
        ) : null}
        <Button
          size="sm"
          disabled={!ready || busy}
          onClick={() => {
            setBusy(true);
            void post(base(projectId), {
              loopId,
              clientId: newClientId(),
              hops: chosen.map((to) => ({ to, expects: { kind: "result" } })),
            })
              .then(async () => {
                say({
                  text: `Passing along: ${chosen.map((to) => assigneeName(to, people)).join(" → ")}`,
                  irreversible: true,
                });
                setHands([null, null]);
                await onStarted();
              })
              .catch((error: Error) => failed(error))
              .finally(() => setBusy(false));
          }}
        >
          Start
        </Button>
      </div>
    </div>
  );
}

/** A person's face from what the record knows of them. */
function faceOf(uid: string, people: People) {
  const known = people[uid];
  return {
    name: known?.name ?? "Someone",
    initials: known?.initials ?? "?",
    photo: known?.photo ?? null,
  };
}

function PipelineRow({
  pipeline,
  people,
  onChange,
}: {
  pipeline: RecordPipeline;
  people: People;
  onChange: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const act = (action: "advance" | "stop", done: string) => {
    setBusy(true);
    void post(
      `${base(pipeline.projectId)}/${encodeURIComponent(pipeline.id)}`,
      {
        action,
      },
    )
      .then(async () => {
        say({ text: done, irreversible: true });
        await onChange();
      })
      .catch((error: Error) => failed(error))
      .finally(() => setBusy(false));
  };
  const name = (to: Assignee) => assigneeName(to, people);
  return (
    <li className={styles["pipeline"]} data-state={pipeline.state}>
      <span className={styles["title"]}>{pipeline.title}</span>
      <ol className={styles["handoffs"]}>
        {pipeline.hops.map((hop, index) => {
          const step = pipeline.steps[index];
          const done =
            step?.finishedAt !== null && step?.finishedAt !== undefined;
          const now = index === pipeline.current && !done;
          const from = index > 0 ? pipeline.hops[index - 1] : undefined;
          return (
            <li
              // Hops are positions in the chain; their order is their identity.
              key={index}
              className={styles["handoff"]}
              data-done={done ? "" : undefined}
              data-now={now ? "" : undefined}
            >
              {hop.to.label === null ? (
                <Face person={faceOf(hop.to.holderId, people)} size={22} />
              ) : (
                <BuffaloMark
                  size="sm"
                  state={
                    done
                      ? "done"
                      : now
                        ? pipeline.state === "waiting"
                          ? "waiting"
                          : "working"
                        : "idle"
                  }
                />
              )}
              <span className={styles["handoffText"]}>
                {from ? (
                  <>
                    <span className={styles["handoffWho"]}>
                      {name(from.to)}
                    </span>{" "}
                    handed off to{" "}
                  </>
                ) : (
                  "First "
                )}
                <span className={styles["handoffWho"]}>{name(hop.to)}</span>
              </span>
              <span className={styles["handoffState"]}>
                {done
                  ? "Done"
                  : now
                    ? pipeline.state === "waiting"
                      ? "Waiting"
                      : "Working"
                    : "Next"}
              </span>
            </li>
          );
        })}
      </ol>
      {pipeline.state === "waiting" ? (
        <span className={styles["waiting"]}>
          {pipeline.waitingFor}
          <span className={styles["actions"]}>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                act(
                  "advance",
                  pipeline.current === pipeline.hops.length - 1
                    ? "Done"
                    : `Handed to ${name(pipeline.hops[pipeline.current + 1]!.to)}`,
                )
              }
            >
              Move it on
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => act("stop", "Stopped")}
            >
              Stop
            </Button>
          </span>
        </span>
      ) : null}
    </li>
  );
}

/** On a project: chains of hands at work, and starting one from open work. */
export function ProjectPipelines({
  view,
  reload,
}: {
  view: BriefView;
  reload: () => Promise<void>;
}) {
  const projectId = view.project.id;
  const pipelines = useRecordRead(
    () => pipelinesOf(projectId),
    `pipelines:${projectId}`,
    20_000,
  );
  const crew = useCrew();
  const [starting, setStarting] = useState(false);
  const crewData = crew.state.kind === "ready" ? crew.state.data : null;
  const people = { ...view.people, ...(crewData?.people ?? {}) };
  const live =
    pipelines.state.kind === "ready"
      ? pipelines.state.data.filter(
          (p) => p.state === "running" || p.state === "waiting",
        )
      : [];
  const carriable = view.openLoops
    .filter((loop) => loop.needs === "any" && !loop.run)
    .map((loop) => ({ id: loop.id, title: loop.title }));
  const refresh = async () => {
    await Promise.all([pipelines.reload(), reload()]);
  };
  if (live.length === 0 && carriable.length === 0) {
    return null;
  }
  const body = (
    <>
      {live.length ? (
        <ul className={styles["pipelines"]}>
          {live.map((pipeline) => (
            <PipelineRow
              key={pipeline.id}
              pipeline={pipeline}
              people={people}
              onChange={refresh}
            />
          ))}
        </ul>
      ) : null}
      {starting ? (
        <ThenHandTo
          projectId={projectId}
          memberIds={view.project.memberIds}
          crew={crewData}
          loops={carriable}
          onStarted={async () => {
            setStarting(false);
            await refresh();
          }}
        />
      ) : carriable.length ? (
        <Button size="sm" variant="ghost" onClick={() => setStarting(true)}>
          Pass work along a chain of hands
        </Button>
      ) : null}
    </>
  );
  const waiting = live.filter((pipeline) => pipeline.state === "waiting");
  return (
    <Fold
      id="pipelines"
      title="Passing along"
      icon={
        <BuffaloMark
          size="sm"
          state={waiting.length ? "waiting" : live.length ? "working" : "idle"}
        />
      }
      count={live.length || undefined}
      badge={
        waiting.length ? { text: "Waits for you", tone: "warning" } : undefined
      }
      defaultOpen={waiting.length > 0}
    >
      {body}
    </Fold>
  );
}

/** "koda → swarm → Jacob · 2 of 3", for one line beside a work item. */
export function pipelineLine(pipeline: RecordPipeline, people: People): string {
  return `${chainLine(pipeline.hops, (to) => assigneeName(to, people))} · ${progressWord(pipeline)}`;
}
