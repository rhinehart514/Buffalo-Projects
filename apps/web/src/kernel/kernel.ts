import type { z } from "zod";

import { CannotCall, type Capability, type Ctx } from "./contract";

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
}

export interface Kernel {
  list(): readonly Capability[];
  get(name: string): Capability | null;
  call<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: z.input<I>,
  ): Promise<Answer<z.output<O>>>;
  /** The same, for a caller that only has a name and unchecked input. */
  callByName(name: string, input: unknown): Promise<Answer>;
}

interface KernelOptions {
  readonly capabilities: readonly Capability[];
  readonly today?: () => string;
}

/** Deep enough for real composition, short enough that a circle ends at once. */
const MOST_NESTED = 6;

export function createKernel({
  capabilities,
  today = todayIso,
}: KernelOptions): Kernel {
  const byName = new Map<string, Capability>();
  for (const capability of capabilities) {
    if (byName.has(capability.name)) {
      throw new Error(`Two capabilities are named ${capability.name}.`);
    }
    byName.set(capability.name, capability);
  }

  async function run<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    raw: unknown,
    used: Used[],
    depth: number,
  ): Promise<z.output<O>> {
    if (depth > MOST_NESTED) {
      throw new CannotCall(
        "nested",
        `${capability.name} is inside too many others. Stop at ${MOST_NESTED}.`,
      );
    }
    const input = capability.input.safeParse(raw);
    if (!input.success) {
      const issue = input.error.issues[0];
      const where = issue?.path.join(".");
      throw new CannotCall(
        "input",
        issue
          ? where
            ? `${where}: ${issue.message}`
            : issue.message
          : "Invalid",
      );
    }
    const ctx: Ctx = {
      today: today(),
      call: (next, nextInput) => run(next, nextInput, used, depth + 1),
    };
    const start = performance.now();
    try {
      return capability.output.parse(await capability.run(input.data, ctx));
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
  ): Promise<Answer<z.output<O>>> {
    const used: Used[] = [];
    return { output: await run(capability, input, used, 0), used };
  }

  return {
    list: () => [...byName.values()],
    get: (name) => byName.get(name) ?? null,
    call: answer,
    async callByName(name, input) {
      const capability = byName.get(name);
      if (!capability) {
        throw new CannotCall(
          "unknown",
          `No ${name}. There is ${[...byName.keys()].join(", ")}.`,
        );
      }
      return answer(capability, input);
    },
  };
}
