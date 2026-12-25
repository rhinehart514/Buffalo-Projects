"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

/*
 * What the signed-in pages read, kept once for every page under the shell:
 * Projects, a project and its Peek, Sources and Agents read the same entries.
 * A page shows what is here at once and reads again behind it, so moving
 * between them never starts from nothing twice. Every entry belongs to the
 * person who read it: a read for anyone else empties the lot.
 */

export interface OwnerRead<T> {
  /** The last good read; undefined until one lands. */
  readonly value: T | undefined;
  /** Why the last read failed, while no newer one has landed. */
  readonly error: string | null;
  /** When `value` was read (ms), 0 before the first. */
  readonly at: number;
}

const NOTHING: OwnerRead<never> = { value: undefined, error: null, at: 0 };

/** Read again on arrival only when the entry is older than this. */
export const FRESH_MS = 5_000;

let who: string | null = null;
const entries = new Map<string, OwnerRead<unknown>>();
const pending = new Map<string, Promise<void>>();
/** Who draws each key: a change wakes only the parts that show it. */
const listeners = new Map<string, Set<() => void>>();

/** Wakes whoever shows any of these keys, once each. */
function changed(keys: Iterable<string>) {
  const wake = new Set<() => void>();
  for (const key of keys) {
    listeners.get(key)?.forEach((listener) => wake.add(listener));
  }
  wake.forEach((listener) => listener());
}

function forget() {
  const held = [...entries.keys()];
  entries.clear();
  pending.clear();
  changed(held);
}

/** Entries are someone's: a read for anyone else starts empty. */
function as(uid: string) {
  if (uid !== who) {
    who = uid;
    forget();
  }
}

function put(key: string, next: OwnerRead<unknown>) {
  entries.set(key, next);
  changed([key]);
}

function messageOf(error: Error): string {
  return error instanceof Error && error.message
    ? error.message
    : "It didn’t load.";
}

/** What is held for `uid` under `key` right now. */
export function peekOwnerRead<T>(
  uid: string | null,
  key: string,
): OwnerRead<T> {
  if (!uid || uid !== who) {
    return NOTHING;
  }
  return (entries.get(key) as OwnerRead<T> | undefined) ?? NOTHING;
}

/**
 * Read `key` for `uid` unless a read is already on its way or the entry is
 * fresh (`force` reads anyway). A failed read keeps the last good value.
 */
export function readOwner<T>(
  uid: string,
  key: string,
  read: () => Promise<T>,
  { force = false }: { force?: boolean } = {},
): Promise<void> {
  as(uid);
  const onItsWay = pending.get(key);
  if (onItsWay) {
    // It may have been asked before the change this read is for.
    return force
      ? onItsWay.then(() =>
          who === uid ? readOwner(uid, key, read, { force }) : undefined,
        )
      : onItsWay;
  }
  const held = entries.get(key);
  if (!force && held && held.at && Date.now() - held.at < FRESH_MS) {
    return Promise.resolve();
  }
  const run = read().then(
    (value) => {
      if (who === uid) {
        put(key, { value, error: null, at: Date.now() });
      }
    },
    (error: Error) => {
      if (who === uid) {
        put(key, { ...(entries.get(key) ?? NOTHING), error: messageOf(error) });
      }
    },
  );
  const settled = run.finally(() => {
    if (pending.get(key) === settled) {
      pending.delete(key);
    }
  });
  pending.set(key, settled);
  return settled;
}

/** Put a value the page already knows (after a change it made). */
export function writeOwner<T>(uid: string, key: string, value: T): void {
  as(uid);
  put(key, { value, error: null, at: Date.now() });
}

/**
 * Read many keys with one request: `read` gets the keys not fresh and not
 * already on their way, and answers a value per key (missing ones are null).
 */
