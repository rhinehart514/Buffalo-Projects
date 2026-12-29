import { z } from "zod";

/** What crosses an address, a protocol or a store: the only untyped thing here. */
export type Json = z.core.util.JSONType;
export type JsonObject = { [key: string]: Json };

const jsonSchema = z.json();

export function isText(value: Json | undefined): value is string {
  return typeof value === "string";
}
export function isNumber(value: Json | undefined): value is number {
  return typeof value === "number";
}
export function isObject(value: Json | undefined): value is JsonObject {
  return (
    value !== null &&
    value !== undefined &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/** Text as what it holds, or null when it isn't JSON. */
export function readJson(text: string): Json | null {
  try {
    return jsonSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** An answer as whoever asked over a protocol gets it: empty fields are gone. */
export function sent(answer: z.output<z.ZodObject>): JsonObject {
  const read = readJson(JSON.stringify(answer)) ?? undefined;
  return isObject(read) ? read : {};
}
