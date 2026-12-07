import { randomUUID } from "node:crypto";

import {
  recordEventSchema,
  recordLoopSchema,
  recordPipelineSchema,
  type Assignee,
  type PipelineAction,
  type PipelineStart,
  type RecordPipeline,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { ClosedLoop } from "./afterClose";
import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import { hopBody, onHopClosed } from "./pipelines";
import {
  actOnLoop,
  child,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
  recordEvents,
  systemGrant,
  writeInternalEvent,
} from "./store";

/**
 * Pipelines' storage: one document per chain under its project. The hops'
 * items are ordinary tasks handed to each hop in turn, so inboxes, claims and
 * `buffalo work` need nothing new. The chain moves on in afterLoopClosed.
 */

function pipelineRef(db: Firestore, projectId: string, pipelineId: string) {
  return child(db, projectId, RECORD_COLLECTIONS.pipelines, pipelineId);
}

function whoWord(to: Assignee): string {
  return to.label ?? "a person";
}

export async function startPipeline(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: PipelineStart,
  now: Date,
): Promise<RecordPipeline> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "loops");
  for (const hop of input.hops) {
    if (!project.members[hop.to.holderId]) {
      throw new RecordRuleBroken(
        "invalid",
        "Every hop goes to someone on the project, or one of their agents",
      );
    }
  }
  const pipelineId = input.clientId
    ? `pl${sha256(`${grant.principalId}\n${projectId}\n${input.clientId}`).slice(0, 30)}`
    : `pl${randomUUID().replace(/-/gu, "").slice(0, 30)}`;
  const existing = await pipelineRef(db, projectId, pipelineId).get();
  if (existing.exists) {
    return recordPipelineSchema.parse(existing.data());
  }
  const [first] = input.hops;
  if (!first) {
    throw new RecordRuleBroken("invalid", "A pipeline needs hops");
  }
  let loopId: string;
  let title: string;
  if (input.loopId) {
    const snap = await child(
      db,
      projectId,
      RECORD_COLLECTIONS.loops,
      input.loopId,
    ).get();
    if (!snap.exists) {
      throw new RecordRuleBroken("not-found", "That item is unavailable");
    }
    const loop = recordLoopSchema.parse(snap.data());
    if (loop.state === "closed" || loop.needs === "person" || loop.run) {
      throw new RecordRuleBroken(
        "invalid",
        "A pipeline carries open work: a task or a finding",
      );
    }
    const handed =
      loop.assignee?.holderId === first.to.holderId &&
      loop.assignee.label === first.to.label;
    if (!handed) {
      await actOnLoop(
        db,
        grant,
        projectId,
        loop.id,
        { action: "assign", to: first.to },
        now,
      );
    }
    loopId = loop.id;
    title = loop.title;
  } else {
    title = input.title ?? "Pipeline";
    const [recorded] = await recordEvents(
      db,
      grant,
      projectId,
      [
        {
          clientId: `pipeline-${pipelineId}-0`,
          kind: "task",
          title,
          body: hopBody({
            step: 0,
            total: input.hops.length,
            from: null,
            result: null,
            expects: first.expects,
            body: input.body ?? null,
          }),
          data: { assignee: first.to },
        },
      ],
      now,
    );
    if (!recorded?.loopId) {
      throw new RecordRuleBroken("conflict", "The first hop wasn't handed");
    }
    loopId = recorded.loopId;
  }
  const at = now.toISOString();
  const pipeline = recordPipelineSchema.parse({
    id: pipelineId,
    projectId,
    title,
    hops: input.hops,
    steps: input.hops.map((_, index) => ({
      loopId: index === 0 ? loopId : null,
      startedAt: index === 0 ? at : null,
      finishedAt: null,
      outcome: null,
      result: null,
    })),
    current: 0,
    state: "running",
    waitingFor: null,
    loopIds: [loopId],
    startedBy: grant.actor,
    startedFor: grant.principalId,
    createdAt: at,
    updatedAt: at,
  });
  return db.runTransaction(async (tx) => {
    const ref = pipelineRef(db, projectId, pipelineId);
    const held = await tx.get(ref);
    if (held.exists) {
      return recordPipelineSchema.parse(held.data());
    }
    tx.create(ref, pipeline);
    writeInternalEvent(
      tx,
      db,
      projectId,
      grant.actor,
      now,
      "project",
      `Pipeline started: ${input.hops.map((hop) => whoWord(hop.to)).join(" → ")}`.slice(
        0,
        280,
      ),
      `pipeline:${pipelineId}:start`,
      { loopId },
    );
    return pipeline;
  });
}

