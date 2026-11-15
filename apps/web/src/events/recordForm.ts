import { z } from "zod";

import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

/**
 * The admin event form is generated from EventSourceRecordSchema: fields,
 * labels, help text, input kinds, and required markers all come from the
 * schema's JSON Schema, and the same schema validates on client and server.
 */

/** Fields a one-off admin event never sets: it has no feed and no local image. */
export const ADMIN_EVENT_FIXED = {
  feedId: null,
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
} as const satisfies Partial<EventSourceRecord>;

type FixedField = keyof typeof ADMIN_EVENT_FIXED;

/** Set only by the refresh (Jev decisions, source reads) or by Organizations at read time, never by a person here. */
const SYSTEM_FIELDS = [
  "relevance",
  "builderFit",
  "sourceCheckedAt",
  "admission",
  "description",
  "sourceImageUrl",
  "ticketUrl",
  "organizationRecord",
] as const;

export const AdminEventRecordSchema = EventSourceRecordSchema.refine(
  (record) =>
    (Object.keys(ADMIN_EVENT_FIXED) as FixedField[]).every(
      (key) => record[key] === null,
    ) && SYSTEM_FIELDS.every((key) => record[key] === undefined),
  { message: "Admin events cannot set a feed or an image" },
);

export type RecordFieldName = Exclude<
  keyof EventSourceRecord,
  FixedField | (typeof SYSTEM_FIELDS)[number]
>;

export interface RecordFormField {
  name: RecordFieldName;
  label: string;
  description: string | null;
  kind: "text" | "url" | "date" | "checkbox";
  /** Must be filled in; derived from minLength, format, or pattern. */
  required: boolean;
  /** An empty input is stored as null rather than "". */
  nullable: boolean;
}

const JsonSchemaNodeSchema = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  format: z.string().optional(),
  pattern: z.string().optional(),
  minLength: z.number().optional(),
});
type JsonSchemaNode = z.infer<typeof JsonSchemaNodeSchema>;

const RecordJsonSchema = z.object({
  properties: z.record(
    z.string(),
    JsonSchemaNodeSchema.extend({
      anyOf: z.array(JsonSchemaNodeSchema).optional(),
    }),
  ),
});

function kindOf(node: JsonSchemaNode): RecordFormField["kind"] {
  if (node.type === "boolean") {
    return "checkbox";
  }
  if (node.format === "date") {
    return "date";
  }
  return node.format === "uri" ? "url" : "text";
}

export function recordFormFields(): RecordFormField[] {
  const schema = RecordJsonSchema.parse(
    z.toJSONSchema(EventSourceRecordSchema, { io: "input" }),
  );
  return Object.entries(schema.properties)
    .filter(
      ([name]) =>
        !(name in ADMIN_EVENT_FIXED) &&
        !(SYSTEM_FIELDS as readonly string[]).includes(name),
    )
    .map(([name, node]) => {
      const nullable =
        node.anyOf?.some((item) => item.type === "null") ?? false;
      const value = node.anyOf?.find((item) => item.type !== "null") ?? node;
      return {
        name: name as RecordFieldName,
        label: node.title ?? value.title ?? name,
        description: node.description ?? value.description ?? null,
        kind: kindOf(value),
        required:
          !nullable &&
          value.type === "string" &&
          ((value.minLength ?? 0) > 0 ||
            value.format !== undefined ||
            value.pattern !== undefined),
        nullable,
      };
    });
}

export type RecordFormValues = Record<RecordFieldName, string | boolean>;

export function emptyRecordFormValues(
  fields: readonly RecordFormField[],
): RecordFormValues {
  return Object.fromEntries(
    fields.map((field) => [field.name, field.kind === "checkbox" ? false : ""]),
  ) as RecordFormValues;
}

export function recordFormValues(
  record: EventSourceRecord,
  fields: readonly RecordFormField[],
): RecordFormValues {
  return Object.fromEntries(
    fields.map((field) => [field.name, record[field.name] ?? ""]),
  ) as RecordFormValues;
}

function formValue(
  value: string | boolean,
  field: RecordFormField,
): string | boolean | null {
  if (field.kind === "checkbox") {
    return value === true;
  }
  const trimmed = String(value).trim();
  return trimmed === "" && field.nullable ? null : trimmed;
}

/**
 * Form strings to the record shape: trimmed, empty nullable fields as null.
 * The result is still untrusted; AdminEventRecordSchema decides if it is valid.
 */
export function recordFromFormValues(
  values: RecordFormValues,
  fields: readonly RecordFormField[],
) {
  return {
    ...Object.fromEntries(
      fields.map((field) => [field.name, formValue(values[field.name], field)]),
    ),
    ...ADMIN_EVENT_FIXED,
  };
}

/** First message per field; record-level refinements land on "form". */
export function recordFormErrors(
  error: z.ZodError,
): Partial<Record<RecordFieldName | "form", string>> {
  const errors: Partial<Record<RecordFieldName | "form", string>> = {};
  for (const issue of error.issues) {
    const key = (issue.path[0] as RecordFieldName | undefined) ?? "form";
    errors[key] ??= issue.message;
  }
  return errors;
}
