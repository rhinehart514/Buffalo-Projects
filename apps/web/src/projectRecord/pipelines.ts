import {
  checkDataSchema,
  EVENT_KIND_RULES,
  type Actor,
  type Assignee,
  type PipelineExpect,
  type PipelineHop,
  type RecordEvent,
  type RecordLoop,
  type RecordPipeline,
} from "@buffalo/schema";

/**
 * Pure rules for pipelines: whether a hop left behind what it promised, and
 * what the chain does when a hop's item closes. Storage is pipelineStore.ts.
 */

/** Did this actor do the work of a hop handed to `to`? */
export function actsFor(to: Assignee, actor: Actor): boolean {
  if (actor.kind === "person") {
    return actor.id === to.holderId;
  }
  if (actor.kind !== "agent") {
    return false;
  }
  return (
    actor.holderId === to.holderId &&
    (to.label === null || actor.label === to.label)
  );
}

/** What a hop promised, in a few words. */
export function expectWord(expects: PipelineExpect): string {
  return expects.kind === "check"
    ? `a passing ${expects.name} check`
    : "a result";
}

function sameName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function withBody(event: RecordEvent): string {
  return event.body ? `${event.title}\n${event.body}` : event.title;
}

/**
 * What a hop left behind since it started: the newest passing check of the
 * named kind, or for a plain result the newest thing it recorded. A person
 * who closes their own hop has left their result by closing it.
 */
export function hopResult(input: {
  readonly hop: PipelineHop;
  readonly startedAt: string;
  readonly events: readonly RecordEvent[];
  readonly closedBy: Actor | null;
}): string | null {
  const { hop } = input;
  const mine = input.events
    .filter(
      (event) =>
        event.recordedAt >= input.startedAt &&
        actsFor(hop.to, event.actor) &&
        !EVENT_KIND_RULES[event.kind].internal &&
        event.kind !== "focus",
    )
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  if (hop.expects.kind === "check") {
    const { name } = hop.expects;
    const passed = mine.find((event) => {
      if (event.kind !== "check") {
        return false;
      }
      const check = checkDataSchema.safeParse(event.data).data;
      return check?.result === "pass" && sameName(check.name, name);
    });
    return passed ? withBody(passed) : null;
  }
  const latest = mine.find((event) => event.kind !== "task");
  if (latest) {
    return withBody(latest);
  }
  return input.closedBy?.kind === "person" && actsFor(hop.to, input.closedBy)
    ? "Done"
    : null;
}

export type HopOutcome =
  | { readonly kind: "ignore" }
  | { readonly kind: "stop"; readonly step: number }
  | {
      readonly kind: "wait";
      readonly step: number;
      readonly why: string;
    }
  | {
      readonly kind: "advance";
      readonly step: number;
      readonly result: string;
    }
  | { readonly kind: "finish"; readonly step: number; readonly result: string };

/**
 * What the chain does when one of its items closes. Only the hop now working
 * moves it; a close it has already handled (a retry) changes nothing.
 */
export function onHopClosed(input: {
  readonly pipeline: RecordPipeline;
  readonly loop: RecordLoop;
  readonly events: readonly RecordEvent[];
}): HopOutcome {
  const { pipeline, loop } = input;
  const step = pipeline.steps.findIndex((s) => s.loopId === loop.id);
  const current = pipeline.steps[step];
  const hop = pipeline.hops[step];
  if (
    step !== pipeline.current ||
    pipeline.state !== "running" ||
    !current ||
    !hop ||
    current.finishedAt !== null ||
    loop.state !== "closed"
  ) {
    return { kind: "ignore" };
  }
  if (loop.outcome !== "done") {
    return { kind: "stop", step };
  }
  const result = hopResult({
    hop,
    startedAt: current.startedAt ?? pipeline.createdAt,
    events: input.events,
    closedBy: loop.closedBy,
  });
  if (result === null) {
    return {
      kind: "wait",
      step,
      why: `Step ${step + 1} closed without ${expectWord(hop.expects)}`,
    };
  }
  return step === pipeline.hops.length - 1
    ? { kind: "finish", step, result }
    : { kind: "advance", step, result };
}

/** "koda → swarm → Jacob": who the chain passes through, by name. */
export function chainLine(
  hops: readonly PipelineHop[],
  name: (to: Assignee) => string,
): string {
  return hops.map((hop) => name(hop.to)).join(" → ");
}

/** "2 of 3", or what ended it. */
export function progressWord(pipeline: RecordPipeline): string {
  const total = pipeline.hops.length;
  if (pipeline.state === "done") {
    return `done, ${total} of ${total}`;
  }
  if (pipeline.state === "stopped") {
    return `stopped at ${pipeline.current + 1} of ${total}`;
  }
  return `${pipeline.current + 1} of ${total}`;
}

/** The task body a hop receives: where it sits, and what the last hop left. */
export function hopBody(input: {
  readonly step: number;
  readonly total: number;
  readonly from: string | null;
  readonly result: string | null;
  readonly expects: PipelineExpect;
  readonly body: string | null;
}): string {
  const lines = [
    `Step ${input.step + 1} of ${input.total}. Leave ${expectWord(input.expects)} when you close it.`,
  ];
  if (input.from && input.result) {
    lines.push("", `From ${input.from}:`, input.result);
  }
  if (input.body) {
    lines.push("", input.body);
  }
  return lines.join("\n").slice(0, 4000);
}
