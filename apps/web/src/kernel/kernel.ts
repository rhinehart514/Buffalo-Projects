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
import { createMemoryKeep, shelfFor, shelfId, type Keep } from "./keep";
import { hasScope, type ActorGrant } from "./who";

import { todayIso } from "@/time/buffaloDate";

/** One use of a capability inside an answer, for seeing what it was built from. */
export interface Used {
  readonly name: string;
  readonly ms: number;
  readonly depth: number;
}

export interface Answer<O = Record<string, unknown>> {
  readonly output: O;
  readonly used: readonly Used[];
  /** What other capabilities added, by name. The answer itself never changes. */
  readonly added?: Added;
}

/** Who is asking, and what else they want on the answer. */
export interface Asked {
  /** Proves an owner. A page holds it; it is never given to an agent. */
  readonly key?: string;
  /** Other capabilities to put beside each part of the answer they fit. */
  readonly with?: readonly string[];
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
  callByName(name: string, input: unknown, asked?: Asked): Promise<Answer>;
  /** Calls `changed` whenever this answer may be different. Null: it never is. */
  watch(name: string, input: unknown, changed: () => void): (() => void) | null;
  /** What waits on whoever holds this key, or on the person signed in. */
  waiting(key?: string): Promise<readonly Ask[]>;
  watchWaiting(key: string | undefined, changed: () => void): () => void;
  ask(id: string): Promise<Ask | null>;
  decide(id: string, key: string | undefined, yes: boolean): Promise<Ask>;
  undo(id: string, key?: string): Promise<Ask>;
}

interface KernelOptions {
  readonly capabilities: readonly Capability[];
  readonly today?: () => string;
  readonly now?: () => Date;
  readonly keep?: Keep;
  /** Who is asking. One kernel serves one request. */
  readonly who?: ActorGrant | null;
  /** Where the request came from, for a capability that counts how often. */
  readonly from?: string | null;
}

type Outer = Pick<Capability, "name" | "effect" | "needs">;

/** Deep enough for real composition, short enough that a circle ends at once. */
const MOST_NESTED = 6;

function readInput<I extends z.ZodObject>(
  capability: Capability<I>,
  raw: unknown,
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

  function ctxFor(outer: Outer, used: Used[], depth: number): Ctx {
    return {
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
        return run(next, input, used, depth + 1);
      },
    };
  }

  async function run<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    raw: unknown,
    used: Used[],
    depth: number,
    allowed?: Proof & { readonly yes?: true },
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
    letIn(capability);
    const input = readInput(capability, raw);
    const ctx = ctxFor(capability, used, depth);
    if (capability.effect === "acts" && !allowed?.yes) {
      const asking = await capability.asks?.(input, ctx);
      if (!asking?.owner) {
        throw new CannotCall(
          "refused",
          `Nobody is there to say yes to ${capability.name}.`,
        );
      }
      if (!isOwner(allowed ?? {}, asking.owner)) {
        throw new WaitsForYes(
          publicAsk(
            await asks.open({
              capability: capability.name,
              input,
              words: asking.words,
              owner: asking.owner,
              page: asking.page ?? capabilityPath(capability),
            }),
          ),
        );
      }
    }
    const start = performance.now();
    try {
      return capability.output.parse(await capability.run(input, ctx));
    } finally {
      used.push({
        name: capability.name,
        ms: performance.now() - start,
        depth,
      });
    }
  }

  async function answer<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: unknown,
    asked: Asked = {},
  ): Promise<Answer<z.output<O>>> {
    const used: Used[] = [];
    const extras = (asked.with ?? []).map(known);
    const output = await run(
      capability,
      input,
      used,
      0,
      // The person themselves asked for exactly this, so that is their yes.
      { key: asked.key, who },
    );
    return extras.length === 0
      ? { output, used }
      : {
          output,
          used,
          added: await addTo(capability, output, extras, (extra, given) =>
            run(extra, given, used, 1),
          ),
        };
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
    watch(name, raw, changed) {
      const capability = known(name);
      letIn(capability);
      const id = capability.live?.(readInput(capability, raw)) ?? null;
      return id === null ? null : keep.watch(shelfId(name, id), changed);
    },
    waiting: async (key) => asks.waiting(owner(key)),
    watchWaiting: (key, changed) =>
      keep.watch(asks.watchId(owner(key)), changed),
    ask: (id) => asks.read(id),
    async decide(id, key, yes) {
      const ask = await mine(id, key);
      const moved = await asks.move(id, "waiting", yes ? "doing" : "no");
      if (!moved) {
        throw passed();
      }
      if (!yes) {
        return moved;
      }
      try {
        const output = await run(known(ask.capability), ask.input, [], 0, {
          yes: true,
        });
        return (await asks.move(id, "doing", "done", output)) ?? moved;
      } catch (error) {
        await asks.move(id, "doing", "failed");
        throw error;
      }
    },
    async undo(id, key) {
      const ask = await mine(id, key);
      const capability = known(ask.capability);
      if (!capability.undo || !ask.output) {
        throw new CannotCall("refused", "That can't be put back.");
      }
      const moved = await asks.move(id, "done", "undone");
      if (!moved) {
        throw passed();
      }
      await capability.undo(
        readInput(capability, ask.input),
        capability.output.parse(ask.output),
        ctxFor(capability, [], 0),
      );
      return moved;
    },
  };
}
