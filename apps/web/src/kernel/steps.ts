import { z } from "zod";

import { waitsSchema, WaitsForYes } from "./asks";
import type { Capability, Ctx } from "./contract";
import {
  isNumber,
  isObject,
  isText,
  sent,
  type Json,
  type JsonObject,
} from "./json";
import {
  firstAt,
  KINDS,
  kindOf,
  means,
  plain,
  fieldsOf,
  stepInto,
} from "./shape";

/**
 * A new capability made of others, written as data: which to use, what to give
 * each, what to answer. No code runs, so anybody's can be checked in full
 * before it starts. What comes out is a Capability like any other, so one can
 * be a step in the next.
 *
 * `$places.places.0.name` points at an earlier step's answer, `$town` at the
 * input, `$item` at the one being gone through, `$today` at the day.
 */
const testSchema = z
  .object({
    of: z.string().describe("What to look at, such as $item.status."),
    is: z.union([z.string(), z.number(), z.boolean()]).optional(),
    over: z.number().optional(),
    under: z.number().optional(),
    has: z.string().optional().describe("Holds these words."),
  })
  .strict();

export const stepSchema = z
  .object({
    use: z.string().describe("A tool's name."),
    with: z
      .record(z.string(), z.json())
      .default({})
      .describe("Its input. $step.path fills in an earlier answer."),
    each: z
      .string()
      .optional()
      .describe(
        "Do it once for each thing in this list, such as $places.places.",
      ),
    only: z
      .array(testSchema)
      .max(5)
      .default([])
      .describe("Only when all hold."),
  })
  .strict();

export const stepsSchema = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_]{2,40}$/u, "Use small_letters."),
    title: z.string().min(1).max(80),
    about: z.string().min(1).max(400),
    by: z.string().min(1).max(80),
    input: z
      .record(
        z.string().regex(/^[a-z][A-Za-z0-9]*$/u),
        z
          .object({
            is: z.enum(["text", "number"]).default("text"),
            kind: z
              .enum(["town", "day", "money", "words", "place"])
              .optional()
              .describe("What it means, so others can fill it in."),
            about: z.string().max(200),
            default: z.union([z.string(), z.number()]).optional(),
          })
          .strict(),
      )
      .default({}),
    steps: z.record(z.string().regex(/^[a-z][A-Za-z0-9]*$/u), stepSchema),
    answer: z
      .record(z.string(), z.string())
      .describe("What to give back, such as { sky: $sky }."),
  })
  .strict();
export type Steps = z.input<typeof stepsSchema>;
type ReadSteps = z.output<typeof stepsSchema>;

const MOST_STEPS = 12;
const MOST_EACH = 20;
const WHOLE = /^\$([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)*)$/u;
const INSIDE = /\{\$([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)*)\}/gu;

type Schema = z.core.$ZodType;

function inputSchema({ input }: ReadSteps): z.ZodObject {
  const fields = Object.entries(input).map(([name, field]) => {
    const base = (
      field.is === "number" ? z.number() : z.string().max(500)
    ).describe(field.about);
    const tagged = field.kind ? means(field.kind, base) : base;
    const { default: standing } = field;
    return [
      name,
      standing === undefined ? tagged : z.prefault(tagged, () => standing),
    ] as const;
  });
  return z.strictObject(Object.fromEntries(fields));
}

/** What `$a.b.0` holds, by schema; null when there is no such thing. */
function schemaAt(ref: string, known: ReadonlyMap<string, Schema>) {
  const [root = "", ...path] = ref.split(".");
  let at: Schema | null = known.get(root) ?? null;
  for (const step of path) {
    at = at && stepInto(at, step);
  }
  return at;
}

function refsIn(value: Json): string[] {
  if (isText(value)) {
    const whole = WHOLE.exec(value)?.[1];
    return whole
      ? [whole]
      : [...value.matchAll(INSIDE)].flatMap(([, ref]) => ref ?? []);
  }
  return Array.isArray(value) || isObject(value)
    ? Object.values(value).flatMap(refsIn)
    : [];
}

const typeName = (schema: Schema) => plain(schema)._zod.def.type;

interface Checked {
  readonly problems: readonly string[];
  readonly capability: Capability | null;
}

