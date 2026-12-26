import type { z } from "zod";

import {
  createAsks,
  hashKey,
  holdsKey,
  publicAsk,
  WaitsForYes,
  type Ask,
} from "./asks";
import {
  CannotCall,
  capabilityPath,
  type Capability,
  type Ctx,
} from "./contract";
import { addTo, type Added } from "./fit";
import { createMemoryKeep, shelfFor, shelfId, type Keep } from "./keep";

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
  waiting(key: string): Promise<readonly Ask[]>;
  watchWaiting(key: string, changed: () => void): () => void;
  ask(id: string): Promise<Ask | null>;
  decide(id: string, key: string, yes: boolean): Promise<Ask>;
  undo(id: string, key: string): Promise<Ask>;
}

interface KernelOptions {
  readonly capabilities: readonly Capability[];
  readonly today?: () => string;
  readonly now?: () => Date;
  readonly keep?: Keep;
}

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
}: KernelOptions): Kernel {
  const byName = new Map<string, Capability>();
  for (const capability of capabilities) {
    if (byName.has(capability.name)) {
      throw new Error(`Two capabilities are named ${capability.name}.`);
    }
    if (capability.effect === "acts" && !capability.asks) {
      throw new Error(`${capability.name} acts, so say what it asks first.`);
    }
    byName.set(capability.name, capability);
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

  function ctxFor(name: string, used: Used[], depth: number): Ctx {
    return {
      today: today(),
      now: now(),
      shelf: shelfFor(keep, name),
      // A nested call never carries the key: an owner's yes to one thing is
      // not a yes to whatever is inside it.
      call: (next, input) => run(next, input, used, depth + 1),
    };
  }

  async function run<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    raw: unknown,
    used: Used[],
    depth: number,
    allowed?: { readonly key?: string; readonly yes?: true },
  ): Promise<z.output<O>> {
    if (depth > MOST_NESTED) {
      throw new CannotCall(
        "nested",
        `${capability.name} is inside too many others. Stop at ${MOST_NESTED}.`,
      );
    }
    const input = readInput(capability, raw);
    const ctx = ctxFor(capability.name, used, depth);
    if (capability.effect === "acts" && !allowed?.yes) {
      const asking = await capability.asks?.(input, ctx);
      if (!asking?.owner) {
        throw new CannotCall(
          "refused",
          `Nobody is there to say yes to ${capability.name}.`,
        );
      }
      if (!holdsKey(allowed?.key, asking.owner)) {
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
      asked.key ? { key: asked.key } : undefined,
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
  async function mine(id: string, key: string): Promise<Ask> {
    const ask = await asks.read(id);
    if (!ask || !holdsKey(key, ask.owner)) {
      throw new CannotCall("missing", "No question like that waits on you.");
    }
    return ask;
  }
  const passed = () =>
    new CannotCall("refused", "That was already answered, or its hour is up.");

  return {
    list: () => [...byName.values()],
    get: (name) => byName.get(name) ?? null,
    call: answer,
    callByName: async (name, input, asked) => answer(known(name), input, asked),
    watch(name, raw, changed) {
      const capability = known(name);
      const id = capability.live?.(readInput(capability, raw)) ?? null;
      return id === null ? null : keep.watch(shelfId(name, id), changed);
    },
    waiting: (key) => asks.waiting(hashKey(key)),
    watchWaiting: (key, changed) =>
      keep.watch(asks.watchId(hashKey(key)), changed),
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
        ctxFor(capability.name, [], 0),
      );
      return moved;
    },
  };
}
