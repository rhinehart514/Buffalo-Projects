import type { z } from "zod";

import {
  createAsks,
  isOwner,
  ownerOf,
  publicAsk,
  WaitsForYes,
  type Ask,
  type Proof,
} from "./asks";
import {
  CannotCall,
  capabilityPath,
  type Capability,
  type Ctx,
} from "./contract";
import { addTo, type Added } from "./fit";
import { sent, type Json } from "./json";
import { createMemoryKeep, shelfFor, shelfId, type Keep } from "./keep";
import { hasScope, type ActorGrant } from "./who";

import { todayIso } from "@/time/buffaloDate";

/** One use of a capability inside an answer, for seeing what it was built from. */
export interface Used {
  readonly name: string;
  readonly ms: number;
  readonly depth: number;
}

export interface Answer<O = z.output<z.ZodObject>> {
  readonly output: O;
  readonly used: readonly Used[];
  /** What other capabilities added, by name. The answer itself never changes. */
  readonly added?: Added | undefined;
  /** Whether a copy may be handed to the next to ask the same. */
  readonly keepable: boolean;
  /** Set when the person acted themselves: what undo() takes. */
  readonly did?: string | undefined;
}

/** Who is asking, and what else they want on the answer. */
export interface Asked {
  /** Proves an owner. A page holds it; it is never given to an agent. */
  readonly key?: string | undefined;
  /** Other capabilities to put beside each part of the answer they fit. */
  readonly with?: readonly string[] | undefined;
}

export interface Kernel {
  list(): readonly Capability[];
  get(name: string): Capability | null;
  call<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: z.input<I>,
    asked?: Asked,
  ): Promise<Answer<z.output<O>>>;
  /** The same, for a caller that only has a name and unchecked input. */
  callByName(name: string, input: Json, asked?: Asked): Promise<Answer>;
  /** Calls `changed` whenever this answer may be different. Null: it never is. */
  watch(
    name: string,
    input: Json,
    changed: () => void,
    lost?: () => void,
  ): (() => void) | null;
  /** What waits on whoever holds this key, or on the person signed in. */
  waiting(key?: string): Promise<readonly Ask[]>;
  watchWaiting(
    key: string | undefined,
    changed: () => void,
    lost?: () => void,
  ): () => void;
  ask(id: string): Promise<Ask | null>;
  decide(id: string, key: string | undefined, yes: boolean): Promise<Ask>;
  undo(id: string, key?: string): Promise<Ask>;
}

interface KernelOptions {
  readonly capabilities: readonly Capability[];
  readonly today?: (() => string) | undefined;
  readonly now?: () => Date;
  readonly keep?: Keep;
  /** Who is asking. One kernel serves one request. */
  readonly who?: ActorGrant | null;
  /** The address asking, for whatever counts how often one may. */
  readonly from?: string | null;
  /** Called before anything reads somebody else's server; throws to stop it. */
  readonly beforeOutside?: (() => Promise<void>) | undefined;
}

/** One answer being made, however many capabilities it takes. */
interface Trip {
  readonly used: Used[];
  calls: number;
  /** False once any part may be different a second later. */
  keepable: boolean;
  readonly until: number;
  /** The record of what the person did themselves, so they can undo it. */
  did?: string;
}
const MOST_CALLS = 60;
const MOST_MS = 20_000;
const newTrip = (): Trip => ({
  used: [],
  calls: 0,
  keepable: true,
  until: performance.now() + MOST_MS,
});

/** It ran, and what it said can't be read or kept. Never "it failed". */
class RanAnyway extends Error {}

type Outer = Pick<Capability, "name" | "effect" | "needs">;

/** Deep enough for real composition, short enough that a circle ends at once. */
const MOST_NESTED = 6;

function readInput<I extends z.ZodObject>(
  capability: Capability<I>,
  raw: Json | z.input<I>,
): z.output<I> {
  const input = capability.input.safeParse(raw);
  if (input.success) {
    return input.data;
  }
  const issue = input.error.issues[0];
  const where = issue?.path.join(".");
  throw new CannotCall(
    "input",
    issue ? (where ? `${where}: ${issue.message}` : issue.message) : "Invalid",
  );
}

