import { z } from "zod";

import { PublishedEventSchema } from "@/events/schema";
import { PublicJobSchema } from "@/jobs/publicJobSchema";

const SITE_URL = "https://buffaloprojects.com";

/**
 * Published record contracts, served as JSON Schema at /schemas/{name}.
 * Each entry is the same zod schema the app validates against, so a consumer
 * gets the shape Buffalo Projects itself enforces.
 */
const PUBLIC_RECORD_SCHEMAS = {
  "event.json": PublishedEventSchema,
  "job.json": PublicJobSchema,
} as const satisfies Record<`${string}.json`, z.ZodType>;

export type PublicSchemaName = keyof typeof PUBLIC_RECORD_SCHEMAS;

export const PUBLIC_SCHEMA_NAMES = Object.keys(
  PUBLIC_RECORD_SCHEMAS,
) as PublicSchemaName[];

export function publicSchemaUrl(name: PublicSchemaName): string {
  return `${SITE_URL}/schemas/${name}`;
}

/** Record kind to schema URL, e.g. `{ event: ".../schemas/event.json" }`. */
export const PUBLIC_SCHEMA_URLS: Readonly<Record<string, string>> =
  Object.fromEntries(
    PUBLIC_SCHEMA_NAMES.map((name) => [
      name.replace(/\.json$/, ""),
      publicSchemaUrl(name),
    ]),
  );

function isPublicSchemaName(name: string): name is PublicSchemaName {
  return Object.hasOwn(PUBLIC_RECORD_SCHEMAS, name);
}

/**
 * JSON Schema (draft 2020-12) for a published record, or null for an unknown
 * name. `io: "input"` leaves objects open (no `additionalProperties: false`),
 * so adding a field is not a breaking change for strict validators.
 */
export function publicJsonSchema(name: string): Record<string, unknown> | null {
  if (!isPublicSchemaName(name)) {
    return null;
  }
  const { $schema, ...schema } = z.toJSONSchema(PUBLIC_RECORD_SCHEMAS[name], {
    io: "input",
  });
  return { $schema, $id: publicSchemaUrl(name), ...schema };
}
