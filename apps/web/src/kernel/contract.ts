import type { AgentScope } from "@buffalo/schema";
import type { z } from "zod";

import type { Shelf } from "./keep";
import type { ActorGrant } from "./who";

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
  /**
   * Who asked. Null unless the capability says it `needs` them, so an answer
   * that could be kept for everybody never depends on one person.
   */
  readonly who: ActorGrant | null;
  /**
   * The same for every try of one yes, and null for anything that needs none.
   * Hand it to whoever does the thing, so trying again can't do it twice.
   */
  readonly once: string | null;
  /**
   * The address this came from, as a budget counts it. Null when it only
   * reads, for the same reason, and when nobody could say.
   */
  readonly from: string | null;
  /** What this capability remembers. Nobody else's. */
  readonly shelf: Shelf;
  /** Use another capability, typed by the one you hand over. */
  call<I extends z.ZodObject, O extends z.ZodObject>(
    capability: Capability<I, O>,
    input: z.input<I>,
  ): Promise<z.output<O>>;
}

/** What a person is asked, and who may answer. */
export interface Asking {
  readonly words: string;
  /**
   * personOwner() of an account, or hashKey() of a secret only the owner's
   * page holds. Null: nobody can say yes to this.
   */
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
  /** It is somebody's own: they sign in, and their agent holds this scope. */
  readonly needs?: AgentScope | undefined;
  /** False while its gate is shut: then it is nowhere at all. */
  readonly open?: () => boolean;
  /** Its answer comes from somebody else's server as you ask, not from ours. */
  readonly outside?: true;
  /** Its answer may change any second, so no copy of it is ever kept. */
  readonly fresh?: true;
  /** For what `keeps`: asked the same thing again, it leaves nothing more. */
  readonly idempotent?: true;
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

/** The caller, for a capability that `needs` one: the kernel let nobody else in. */
export function whoIn(ctx: Ctx): ActorGrant {
  if (!ctx.who) {
    throw new Error("Only a capability with `needs` may ask who this is.");
  }
  return ctx.who;
}

/** Where a person sees it: its own page, or the one every capability gets. */
export function capabilityPath({ name, path }: Capability): string {
  return path ?? `/developers/${name}`;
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
      | "sign-in"
      | "refused"
      | "too-many"
      | "unavailable",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "CannotCall";
  }
}
