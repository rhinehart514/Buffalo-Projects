/**
 * tools/list without what JSON Schema says twice. zod writes every ISO date
 * and datetime as a leap-year regex beside `format`, about 15K characters of
 * the public list, plus `$schema`, property titles and the safe-integer bounds
 * every integer gets. Agents pay for the whole list on every turn, so drop
 * those and keep everything that carries meaning: types, enums, formats,
 * required fields and every description.
 *
 * Output schemas then say each repeated shape once: a job row, a pay range or
 * a tally row that appears in several places moves to `$defs` and is pointed
 * at with `$ref`, so the same object is never spelled out twice. Output
 * schemas also drop what only checks the server's own answer and tells an
 * agent nothing: `additionalProperties: false`, string lengths and patterns,
 * which fields are required, and defaults (an answer always carries its value).
 * A field that may be null says so in its type, not as a choice of two schemas.
 *
 * Inputs drop three checks the server still makes and an agent can't act on:
 * that an object inside the input takes nothing else (the input itself says so),
 * that a string isn't empty, and the shape of a record id or a cursor, which is
 * copied from an earlier answer. A tool also drops `execution` when it only repeats
 * the protocol's default, that the tool doesn't run as a task.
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
/** RecordIdSchema's pattern, and changesCursorSchema's. */
const COPIED_PATTERNS: readonly Json[] = [
  "^[A-Za-z0-9_-]+$",
  "^\\d{4}-\\d{2}-\\d{2}T[\\d:.]+Z~[A-Za-z0-9_-]{1,128}$",
];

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
      // Every name in JSON is a string, which is all zod says here.
      if (key === "$schema" || key === "title" || key === "propertyNames") {
        continue;
      }
      if (key === "pattern" && formatSaysIt) {
        continue;
      }
      if (isSafeIntegerBound(key, value)) {
        continue;
      }
      if (key === "minLength" && value === 1) {
        continue;
      }
      if (
        COPIED_PATTERNS.includes(schema["pattern"] ?? null) &&
        (key === "pattern" || key === "maxLength")
      ) {
        continue;
      }
    }
    lean[key] = leanSchema(value, !underProperties && key === "properties");
  }
  return lean;
}

type JsonObject = { [key: string]: Json };

/** Keywords whose value is one schema, or a list of them. */
const SCHEMA_KEYS = new Set(["items", "additionalProperties", "not"]);
const SCHEMA_LIST_KEYS = new Set(["anyOf", "oneOf", "allOf", "prefixItems"]);
/** Keywords whose value maps names to schemas. */
const SCHEMA_MAP_KEYS = new Set(["properties", "$defs"]);
/** A shape shorter than this is cheaper to repeat than to point at. */
const MIN_SHARED_LENGTH = 40;

/** Every subschema below `schema`, each with where it sits so it can be replaced. */
function subschemas(
  schema: Json,
  visit: (node: JsonObject, replace: (next: Json) => void) => void,
): void {
  if (!isRecord(schema)) {
    return;
  }
  for (const [key, value] of Object.entries(schema)) {
    if (SCHEMA_KEYS.has(key) && isRecord(value)) {
      visit(value, (next) => (schema[key] = next));
      subschemas(value, visit);
    } else if (SCHEMA_LIST_KEYS.has(key) && Array.isArray(value)) {
      value.forEach((item, index) => {
        if (isRecord(item)) {
          visit(item, (next) => (value[index] = next));
          subschemas(item, visit);
        }
      });
    } else if (SCHEMA_MAP_KEYS.has(key) && isRecord(value)) {
      for (const [name, item] of Object.entries(value)) {
        if (isRecord(item)) {
          if (key !== "$defs") {
            visit(item, (next) => (value[name] = next));
          }
          subschemas(item, visit);
        }
      }
    }
  }
}

const OUTPUT_CHECKS_ONLY = [
  "minLength",
  "maxLength",
  "pattern",
  "default",
  "required",
];

/** An input says at its top that it takes nothing else; objects inside it don't repeat it. */
function withoutNestedClosing(schema: Json): void {
  subschemas(schema, (node) => {
    if (node["additionalProperties"] === false) {
      delete node["additionalProperties"];
    }
  });
}

/** `{ anyOf: [X, null] }` as X whose type also allows null, when X is one plain type. */
function nullableInPlace(node: JsonObject): void {
  const options = node["anyOf"] ?? null;
  if (!Array.isArray(options) || options.length !== 2) {
    return;
  }
  const [value = null, none = null] = options;
  if (
    !isRecord(value) ||
    !isRecord(none) ||
    JSON.stringify(none) !== '{"type":"null"}' ||
    !isString(value["type"] ?? null) ||
    "enum" in value ||
    "const" in value
  ) {
    return;
  }
  delete node["anyOf"];
  // The field's own words win over the shape's.
  Object.assign(node, { ...value, ...node, type: [value["type"]!, "null"] });
}