export function readOwnerMany<T>(
  uid: string,
  keys: readonly string[],
  read: (keys: readonly string[]) => Promise<Readonly<Record<string, T>>>,
  { force = false }: { force?: boolean } = {},
): Promise<void> {
  as(uid);
  const now = Date.now();
  const waits: Promise<void>[] = [];
  const due: string[] = [];
  for (const key of new Set(keys)) {
    const onItsWay = pending.get(key);
    const held = entries.get(key);
    if (onItsWay) {
      waits.push(onItsWay);
    } else if (force || !held?.at || now - held.at >= FRESH_MS) {
      due.push(key);
    }
  }
  if (due.length) {
    const run = read(due).then(
      (values) => {
        if (who !== uid) {
          return;
        }
        const at = Date.now();
        for (const key of due) {
          entries.set(key, { value: values[key] ?? null, error: null, at });
        }
        changed(due);
      },
      (error: Error) => {
        if (who !== uid) {
          return;
        }
        for (const key of due) {
          entries.set(key, {
            ...(entries.get(key) ?? NOTHING),
            error: messageOf(error),
          });
        }
        changed(due);
      },
    );
    const settled = run.finally(() => {
      for (const key of due) {
        if (pending.get(key) === settled) {
          pending.delete(key);
        }
      }
    });
    for (const key of due) {
      pending.set(key, settled);
    }
    waits.push(settled);
  }
  return Promise.all(waits).then(() => undefined);
}

function subscribe(keys: readonly string[], listener: () => void) {
  for (const key of keys) {
    const held = listeners.get(key) ?? new Set();
    listeners.set(key, held.add(listener));
  }
  return () => {
    for (const key of keys) {
      const held = listeners.get(key);
      held?.delete(listener);
      if (!held?.size) {
        listeners.delete(key);
      }
    }
  };
}

/**
 * What is held under `key`, drawn again only when that entry changes. Reads
 * nothing itself: useOwnerRead does.
 */
export function useHeldRead<T>(
  uid: string | null,
  key: string | null,
): OwnerRead<T> {
  return useSyncExternalStore(
    useCallback(
      (listener) => subscribe(key === null ? [] : [key], listener),
      [key],
    ),
    () => (key === null ? NOTHING : peekOwnerRead<T>(uid, key)),
    () => NOTHING,
  );
}

const NO_READS: readonly OwnerRead<never>[] = [];

/**
 * The entries `pick` chooses among `keys`, drawn again only when one it
 * chose changes. Pass a `keys` that keeps its identity while it is the same.
 */
export function useHeldReads<T>(
  keys: readonly string[],
  pick: () => readonly OwnerRead<T>[],
): readonly OwnerRead<T>[] {
  const last = useRef<readonly OwnerRead<T>[]>(NO_READS);
  return useSyncExternalStore(
    useCallback((listener) => subscribe(keys, listener), [keys]),
    () => {
      const next = pick();
      const held = last.current;
      if (
        next.length !== held.length ||
        next.some((read, index) => read !== held[index])
      ) {
        last.current = next;
      }
      return last.current;
    },
    () => NO_READS,
  );
}

/**
 * One entry, shown at once from what is held and read again on arrival (or
 * whenever `key` changes). Null `uid` or `key` reads nothing.
 */
export function useOwnerRead<T>(
  uid: string | null,
  key: string | null,
  read: () => Promise<T>,
): OwnerRead<T> & { readonly again: () => Promise<void> } {
  const held = useHeldRead<T>(uid, key);
  const latest = useRef(read);
  latest.current = read;
  useEffect(() => {
    if (uid && key) {
      void readOwner(uid, key, () => latest.current());
    }
  }, [uid, key]);
  return {
    ...held,
    again: () =>
      uid && key
        ? readOwner(uid, key, () => latest.current(), { force: true })
        : Promise.resolve(),
  };
}

const sources = new WeakMap<WeakKey, number>();
let lastSource = 0;

/**
 * A number for where reads come from (an injected API object), so two
 * sources never share an entry.
 */
export function sourceOf(thing: WeakKey): number {
  const known = sources.get(thing);
  if (known !== undefined) {
    return known;
  }
  lastSource += 1;
  sources.set(thing, lastSource);
  return lastSource;
}

/** Test seam: forget everything. */
export function forgetOwnerReads(): void {
  who = null;
  forget();
}
