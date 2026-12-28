import type { Filters, Want } from "../contracts";

import { isHeldBack, REQUESTS, type Request } from "./requests";

/** What one reader made of a request, whichever reader it is. */
export interface Heard {
  readonly wants: readonly Want[];
  readonly has: Partial<Filters>;
  /** The titles it offered as an answer to the request. */
  readonly shown: readonly string[];
  /** It said there is no answer here. */
  readonly nothing: boolean;
}

/** Everything wrong with an answer, in words. Empty is a pass. */
export function misses(asked: Request, heard: Heard): string[] {
  const out: string[] = [];
  if (heard.wants[0] !== asked.want) {
    out.push(`want ${heard.wants[0] ?? "nothing"}, not ${asked.want}`);
  }
  for (const want of asked.also ?? []) {
    if (!heard.wants.includes(want)) {
      out.push(`missed ${want}`);
    }
  }
  const wanted: Record<string, unknown> = { ...asked.has };
  for (const [key, expected] of Object.entries(wanted)) {
    const got: unknown = heard.has[key as keyof Filters];
    const right = Array.isArray(expected)
      ? expected.every((one) => Array.isArray(got) && got.includes(one))
      : key === "about" || key === "employer"
        ? (typeof got === "string" ? got : "")
            .toLowerCase()
            .includes(String(expected))
        : Object.is(got, expected);
    if (!right) {
      out.push(`${key} ${String(got)}, not ${String(expected)}`);
    }
  }
  for (const key of asked.not ?? []) {
    if (heard.has[key] !== undefined) {
      out.push(`${key} ${String(heard.has[key])}, which nobody said`);
    }
  }
  const wrong = asked.never && heard.shown.find((x) => asked.never?.test(x));
  if (wrong) {
    out.push(`offered "${wrong}"`);
  }
  if (asked.nothing && !heard.nothing) {
    out.push("did not say there is no answer");
  }
  return out;
}

export interface Score {
  readonly passed: number;
  readonly of: number;
  readonly failed: readonly string[];
}

export const OPEN = REQUESTS.filter((_, i) => !isHeldBack(i));
export const HELD_BACK = REQUESTS.filter((_, i) => isHeldBack(i));

export async function score(
  hear: (request: Request) => Heard | Promise<Heard>,
  asked: readonly Request[],
): Promise<Score> {
  const failed: string[] = [];
  for (const request of asked) {
    const wrong = misses(request, await hear(request));
    if (wrong.length) {
      failed.push(`${request.said}: ${wrong.join("; ")}`);
    }
  }
  return { passed: asked.length - failed.length, of: asked.length, failed };
}