/** Everything wrong at once, each with what would work; or the capability. */
export function makeFromSteps(
  raw: Json,
  lookup: (name: string) => Capability | null,
  names: readonly string[],
): Checked {
  const read = stepsSchema.safeParse(raw);
  if (!read.success) {
    return {
      problems: read.error.issues.map(
        ({ path, message }) => `${path.join(".") || "steps"}: ${message}`,
      ),
      capability: null,
    };
  }
  const spec = read.data;
  const problems: string[] = [];
  const steps = Object.entries(spec.steps);
  if (steps.length > MOST_STEPS) {
    problems.push(`steps: ${MOST_STEPS} at most.`);
  }
  if (lookup(spec.name)) {
    problems.push(`name: ${spec.name} is taken.`);
  }
  const input = inputSchema(spec);
  const known = new Map<string, Schema>([
    ...Object.entries(fieldsOf(input)),
    ["today", means("day", z.iso.date())],
  ]);
  let effect: Capability["effect"] = "reads";
  let needs: Capability["needs"];

  for (const [as, step] of steps) {
    const at = `steps.${as}`;
    if (known.has(as)) {
      problems.push(`${at}: that name is taken.`);
    }
    const capability = lookup(step.use);
    if (!capability) {
      problems.push(`${at}: no ${step.use}. There is ${names.join(", ")}.`);
      continue;
    }
    if (capability.effect !== "reads") {
      effect = "keeps";
    }
    needs ??= capability.needs;
    const here = new Map(known);
    let item: Schema | null = null;
    if (step.each !== undefined) {
      const list = schemaAt(WHOLE.exec(step.each)?.[1] ?? "", known);
      const field = list && plain(list);
      if (field instanceof z.ZodArray) {
        item = field.element;
        here.set("item", item);
      } else {
        problems.push(`${at}.each: ${step.each} is not a list.`);
      }
      if (capability.effect === "acts") {
        problems.push(`${at}: ask for one yes at a time, without each.`);
      }
    }
    const takes = fieldsOf(capability.input);
    for (const [name, value] of Object.entries(step.with)) {
      const target = takes[name];
      if (!target) {
        problems.push(
          `${at}.with: ${step.use} has no ${name}. It takes ${Object.keys(takes).join(", ")}.`,
        );
        continue;
      }
      const whole = isText(value) ? WHOLE.exec(value)?.[1] : undefined;
      const source = whole ? schemaAt(whole, here) : null;
      if (!source) {
        continue;
      }
      const [given, wanted] = [kindOf(source), kindOf(target)];
      if (given && wanted && given !== wanted) {
        problems.push(
          `${at}.with.${name}: $${whole} is ${KINDS[given]}; it needs ${KINDS[wanted]}.`,
        );
      } else if (
        typeName(source) !== typeName(target) &&
        ![typeName(source), typeName(target)].some((type) =>
          ["enum", "union", "unknown", "json"].includes(type),
        )
      ) {
        problems.push(
          `${at}.with.${name}: $${whole} is ${typeName(source)}; it needs ${typeName(target)}.`,
        );
      }
    }
    for (const ref of [
      ...refsIn(step.with),
      ...step.only.flatMap(({ of }) => refsIn(of)),
    ]) {
      if (!schemaAt(ref, here)) {
        problems.push(
          `${at}: there is no $${ref}. Here there is ${[...here.keys()].map((name) => `$${name}`).join(", ")}.`,
        );
      }
    }
    const output =
      capability.effect === "acts"
        ? z.union([capability.output, z.object({ waits: waitsSchema })])
        : capability.output;
    known.set(
      as,
      item
        ? z.array(z.object({ of: item, got: output.nullable() }))
        : step.only.length > 0
          ? output.nullable()
          : output,
    );
  }

  const answer: Record<string, Schema> = {};
  for (const [name, value] of Object.entries(spec.answer)) {
    const ref = WHOLE.exec(value)?.[1];
    const schema = ref ? schemaAt(ref, known) : null;
    if (schema) {
      answer[name] = schema;
    } else {
      problems.push(`answer.${name}: there is no ${value}.`);
    }
  }
  if (problems.length > 0) {
    return { problems, capability: null };
  }
  return {
    problems,
    capability: {
      name: spec.name,
      title: spec.title,
      about: spec.about,
      by: spec.by,
      effect,
      needs,
      input,
      output: z.object(answer),
      run: (given, ctx) => runSteps(spec, sent(given), ctx, lookup),
    },
  };
}