/**
 * Hand the next hop its task, carrying what the last one left. The task is
 * written by the record on the starter's behalf, keyed by the chain and the
 * hop, so a retry finds the same task and never hands it twice.
 */
async function handNext(
  db: Firestore,
  pipeline: RecordPipeline,
  step: number,
  result: string | null,
  outcome: "done" | "skipped",
  now: Date,
): Promise<void> {
  const next = step + 1;
  const hop = pipeline.hops[next];
  const from = pipeline.hops[step];
  if (!hop || !from) {
    return;
  }
  const [recorded] = await recordEvents(
    db,
    systemGrant("pipeline", pipeline.startedFor),
    pipeline.projectId,
    [
      {
        clientId: `pipeline-${pipeline.id}-${next}`,
        kind: "task",
        title: pipeline.title,
        body: hopBody({
          step: next,
          total: pipeline.hops.length,
          from: whoWord(from.to),
          result,
          expects: hop.expects,
          body: null,
        }),
        data: { assignee: hop.to },
      },
    ],
    now,
  );
  const loopId = recorded?.loopId ?? null;
  if (!loopId) {
    return;
  }
  await db.runTransaction(async (tx) => {
    const ref = pipelineRef(db, pipeline.projectId, pipeline.id);
    const fresh = recordPipelineSchema.parse((await tx.get(ref)).data());
    if (fresh.steps[next]?.loopId) {
      return;
    }
    const at = now.toISOString();
    tx.set(
      ref,
      recordPipelineSchema.parse({
        ...fresh,
        steps: fresh.steps.map((s, index) =>
          index === step
            ? { ...s, finishedAt: at, outcome, result }
            : index === next
              ? { ...s, loopId, startedAt: at }
              : s,
        ),
        current: next,
        state: "running",
        waitingFor: null,
        loopIds: [...new Set([...fresh.loopIds, loopId])],
        updatedAt: at,
      }),
    );
  });
}

/** End a chain: done after its last hop, or stopped where it stands. */
async function end(
  db: Firestore,
  pipeline: RecordPipeline,
  how: { state: "done" | "stopped"; step: number; result: string | null },
  outcome: "done" | "dropped" | "skipped" | null,
  actor: ActorGrant["actor"],
  now: Date,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const ref = pipelineRef(db, pipeline.projectId, pipeline.id);
    const fresh = recordPipelineSchema.parse((await tx.get(ref)).data());
    if (fresh.state === "done" || fresh.state === "stopped") {
      return;
    }
    const at = now.toISOString();
    tx.set(
      ref,
      recordPipelineSchema.parse({
        ...fresh,
        steps: fresh.steps.map((s, index) =>
          index === how.step && s.finishedAt === null && outcome
            ? { ...s, finishedAt: at, outcome, result: how.result }
            : s,
        ),
        state: how.state,
        waitingFor: null,
        updatedAt: at,
      }),
    );
    writeInternalEvent(
      tx,
      db,
      pipeline.projectId,
      actor,
      now,
      "project",
      (how.state === "done"
        ? `Pipeline done: ${pipeline.title}`
        : `Pipeline stopped at step ${how.step + 1} of ${pipeline.hops.length}: ${pipeline.title}`
      ).slice(0, 280),
      `pipeline:${pipeline.id}:${how.state}`,
    );
  });
}

/** A hop's item closed: move the chain on, wait for a person, or stop. */
export async function onPipelineHopClosed(
  db: Firestore,
  closed: ClosedLoop,
): Promise<void> {
  const chains = await projectRef(db, closed.projectId)
    .collection(RECORD_COLLECTIONS.pipelines)
    .where("loopIds", "array-contains", closed.loop.id)
    .get();
  if (chains.empty) {
    return;
  }
  for (const doc of chains.docs) {
    const pipeline = recordPipelineSchema.parse(doc.data());
    const started =
      pipeline.steps.find((s) => s.loopId === closed.loop.id)?.startedAt ??
      pipeline.createdAt;
    const recent = await projectRef(db, closed.projectId)
      .collection(RECORD_COLLECTIONS.events)
      .where("recordedAt", ">=", started)
      .orderBy("recordedAt", "desc")
      .limit(200)
      .get();
    const outcome = onHopClosed({
      pipeline,
      loop: closed.loop,
      events: recent.docs.map((d) => recordEventSchema.parse(d.data())),
    });
    if (outcome.kind === "ignore") {
      continue;
    }
    if (outcome.kind === "stop") {
      await end(
        db,
        pipeline,
        { state: "stopped", step: outcome.step, result: null },
        "dropped",
        closed.grant.actor,
        closed.now,
      );
    } else if (outcome.kind === "finish") {
      await end(
        db,
        pipeline,
        { state: "done", step: outcome.step, result: outcome.result },
        "done",
        closed.grant.actor,
        closed.now,
      );
    } else if (outcome.kind === "advance") {
      await handNext(
        db,
        pipeline,
        outcome.step,
        outcome.result,
        "done",
        closed.now,
      );
    } else {
      await wait(db, pipeline, outcome.step, outcome.why, closed);
    }
  }
}