export function createKernel({
  capabilities,
  today = todayIso,
  now = () => new Date(),
  keep = createMemoryKeep(),
  who = null,
  from = null,
  beforeOutside,
}: KernelOptions): Kernel {
  const byName = new Map<string, Capability>();
  for (const capability of capabilities) {
    if (byName.has(capability.name)) {
      throw new Error(`Two capabilities are named ${capability.name}.`);
    }
    if (capability.effect === "acts" && !capability.asks) {
      throw new Error(`${capability.name} acts, so say what it asks first.`);
    }
    if (capability.open?.() !== false) {
      byName.set(capability.name, capability);
    }
  }
  const asks = createAsks(keep, now);

  function known(name: string): Capability {
    const capability = byName.get(name);
    if (!capability) {
      throw new CannotCall(
        "unknown",
        `No ${name}. There is ${[...byName.keys()].join(", ")}.`,
      );
    }
    return capability;
  }

  /** Somebody's own things are only for them, and an agent they let in. */
  function letIn({ name, needs }: Pick<Capability, "name" | "needs">): void {
    if (needs && !who) {
      throw new CannotCall("sign-in", `Sign in to use ${name}.`);
    }
    if (needs && who && !hasScope(who, needs)) {
      throw new CannotCall(
        "refused",
        `This key can't use ${name}: it needs ${needs}.`,
      );
    }
  }

  function ctxFor(
    outer: Outer,
    trip: Trip,
    depth: number,
    once: string | null,
  ): Ctx {
    return {
      once,
      today: today(),
      now: now(),
      who: outer.needs ? who : null,
      from: outer.effect === "reads" ? null : from,
      shelf: shelfFor(keep, outer.name),
      // A nested call never carries the key: an owner's yes to one thing is
      // not a yes to whatever is inside it.
      call(next, input) {
        // An `acts` inside anything only ever asks, so this is the one to stop.
        if (outer.effect === "reads" && next.effect !== "reads") {
          throw new CannotCall(
            "refused",
            `${outer.name} only reads, and ${next.name} ${next.effect}.`,
          );
        }
        if (next.needs && !outer.needs) {
          throw new CannotCall(
            "refused",
            `${next.name} is somebody's own, so ${outer.name} must say it needs them.`,
          );
        }
        return run(next, input, trip, depth + 1);
      },
    };
  }

  async function run<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    raw: Json | z.input<I>,
    trip: Trip,
    depth: number,
    allowed?: Proof & { readonly once?: string },
  ): Promise<z.output<O>> {
    if (depth > MOST_NESTED) {
      throw new CannotCall(
        "nested",
        `${capability.name} is inside too many others. Stop at ${MOST_NESTED}.`,
      );
    }
    // Holding a capability is not a way around its gate: shut, it is nowhere.
    if (capability.open?.() === false) {
      throw new CannotCall("unknown", `No ${capability.name}.`);
    }
    trip.calls += 1;
    if (trip.calls > MOST_CALLS || performance.now() > trip.until) {
      throw new CannotCall(
        "refused",
        `That takes too much at once: ${MOST_CALLS} uses in ${MOST_MS / 1000} seconds is the most. Ask for less.`,
      );
    }
    letIn(capability);
    if (capability.outside) {
      await beforeOutside?.();
    }
    trip.keepable &&= !capability.outside && !capability.fresh;
    const input = readInput(capability, raw);
    const ctx = ctxFor(capability, trip, depth, allowed?.once ?? null);
    if (capability.effect === "acts" && allowed?.once === undefined) {
      const asking = await capability.asks?.(input, ctx);
      if (!asking?.owner) {
        throw new CannotCall(
          "refused",
          `Nobody is there to say yes to ${capability.name}.`,
        );
      }
      const own = isOwner(allowed ?? {}, asking.owner);
      const ask = await asks.open(
        {
          capability: capability.name,
          input,
          words: asking.words,
          owner: asking.owner,
          page: asking.page ?? capabilityPath(capability),
        },
        own,
      );
      if (!own) {
        throw new WaitsForYes(publicAsk(ask));
      }
      trip.did = ask.id;
      return capability.output.parse((await carryOut(ask, trip)).output);
    }
    const start = performance.now();
    try {
      const said = await capability.run(input, ctx);
      const read = capability.output.safeParse(said);
      if (read.success) {
        return read.data;
      }
      throw capability.effect === "acts"
        ? new RanAnyway(read.error.message)
        : read.error;
    } finally {
      trip.used.push({
        name: capability.name,
        ms: performance.now() - start,
        depth,
      });
    }
  }

  /**
   * Does what a person said yes to, and writes down how it ended. Only what
   * threw while it ran is "failed": something that happened and couldn't be
   * written down says so, because trying it again would do it twice.
   */
  async function carryOut(ask: Ask, trip: Trip): Promise<Ask> {
    let output: Ask["output"] = null;
    try {
      output = await run(known(ask.capability), ask.input, trip, 0, {
        once: ask.id,
      });
    } catch (error) {
      if (!(error instanceof RanAnyway)) {
        await asks.move(ask.id, "doing", "failed").catch(() => null);
        throw error;
      }
    }
    const done = await asks
      .move(ask.id, "doing", "done", output)
      // What it said may be too long to keep; that it happened never is.
      .catch(() => asks.move(ask.id, "doing", "done"))
      .catch(() => null);
    if (!done?.output) {
      throw new CannotCall(
        "unavailable",
        "It was done, but we couldn't keep a record of it. Look before trying again.",
      );
    }
    return done;
  }

  async function answer<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: Json | z.input<I>,
    asked: Asked = {},
  ): Promise<Answer<z.output<O>>> {
    const trip = newTrip();
    const extras = (asked.with ?? []).map(known);
    const output = await run(
      capability,
      input,
      trip,
      0,
      // The person themselves asked for exactly this, so that is their yes.
      { key: asked.key, who },
    );
    const added =
      extras.length > 0
        ? await addTo(capability, sent(output), extras, async (extra, given) =>
            sent(await run(extra, given, trip, 1)),
          )
        : undefined;
    const { used, did, keepable } = trip;
    return { output, used, did, keepable, added };
  }

  /** The question, only for the person it was put to. */
  async function mine(id: string, key?: string): Promise<Ask> {
    const ask = await asks.read(id);
    if (!ask || !isOwner({ key, who }, ask.owner)) {
      throw new CannotCall("missing", "No question like that waits on you.");
    }
    return ask;
  }
  const owner = (key?: string): string => {
    const found = ownerOf({ key, who });
    if (!found) {
      throw new CannotCall("missing", "Nothing waits on you here.");
    }
    return found;
  };
  const passed = () =>
    new CannotCall("refused", "That was already answered, or its hour is up.");

  return {
    list: () => [...byName.values()],
    get: (name) => byName.get(name) ?? null,
    call: answer,
    callByName: async (name, input, asked) => answer(known(name), input, asked),
    watch(name, raw, changed, lost) {
      const capability = known(name);
      letIn(capability);
      const id = capability.live?.(readInput(capability, raw)) ?? null;
      return id === null ? null : keep.watch(shelfId(name, id), changed, lost);
    },
    waiting: async (key) => asks.waiting(owner(key)),
    watchWaiting: (key, changed, lost) =>
      keep.watch(asks.watchId(owner(key)), changed, lost),
    ask: (id) => asks.read(id),
    async decide(id, key, yes) {
      await mine(id, key);
      const moved = await asks.move(id, "waiting", yes ? "doing" : "no");
      if (!moved) {
        throw passed();
      }
      if (!yes) {
        return moved;
      }
      return carryOut(moved, newTrip());
    },
    async undo(id, key) {
      const ask = await mine(id, key);
      const capability = known(ask.capability);
      if (!capability.undo || !ask.output) {
        throw new CannotCall("refused", "That can't be put back.");
      }
      const moved = await asks.move(id, "done", "undoing");
      if (!moved) {
        throw passed();
      }
      try {
        await capability.undo(
          readInput(capability, ask.input),
          capability.output.parse(ask.output),
          ctxFor(capability, newTrip(), 0, id),
        );
      } catch (error) {
        await asks.move(id, "undoing", "done");
        throw error;
      }
      return (await asks.move(id, "undoing", "undone")) ?? moved;
    },
  };
}
