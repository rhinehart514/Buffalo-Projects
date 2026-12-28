import { CannotCall, type Capability } from "./contract";
import {
  firstAt,
  kindOf,
  neededFields,
  portsOf,
  shapeOf,
  type Kind,
} from "./shape";

/**
 * How capabilities find each other. Nobody writes these links: one fits after
 * another when the first gives a kind of thing (a town) the second needs.
 */
export interface Fit {
  readonly from: string;
  readonly to: string;
  /** Which part of the answer fills which field, by the kind they share. */
  readonly by: readonly {
    readonly kind: Kind;
    readonly path: readonly string[];
    readonly field: string;
  }[];
}

/** How `from`'s answer can feed `to`, or null when it can't fill what it needs. */
export function fitOf(from: Capability, to: Capability): Fit | null {
  const gives = portsOf(from.output);
  const needed = neededFields(to.input);
  const by = Object.entries(shapeOf(to.input)).flatMap(([field, schema]) => {
    const kind = kindOf(schema);
    const port = kind && gives.find((each) => each.kind === kind);
    return port ? [{ kind: port.kind, path: port.path, field }] : [];
  });
  const filled = new Set(by.map(({ field }) => field));
  return by.length > 0 && needed.every((field) => filled.has(field))
    ? { from: from.name, to: to.name, by }
    : null;
}

export function fitsAfter(
  from: Capability,
  others: readonly Capability[],
): readonly Fit[] {
  return others.flatMap((to) => {
    const fit = to === from ? null : fitOf(from, to);
    return fit ? [fit] : [];
  });
}

/** What another capability says about one part of an answer, or why it couldn't. */
export type AddedPart =
  | { readonly at: string; readonly output: Record<string, unknown> }
  | { readonly at: string; readonly missing: string };
export type Added = Readonly<Record<string, readonly AddedPart[]>>;

const MOST_PARTS = 20;
const WAIT_MS = 4_000;

type Run = (
  extra: Capability,
  input: Record<string, unknown>,
) => Promise<Record<string, unknown>>;

async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new CannotCall("unavailable", "It took too long.")),
          WAIT_MS,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Puts what `extras` know beside an answer: the forecast for each place's
 * town. Each distinct question is asked once, and one that fails leaves a
 * reason in its place, so an extra can never break the answer it is added to.
 */
export async function addTo(
  capability: Capability,
  output: Record<string, unknown>,
  extras: readonly Capability[],
  run: Run,
): Promise<Added> {
  const parts = await Promise.all(
    extras.map(async (extra): Promise<[string, readonly AddedPart[]]> => {
      const fit = extra.effect === "reads" ? fitOf(capability, extra) : null;
      if (!fit) {
        return [
          extra.name,
          [{ at: "", missing: "It doesn't fit this answer." }],
        ];
      }
      const list = fit.by[0]?.path[1] === "*" ? fit.by[0].path[0] : undefined;
      const rows = list ? output[list] : null;
      const targets = Array.isArray(rows)
        ? rows
            .slice(0, MOST_PARTS)
            .map((row: unknown, index) => ({ at: `${list}.${index}`, row }))
        : [{ at: "", row: output }];
      const asked = new Map<string, Promise<Record<string, unknown>>>();
      const added = await Promise.all(
        targets.map(async ({ at, row }): Promise<AddedPart> => {
          const input = Object.fromEntries(
            fit.by.flatMap(({ field, path }) => {
              const inRow = list !== undefined && path[0] === list;
              const value = firstAt(
                inRow ? row : output,
                inRow ? path.slice(2) : path,
              );
              return value === null || value === undefined
                ? []
                : [[field, value]];
            }),
          );
          // Asking anyway would answer for a default, as if it were this one's.
          if (Object.keys(input).length === 0) {
            return { at, missing: `It doesn't say its ${fit.by[0]?.kind}.` };
          }
          const question = JSON.stringify(input);
          const work = asked.get(question) ?? inTime(run(extra, input));
          asked.set(question, work);
          try {
            return { at, output: await work };
          } catch (error) {
            return {
              at,
              missing: error instanceof Error ? error.message : "It failed.",
            };
          }
        }),
      );
      return [extra.name, added];
    }),
  );
  return Object.fromEntries(parts);
}