/**
 * The hop closed without what it promised: the chain holds, and the owners
 * get a question in Your call. Moving it on anyway, or stopping it, is theirs.
 */
async function wait(
  db: Firestore,
  pipeline: RecordPipeline,
  step: number,
  why: string,
  closed: ClosedLoop,
): Promise<void> {
  const at = closed.now.toISOString();
  const moved = await db.runTransaction(async (tx) => {
    const ref = pipelineRef(db, pipeline.projectId, pipeline.id);
    const fresh = recordPipelineSchema.parse((await tx.get(ref)).data());
    if (fresh.state !== "running" || fresh.current !== step) {
      return false;
    }
    tx.set(
      ref,
      recordPipelineSchema.parse({
        ...fresh,
        steps: fresh.steps.map((s, index) =>
          index === step ? { ...s, finishedAt: at, outcome: "done" } : s,
        ),
        state: "waiting",
        waitingFor: why,
        updatedAt: at,
      }),
    );
    return true;
  });
  const asker = closed.grant.actor.kind;
  if (!moved || (asker !== "person" && asker !== "agent")) {
    return;
  }
  await recordEvents(
    db,
    closed.grant,
    pipeline.projectId,
    [
      {
        clientId: `pipeline-${pipeline.id}-${step}-waiting`,
        kind: "question",
        title: `${why}: ${pipeline.title}. Move it on, or stop it?`.slice(
          0,
          280,
        ),
      },
    ],
    closed.now,
  );
}

/** A person moves a waiting chain on anyway, or stops one that's going. */
export async function actOnPipeline(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  pipelineId: string,
  action: PipelineAction,
  now: Date,
): Promise<RecordPipeline> {
  if (grant.actor.kind !== "person") {
    throw new RecordRuleBroken(
      "forbidden",
      "Only a person moves a pipeline on or stops it",
    );
  }
  const project = await loadProject(db, projectId);
  authorize(grant, project, "loops");
  const snap = await pipelineRef(db, projectId, pipelineId).get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "That pipeline is unavailable");
  }
  const pipeline = recordPipelineSchema.parse(snap.data());
  if (pipeline.state === "done" || pipeline.state === "stopped") {
    throw new RecordRuleBroken("conflict", "That pipeline has ended");
  }
  if (action.action === "stop") {
    await end(
      db,
      pipeline,
      { state: "stopped", step: pipeline.current, result: null },
      null,
      grant.actor,
      now,
    );
  } else {
    if (pipeline.state !== "waiting") {
      throw new RecordRuleBroken(
        "conflict",
        "It's moving on its own; only a waiting pipeline needs a push",
      );
    }
    const result = pipeline.steps[pipeline.current]?.result ?? null;
    if (pipeline.current === pipeline.hops.length - 1) {
      await end(
        db,
        { ...pipeline, state: "running" },
        { state: "done", step: pipeline.current, result },
        null,
        grant.actor,
        now,
      );
    } else {
      await handNext(db, pipeline, pipeline.current, result, "skipped", now);
    }
  }
  return readPipeline(db, grant, projectId, pipelineId);
}

export async function readPipeline(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  pipelineId: string,
): Promise<RecordPipeline> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const snap = await pipelineRef(db, projectId, pipelineId).get();
  if (!snap.exists) {
    throw new RecordRuleBroken("not-found", "That pipeline is unavailable");
  }
  return recordPipelineSchema.parse(snap.data());
}

/** A project's pipelines, newest first. */
export async function listPipelines(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<RecordPipeline[]> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.pipelines)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  return snap.docs.map((d) => recordPipelineSchema.parse(d.data()));
}
