import type { z } from "zod";

import type { Waits } from "@/kernel/asks";
import type { Capability } from "@/kernel/contract";

/*
 * Any capability from a screen, with its real types:
 *
 *   import type { forecast } from "./capability";
 *   const answer = await ask<typeof forecast>("forecast", { town: "Buffalo" });
 *
 * The type import leaves no code behind, so a screen never ships the server's.
 */
type InputOf<C extends Capability> = z.input<C["input"]>;
type OutputOf<C extends Capability> = z.output<C["output"]>;

/** A person hasn't said yes yet: nothing has happened. */
export class StillWaiting extends Error {
  constructor(readonly waits: Waits) {
    super(waits.words);
  }
}

async function read(response: Response) {
  // SAFETY: every /api/capabilities answer is this; the output was checked on its way out.
  const body = (await response.json()) as { error?: string; waits?: Waits };
  if (body.waits && response.status === 202) {
    throw new StillWaiting(body.waits);
  }
  if (!response.ok) {
    throw new Error(body.error ?? "That didn't work. Try again.");
  }
  return body;
}

interface Options {
  /** The key that proves an owner, kept on their own device. */
  readonly key?: string | undefined;
  readonly signal?: AbortSignal;
}

const headers = ({ key }: Options): HeadersInit => ({
  "Content-Type": "application/json",
  ...(key ? { "x-owner-key": key } : {}),
});

export async function ask<C extends Capability>(
  name: C["name"],
  input: InputOf<C>,
  options: Options = {},
): Promise<OutputOf<C>> {
  const response = await fetch(`/api/capabilities/${name}`, {
    method: "POST",
    headers: headers(options),
    body: JSON.stringify(input),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  // SAFETY: the kernel parsed this with the capability's own output schema.
  return (await read(response)) as OutputOf<C>;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RETRY_MS = 1_500;

/** Follows a live answer, coming back after a dropped connection. */
async function follow<T>(
  url: string,
  got: (value: T) => void,
  options: Options,
): Promise<void> {
  const { signal } = options;
  while (!signal?.aborted) {
    try {
      const response = await fetch(url, {
        headers: headers(options),
        ...(signal ? { signal } : {}),
      });
      const reader = response.ok
        ? response.body?.pipeThrough(new TextDecoderStream()).getReader()
        : undefined;
      let rest = "";
      for (;;) {
        const chunk = await reader?.read();
        if (!chunk || chunk.done) {
          break;
        }
        const parts = (rest + chunk.value).split("\n\n");
        rest = parts.pop() ?? "";
        for (const part of parts) {
          if (part.startsWith("data: ")) {
            // SAFETY: the server's own checked answer, as in ask().
            got(JSON.parse(part.slice(6)) as T);
          }
        }
      }
    } catch {
      // Dropped: come back below unless the screen is gone.
    }
    if (!signal?.aborted) {
      await wait(RETRY_MS);
    }
  }
}

/** The answer now and every time it changes. Returns how to stop. */
export function watch<C extends Capability>(
  name: C["name"],
  input: InputOf<C>,
  got: (answer: OutputOf<C>) => void,
): () => void {
  const stop = new AbortController();
  const params = new URLSearchParams({ live: "1" });
  for (const [field, value] of Object.entries(input)) {
    if (value !== undefined) {
      params.set(
        field,
        typeof value === "string" ? value : JSON.stringify(value),
      );
    }
  }
  void follow(`/api/capabilities/${name}?${params}`, got, {
    signal: stop.signal,
  });
  return () => stop.abort();
}

export interface WaitingAsk {
  readonly id: string;
  readonly words: string;
  readonly at: string;
}

/** What waits on whoever holds this key. */
export function watchAsks(
  key: string,
  got: (waiting: readonly WaitingAsk[]) => void,
): () => void {
  const stop = new AbortController();
  void follow<{ waiting: readonly WaitingAsk[] }>(
    "/api/capabilities/asks",
    ({ waiting }) => got(waiting),
    { key, signal: stop.signal },
  );
  return () => stop.abort();
}

export async function answerAsk(
  key: string,
  id: string,
  say: "yes" | "no" | "undo",
): Promise<void> {
  await read(
    await fetch("/api/capabilities/asks", {
      method: "POST",
      headers: headers({ key }),
      body: JSON.stringify({ ask: id, say }),
    }),
  );
}