/** Drops what only validates the server's own answer from every output subschema. */
function withoutOutputChecks(schema: Json): void {
  const strip = (node: JsonObject) => {
    if (node["additionalProperties"] === false) {
      delete node["additionalProperties"];
    }
    for (const key of OUTPUT_CHECKS_ONLY) {
      delete node[key];
    }
    nullableInPlace(node);
  };
  if (isRecord(schema)) {
    strip(schema);
    subschemas(schema, strip);
  }
}

/**
 * Moves each shape the schema spells out more than once into `$defs`, largest
 * saving first, until nothing repeated is worth a pointer. Every reference
 * resolves inside the same schema, so validators read it unchanged.
 */
export function sharedDefinitions(input: Json): Json {
  // SAFETY: a JSON round trip of a JSON value is a JSON value.
  const schema = JSON.parse(JSON.stringify(input)) as Json;
  if (!isRecord(schema)) {
    return schema;
  }
  const existing = schema["$defs"] ?? null;
  const taken = new Set(isRecord(existing) ? Object.keys(existing) : []);
  let next = 0;
  for (;;) {
    const seen = new Map<string, { count: number; length: number }>();
    subschemas(schema, (node) => {
      const text = JSON.stringify(node);
      if (text.length < MIN_SHARED_LENGTH) {
        return;
      }
      const entry = seen.get(text);
      seen.set(text, { count: (entry?.count ?? 0) + 1, length: text.length });
    });
    let best: string | null = null;
    let bestSaving = 0;
    for (const [text, { count, length }] of seen) {
      // Each use becomes {"$ref":"#/$defs/sN"}; the shape is written once.
      const saving = (count - 1) * length - count * 22;
      if (count > 1 && saving > bestSaving) {
        best = text;
        bestSaving = saving;
      }
    }
    if (best === null) {
      return schema;
    }
    while (taken.has(`s${next}`)) {
      next += 1;
    }
    const name = `s${next}`;
    taken.add(name);
    const shape = best;
    subschemas(schema, (node, replace) => {
      if (JSON.stringify(node) === shape) {
        replace({ $ref: `#/$defs/${name}` });
      }
    });
    const current = schema["$defs"] ?? null;
    const defs: JsonObject = isRecord(current) ? current : {};
    // SAFETY: `shape` is the serialization of a schema object above.
    defs[name] = JSON.parse(shape) as Json;
    schema["$defs"] = defs;
  }
}

/**
 * Choices that read the same once shallow are one choice. `oneOf` with two of
 * them would refuse every answer, because each answer fits both.
 */
function distinct(options: Json): Json {
  return Array.isArray(options)
    ? options.filter(
        (option, index) =>
          options.findIndex(
            (other) => JSON.stringify(other) === JSON.stringify(option),
          ) === index,
      )
    : options;
}

const COMBINERS = new Set(["items", "anyOf", "oneOf", "allOf"]);

/**
 * An output schema kept to its top-level fields: each field's name, type and
 * description, with nested objects reduced to their type. About 80% of the
 * public list was nested output shape, which every agent loaded on every turn
 * and no agent needs to call a tool: the result itself carries every field.
 * A looser schema still describes the result, so structured content that
 * matched the full schema matches this one.
 */
export function shallowOutputSchema(schema: Json, depth = 1): Json {
  if (Array.isArray(schema)) {
    return schema.map((item) => shallowOutputSchema(item, depth));
  }
  if (!isRecord(schema)) {
    return schema;
  }
  const out: { [key: string]: Json } = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "properties") {
      if (depth > 0 && isRecord(value)) {
        out[key] = Object.fromEntries(
          Object.entries(value).map(([name, property]) => [
            name,
            shallowOutputSchema(property, depth - 1),
          ]),
        );
      }
    } else if (COMBINERS.has(key)) {
      out[key] = distinct(shallowOutputSchema(value, depth));
    } else if (key === "additionalProperties") {
      if (depth > 0) {
        out[key] = isRecord(value) ? shallowOutputSchema(value, depth) : value;
      }
    } else if (depth <= 0 && (key === "required" || key === "propertyNames")) {
      continue;
    } else {
      out[key] = value;
    }
  }
  return out;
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
    if (JSON.stringify(tool["execution"]) === '{"taskSupport":"forbidden"}') {
      delete lean["execution"];
    }
    for (const key of ["inputSchema", "outputSchema"]) {
      const schema = tool[key];
      if (schema === undefined) {
        continue;
      }
      const leaned = leanSchema(schema);
      if (key === "outputSchema") {
        withoutOutputChecks(leaned);
      } else {
        withoutNestedClosing(leaned);
      }
      lean[key] = sharedDefinitions(
        key === "outputSchema" ? shallowOutputSchema(leaned) : leaned,
      );
    }
    return lean;
  });
  return JSON.stringify({ ...parsed, result: { ...result, tools } });
}

/** Whether a JSON-RPC body is a single tools/list request; batches are left alone. */
export function asksForToolList(body: string): boolean {
  try {
    // SAFETY: JSON.parse only ever yields JSON values; the read below narrows first.
    const parsed = JSON.parse(body) as Json;
    return isRecord(parsed) && parsed["method"] === "tools/list";
  } catch {
    return false;
  }
}
