import type { z } from "zod";

/**
 * What a capability does to the world. `reads` changes nothing. The word is
 * said once, here; every way in (a page, HTTP, MCP) derives its rules from it.
 */
export type Effect = "reads";

export interface Ctx {
  readonly today: string;
  /** Use another capability, typed by the one you hand over. */
  call<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: z.input<I>,
  ): Promise<z.output<O>>;
}

/**
 * One thing Buffalo Projects can do, written once. Its answer is whatever
 * shape suits it: nothing here forces a list, a record or a screen.
 */
export interface Capability<
  I extends z.ZodObject = z.ZodObject,
  O extends z.ZodObject = z.ZodObject,
> {
  /** find_places_to_sell: what agents and addresses call it. */
  readonly name: string;
  readonly title: string;
  /** For someone, or an agent, deciding whether to use it. */
  readonly about: string;
  readonly by: string;
  readonly effect: Effect;
  readonly input: I;
  readonly output: O;
  /** The page a person sees it on, when it has one of its own. */
  readonly path?: string;
  run(input: z.output<I>, ctx: Ctx): Promise<z.input<O>> | z.input<O>;
}

/** Checks a capability as it is written, and keeps its exact types. */
export function defineCapability<I extends z.ZodObject, O extends z.ZodObject>(
  capability: Capability<I, O>,
): Capability<I, O> {
  return capability;
}

/** The caller asked for something that can't be: say what, and what would work. */
export class CannotCall extends Error {
  constructor(
    readonly kind: "unknown" | "input" | "nested",
    message: string,
  ) {
    super(message);
    this.name = "CannotCall";
  }
}

/** Where a person sees it: its own page, or the one every capability gets. */
export function capabilityPath({ name, path }: Capability): string {
  return path ?? `/lab/${name}`;
}
