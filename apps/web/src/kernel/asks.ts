import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { CannotCall } from "./contract";
import type { Keep, Shelf } from "./keep";
import { shelfFor, shelfId } from "./keep";
import type { ActorGrant } from "./who";

export const ASK_STATES = [
  "waiting",
  "doing",
  "done",
  "no",
  "failed",
  "undoing",
  "undone",
  // Started, and nobody wrote down how it ended: look before trying again.
  "unsure",
] as const;

/** A question one person answers, about one exact change. */
const askSchema = z.object({
  id: z.string(),
  capability: z.string(),
  input: z.record(z.string(), z.unknown()),
  words: z.string(),
  owner: z.string(),
  page: z.string(),
  at: z.iso.datetime(),
  until: z.iso.datetime(),
  state: z.enum(ASK_STATES),
  /** When it last moved on. */
  moved: z.iso.datetime(),
  output: z.record(z.string(), z.unknown()).nullable(),
});
export type Ask = z.output<typeof askSchema>;

/** What a caller without the key is told instead of an answer. */
export const waitsSchema = z.object({
  ask: z.string(),
  words: z.string().describe("Exactly what the person is asked."),
  link: z.string().describe("Where its owner says yes or no."),
  until: z.iso.datetime(),
});
export type Waits = z.output<typeof waitsSchema>;

/** Thrown where an `acts` capability would have run: nothing has happened. */
export class WaitsForYes extends Error {
  constructor(readonly waits: Waits) {
    super(`Waits for a person's yes: ${waits.words}`);
    this.name = "WaitsForYes";
  }
}

const HOUR_MS = 60 * 60 * 1000;
const MOST_WAITING = 20;
/** Longer than any request lives, so one still going by then was cut off. */
const CUT_OFF_MS = 10 * 60 * 1000;
const idsSchema = z.array(z.string());

export function newKey(): string {
  return randomBytes(24).toString("base64url");
}
export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}
/** An account as an owner. Never 64 hex letters, so no key can stand for it. */
export function personOwner(uid: string): string {
  return `person:${uid}`;
}

/** What a caller holds that may prove an owner. */
export interface Proof {
  readonly key?: string | undefined;
  readonly who?: ActorGrant | null;
}

/** The owner this caller is. An agent is nobody's: it can only ask. */
export function ownerOf({ key, who }: Proof): string | null {
  return key !== undefined
    ? hashKey(key)
    : who?.scopes === "person"
      ? personOwner(who.principalId)
      : null;
}

export function isOwner(proof: Proof, owner: string): boolean {
  const mine = Buffer.from(ownerOf(proof) ?? "");
  const theirs = Buffer.from(owner);
  return mine.length === theirs.length && timingSafeEqual(mine, theirs);
}

export function publicAsk({ id, words, page, until }: Ask): Waits {
  return { ask: id, words, link: page, until };
}

/** The questions waiting on people, kept like anything else a capability keeps. */
export function createAsks(keep: Keep, now: () => Date) {
  const shelf: Shelf = shelfFor(keep, "asks");
  const read = async (id: string): Promise<Ask | null> => {
    const ask = (await shelf.read(id, askSchema))?.value ?? null;
    const cutOff =
      (ask?.state === "doing" || ask?.state === "undoing") &&
      Date.parse(ask.moved) + CUT_OFF_MS < now().getTime();
    return ask && cutOff ? { ...ask, state: "unsure" } : ask;
  };
  const expired = (ask: Ask) =>
    ask.state === "waiting" && ask.until < now().toISOString();

  return {
    read,
    watchId: (owner: string) => shelfId("asks", `of:${owner}`),
    /**
     * The same change asked twice is one question. A person doing it
     * themselves (`own`) starts it at once: only the record is kept.
     */
    async open(
      asking: Pick<Ask, "capability" | "input" | "words" | "owner" | "page">,
      own = false,
    ): Promise<Ask> {
      const listed = new Set(
        (await shelf.read(`of:${asking.owner}`, idsSchema))?.value,
      );
      const open = await this.waiting(asking.owner);
      const same = open.find(
        (ask) =>
          ask.words === asking.words &&
          ask.capability === asking.capability &&
          JSON.stringify(ask.input) === JSON.stringify(asking.input),
      );
      const started =
        own && same && (await this.move(same.id, "waiting", "doing"));
      if (started || (same && !own)) {
        return started || same;
      }
      if (!own && open.length >= MOST_WAITING) {
        throw new CannotCall(
          "refused",
          `${MOST_WAITING} questions already wait on this person. Let them answer first.`,
        );
      }
      const at = now();
      const ask: Ask = {
        ...asking,
        id: randomBytes(9).toString("base64url"),
        at: at.toISOString(),
        until: new Date(at.getTime() + HOUR_MS).toISOString(),
        moved: at.toISOString(),
        state: own ? "doing" : "waiting",
        output: null,
      };
      await shelf.change(ask.id, askSchema, () => ask);
      if (!own) {
        // Those past their hour leave as new ones come; none waiting ever does.
        const waiting = new Set(open.map(({ id }) => id));
        await shelf.change(`of:${ask.owner}`, idsSchema, (ids) => [
          ask.id,
          ...(ids ?? []).filter((id) => waiting.has(id) || !listed.has(id)),
        ]);
      }
      return ask;
    },
    async waiting(owner: string): Promise<Ask[]> {
      const ids = (await shelf.read(`of:${owner}`, idsSchema))?.value ?? [];
      const asks = await Promise.all(ids.map(read));
      return asks.filter(
        (ask): ask is Ask => ask?.state === "waiting" && !expired(ask),
      );
    },
    /** Moves a question on once. Null when somebody already did. */
    async move(
      id: string,
      from: Ask["state"],
      to: Ask["state"],
      output?: Ask["output"],
    ): Promise<Ask | null> {
      let moved = false;
      const after = await shelf.change(id, askSchema, (ask) => {
        if (!ask) {
          throw new Error("No such question.");
        }
        moved = ask.state === from && !expired(ask);
        return moved
          ? {
              ...ask,
              state: to,
              moved: now().toISOString(),
              output: output ?? ask.output,
            }
          : ask;
      });
      if (moved && from === "waiting") {
        // Whoever watches this person's questions hears about it.
        await shelf.change(`of:${after.value.owner}`, idsSchema, (ids) =>
          (ids ?? []).filter((each) => each !== id),
        );
      }
      return moved ? after.value : null;
    },
  };
}
