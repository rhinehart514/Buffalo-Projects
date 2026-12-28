import { z } from "zod";

import { isObject, type Json } from "./json";

/**
 * Reading a schema: what a field really is under its wrappers, what sits at a
 * path inside an answer, and which parts mean something other capabilities
 * understand (a town, a day). Composition is worked out from these alone.
 */
type Schema = z.core.$ZodType;

/** What a tagged field means, wherever it appears. */
const MEANINGS = z.registry<{ kind: Kind }>();

/** The shared words. Each has one way to be written, so any two parts fit. */
export const KINDS = {
  town: "A town by name, such as East Aurora",
  day: "One day, as 2026-12-31",
  deadline: "The last day to apply, as 2026-12-31",
  size: "How much floor or board something covers, { wide, deep } in inches",
  money: "US dollars",
  words: "A short line for a person to read",
  place: "The id of a place to sell",
} as const;
export type Kind = keyof typeof KINDS;

/** Say what a field means. Its own schema, checks and description stay. */
export function means<S extends Schema>(kind: Kind, schema: S): S {
  MEANINGS.add(schema, { kind });
  return schema;
}

/** A field without its optional, nullable and default wrappers. */
export function plain(schema: Schema): Schema {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault ||
    schema instanceof z.ZodPrefault ||
    schema instanceof z.ZodCatch ||
    schema instanceof z.ZodReadonly
  ) {
    return plain(schema.def.innerType);
  }
  return schema instanceof z.ZodPipe ? plain(schema.def.in) : schema;
}

export function kindOf(schema: Schema): Kind | null {
  const found = MEANINGS.get(schema)?.kind;
  if (found) {
    return found;
  }
  const inner = plain(schema);
  return inner === schema ? null : (MEANINGS.get(inner)?.kind ?? null);
}

export function fieldsOf(schema: Schema): Readonly<Record<string, Schema>> {
  const field = plain(schema);
  return field instanceof z.ZodObject ? field.shape : {};
}

/** What one step into a value holds: a field's name, or a place in a list. */
export function stepInto(schema: Schema, step: string): Schema | null {
  const field = plain(schema);
  if (field instanceof z.ZodArray) {
    return /^\d+$/u.test(step) ? field.element : null;
  }
  if (field instanceof z.ZodRecord) {
    return field.valueType;
  }
  return fieldsOf(field)[step] ?? null;
}

export interface Port {
  /** ["places", "*", "towns", "*"]: `*` is each one in a list. */
  readonly path: readonly string[];
  readonly kind: Kind;
}

/** Every part of an answer with a shared meaning, and where it sits. */
export function portsOf(
  schema: Schema,
  path: readonly string[] = [],
): readonly Port[] {
  const kind = kindOf(schema);
  if (kind) {
    return [{ path, kind }];
  }
  const field = plain(schema);
  if (field instanceof z.ZodArray) {
    return portsOf(field.element, [...path, "*"]);
  }
  return Object.entries(fieldsOf(field)).flatMap(([name, inner]) =>
    portsOf(inner, [...path, name]),
  );
}

/** What a capability must be given: the fields without a default. */
export function neededFields(input: Schema): readonly string[] {
  return Object.entries(fieldsOf(input))
    .filter(([, field]) => !z.safeParse(field, undefined).success)
    .map(([name]) => name);
}

/** The first value along a path, taking the first of any list. */
export function firstAt(
  value: Json | undefined,
  path: readonly string[],
): Json | undefined {
  let at = value;
  for (const step of path) {
    if (Array.isArray(at)) {
      at = at[step === "*" ? 0 : Number(step)];
    } else if (isObject(at)) {
      at = Object.entries(at).find(([name]) => name === step)?.[1];
    } else {
      return undefined;
    }
  }
  return at;
}
