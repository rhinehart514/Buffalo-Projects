import type { z } from "zod";

/** Something remembered between calls, and how many times it has changed. */
export interface Kept<T> {
  readonly version: number;
  readonly value: T;
}

export interface Keep {
  read(id: string): Promise<Kept<string> | null>;
  /** One change at a time for each id; two callers never lose each other's. */
  change(
    id: string,
    change: (current: string | null) => string,
  ): Promise<Kept<string>>;
  /** `lost`: it can no longer tell, so whoever watches should come back. */
  watch(id: string, changed: () => void, lost?: () => void): () => void;
}

const MOST_KEPT = 5_000;
const MOST_LETTERS = 64_000;
const KEPT_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/** When something changed now is forgotten, whichever store holds it. */
export const keptFor = (now: number) => now + KEPT_FOR_MS;

export function tooMuch(value: string): void {
  if (value.length > MOST_LETTERS) {
    throw new Error("That is more than can be kept in one place.");
  }
}

/** For tests and one process: a restart forgets, and two servers disagree. */
export function createMemoryKeep(now: () => number = Date.now): Keep {
  const kept = new Map<string, Kept<string> & { readonly at: number }>();
  const watchers = new Map<string, Set<() => void>>();
  const current = (id: string) => {
    const found = kept.get(id);
    return found && found.at + KEPT_FOR_MS > now() ? found : null;
  };
  return {
    read: (id) => Promise.resolve(current(id)),
    change: (id, change) =>
      Promise.resolve().then(() => {
        const before = current(id);
        const value = change(before?.value ?? null);
        tooMuch(value);
        const after = { version: (before?.version ?? 0) + 1, value, at: now() };
        kept.delete(id);
        kept.set(id, after);
        const oldest = kept.keys().next().value;
        if (kept.size > MOST_KEPT && oldest !== undefined) {
          kept.delete(oldest);
        }
        for (const changed of watchers.get(id) ?? []) {
          changed();
        }
        return after;
      }),
    watch(id, changed) {
      const mine = watchers.get(id) ?? new Set();
      watchers.set(id, mine.add(changed));
      return () => {
        mine.delete(changed);
        if (mine.size === 0) {
          watchers.delete(id);
        }
      };
    },
  };
}

/** One capability's own memory. It can't name, read or change another's. */
export interface Shelf {
  read<S extends z.ZodType>(
    id: string,
    schema: S,
  ): Promise<Kept<z.output<S>> | null>;
  change<S extends z.ZodType>(
    id: string,
    schema: S,
    change: (current: z.output<S> | null) => z.input<S>,
  ): Promise<Kept<z.output<S>>>;
}

export const shelfId = (owner: string, id: string) => `${owner}/${id}`;

export function shelfFor(keep: Keep, owner: string): Shelf {
  return {
    async read(id, schema) {
      const found = await keep.read(shelfId(owner, id));
      return (
        found && {
          version: found.version,
          value: schema.parse(JSON.parse(found.value)),
        }
      );
    },
    async change(id, schema, change) {
      const after = await keep.change(shelfId(owner, id), (text) =>
        JSON.stringify(
          schema.parse(
            change(text === null ? null : schema.parse(JSON.parse(text))),
          ),
        ),
      );
      return {
        version: after.version,
        value: schema.parse(JSON.parse(after.value)),
      };
    },
  };
}
