/**
 * tools/list without what JSON Schema says twice. zod writes every ISO date
 * and datetime as a leap-year regex beside `format`, about 15K characters of
 * the public list, plus `$schema`, property titles and the safe-integer bounds
 * every integer gets. Agents pay for the whole list on every turn, so drop
 * those and keep everything that carries meaning: types, enums, formats,
 * required fields and every description.
 */

const FORMATS_THAT_SAY_IT = new Set([
  "date",
  "date-time",
  "time",
  "email",
  "uri",
  "uuid",
]);
const SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function isRecord(value: Json): value is { [key: string]: Json } {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNumber(value: Json): value is number {
  return typeof value === "number";
}

function isString(value: Json): value is string {
  return typeof value === "string";
}

function isSafeIntegerBound(key: string, value: Json): boolean {
  return (
    (key === "minimum" || key === "maximum") &&
    isNumber(value) &&
    Math.abs(value) >= SAFE_INTEGER
  );
}

/** One schema node, recursively. Property names under `properties` are kept as-is. */
export function leanSchema(schema: Json, underProperties = false): Json {
  if (Array.isArray(schema)) {
    return schema.map((item) => leanSchema(item));
  }
  if (!isRecord(schema)) {
    return schema;
  }
  const format = schema["format"] ?? null;
  const formatSaysIt = isString(format) && FORMATS_THAT_SAY_IT.has(format);
  const lean: { [key: string]: Json } = {};
  for (const [key, value] of Object.entries(schema)) {
    if (!underProperties) {
      if (key === "$schema" || key === "title") {
        continue;
      }
      if (key === "pattern" && formatSaysIt) {
        continue;
      }
      if (isSafeIntegerBound(key, value)) {
        continue;
      }
    }
    lean[key] = leanSchema(value, !underProperties && key === "properties");
  }
  return lean;
}

/** A JSON-RPC tools/list response body with each tool's schemas leaned. */
export function leanToolListBody(body: string): string {
  let parsed: Json;
  try {
    // SAFETY: JSON.parse only ever yields JSON values; every read below narrows first.
    parsed = JSON.parse(body) as Json;
  } catch {
    return body;
  }
  if (!isRecord(parsed)) {
    return body;
  }
  const result = parsed["result"] ?? null;
  if (!isRecord(result) || !Array.isArray(result["tools"])) {
    return body;
  }
  const tools = result["tools"].map((tool) => {
    if (!isRecord(tool)) {
      return tool;
    }
    const lean = { ...tool };
    for (const key of ["inputSchema", "outputSchema"]) {
      const schema = tool[key];
      if (schema !== undefined) {
        lean[key] = leanSchema(schema);
      }
    }
    return lean;
  });
  return JSON.stringify({ ...parsed, result: { ...result, tools } });
}
