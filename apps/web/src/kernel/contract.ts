import type { z } from "zod";

import type { Shelf } from "./keep";

/**
 * What a capability does to the world. `reads` changes nothing. `keeps`
 * remembers something for whoever holds its link. `acts` changes something a
 * person will notice, so a person says yes to the exact words first. The word
 * is said once, here; every way in (a page, HTTP, MCP) takes its rules from it.
 */
export type Effect = "reads" | "keeps" | "acts";

export interface Ctx {
  readonly today: string;
  readonly now: Date;
  /** What this capability remembers. Nobody else's. */
  readonly shelf: Shelf;
  /** Use another capability, typed by the one you hand over. */
  call<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: z.input<I>,
  ): Promise<z.output<O>>;
}

/** What a person is asked, and who may answer: whoever holds this secret. */
export interface Asking {
  readonly words: string;
  /** hashKey() of the owner's key. Null: nobody can say yes to this. */
  readonly owner: string | null;
  /** The page where its owner answers, when it isn't the capability's own. */
  readonly page?: string;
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
  /** What an `acts` capability asks its person, in the words they will see. */
  asks?(input: z.output<I>, ctx: Ctx): Promise<Asking> | Asking;
  /** Puts back what an `acts` capability changed. */
  undo?(
    input: z.output<I>,
    output: z.output<O>,
    ctx: Ctx,
  ): Promise<void> | void;
  /** The shelf id whose changes give this answer anew, for watching it live. */
  live?(input: z.output<I>): string | null;
}

/** Checks a capability as it is written, and keeps its exact types. */
export function defineCapability<I extends z.ZodObject, O extends z.ZodObject>(
  capability: Capability<I, O>,
): Capability<I, O> {
  return capability;
}

/** Where a person sees it: its own page, or the one every capability gets. */
export function capabilityPath({ name, path }: Capability): string {
  return path ?? `/lab/${name}`;
}

/** The caller asked for something that can't be: say what, and what would work. */
export class CannotCall extends Error {
  constructor(
    /** `unavailable`: a source it reads is down, so trying later may work. */
    readonly kind:
      | "unknown"
      | "input"
      | "nested"
      | "missing"
      | "refused"
      | "unavailable",
    message: string,
  ) {
    super(message);
    this.name = "CannotCall";
  }
}