type Values = ReadonlyMap<string, Json | undefined>;

function valueAt(ref: string, values: Values): Json | undefined {
  const [root = "", ...path] = ref.split(".");
  return firstAt(values.get(root), path);
}

/** A value said inside a line of words. */
function textOf(value: Json | undefined): string {
  if (isText(value)) {
    return value;
  }
  return value === null || value === undefined ? "" : JSON.stringify(value);
}

function fill(value: Json, values: Values): Json | undefined {
  if (isText(value)) {
    const whole = WHOLE.exec(value)?.[1];
    return whole
      ? valueAt(whole, values)
      : value.replaceAll(INSIDE, (_, ref: string) =>
          textOf(valueAt(ref, values)),
        );
  }
  if (Array.isArray(value)) {
    return value.map((each) => fill(each, values) ?? null);
  }
  return isObject(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, each]) => [
          key,
          // An answer's empty field, inside a list or an object, says nothing.
          fill(each, values) ?? null,
        ]),
      )
    : value;
}

function holds(test: z.output<typeof testSchema>, values: Values): boolean {
  const have = fill(test.of, values);
  return (
    (test.is === undefined || have === test.is) &&
    (test.over === undefined || (isNumber(have) && have > test.over)) &&
    (test.under === undefined || (isNumber(have) && have < test.under)) &&
    (test.has === undefined ||
      JSON.stringify(have ?? "")
        .toLowerCase()
        .includes(test.has.toLowerCase()))
  );
}

/** Steps that don't wait on each other run together. */
async function runSteps(
  spec: ReadSteps,
  given: JsonObject,
  ctx: Ctx,
  lookup: (name: string) => Capability | null,
): Promise<z.output<z.ZodObject>> {
  const done = new Map<string, Promise<Json>>();
  const gather = async (refs: readonly string[]): Promise<Values> => {
    const values = new Map<string, Json | undefined>([
      ...Object.entries(given),
      ["today", ctx.today],
    ]);
    for (const root of new Set(refs.map((ref) => ref.split(".")[0] ?? ""))) {
      if (done.has(root)) {
        values.set(root, await done.get(root));
      }
    }
    return values;
  };
  const one = async (
    capability: Capability,
    step: ReadSteps["steps"][string],
    values: Values,
  ): Promise<Json> => {
    if (!step.only.every((test) => holds(test, values))) {
      return null;
    }
    try {
      const answer = await ctx.call(
        capability,
        Object.fromEntries(
          Object.entries(step.with).flatMap(([name, value]) => {
            const filled = fill(value, values);
            // An answer's empty field is a field left out.
            return filled === null || filled === undefined
              ? []
              : [[name, filled]];
          }),
        ),
      );
      return sent(answer);
    } catch (error) {
      if (error instanceof WaitsForYes) {
        return { waits: { ...error.waits } };
      }
      throw error;
    }
  };
  for (const [as, step] of Object.entries(spec.steps)) {
    const capability = lookup(step.use);
    if (!capability) {
      throw new Error(`${step.use} is gone.`);
    }
    const refs = refsIn([
      step.with,
      step.each ?? "",
      ...step.only.map(({ of }) => of),
    ]);
    const work = gather(refs).then(async (values): Promise<Json> => {
      if (step.each === undefined) {
        return one(capability, step, values);
      }
      const list = fill(step.each, values);
      return Promise.all(
        (Array.isArray(list) ? list : [])
          .slice(0, MOST_EACH)
          .map(async (item) => ({
            of: item,
            got: await one(capability, step, new Map(values).set("item", item)),
          })),
      );
    });
    // Awaited below; this only keeps an early failure from being unhandled.
    work.catch(() => undefined);
    done.set(as, work);
  }
  await Promise.all(done.values());
  const values = await gather(refsIn(spec.answer));
  return Object.fromEntries(
    Object.entries(spec.answer).map(([name, value]) => [
      name,
      fill(value, values),
    ]),
  );
}
